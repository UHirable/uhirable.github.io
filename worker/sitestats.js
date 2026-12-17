// U Hirable: visits, countries, sources, clicks and time on the whole site, counted per day, for the owner's stats page (/site-stats).
//
//   POST /api/site/t       -> one event from track.js on a page: a view ("pv"), a click ("clk") or time on the page ("tm")
//   POST /api/site/stats   -> the counts for a range of days, plus today's use of the free database allowance (needs the review password)
//   POST /api/site/q       -> one answer to the "Found what you need?" card (askq.js): {a: "yes"|"no", p} makes a row and returns its id,
//                             then {id, need, other, email} adds what a "No" visitor was looking for to that same row
//                             (email is optional: the visitor leaves it only if they want a reply)
//   POST /api/site/qstats  -> those answers for a range of days, for /ask-stats (needs the review password),
//                             plus the "talk to a local" requests of the same days
//   POST /api/site/want    -> "I want to talk to someone who lives in <city>" (locals.js): {cc, city}; counted once per visitor per city per day
//   POST /api/site/refstats -> clicks per day with page and country, for /referral-stats and /whatjobs-stats (each page picks out its own links)
//   POST /api/site/xlstats -> the paid Excel lists, for /excel-stats: page views, the buttons that lead to the pages, PayPal orders
//   POST /api/site/xpstats -> the Experts section alone, for experts-stats.html: its pages, visitors, clicks and applications
//   POST /api/site/demand  -> public: the cities asked for in the last 7 days with at least DEMAND_MIN requests (/ask-someone-living-there)
//
// Only counts are kept: day (Cairo time), what was counted (a page, a country, a source, a click) and how many.
// No IP or browser is stored. The only personal data is an email a visitor chooses to leave on the card, so the owner can reply. To tell one visitor from another for a day, a one-way code is made
// from the IP and browser with a secret; it cannot be turned back into them and is deleted after a day.
//
// The free database allowance is shared with job posts and Open to Work, so counting stops for the day once
// MAX_EVENTS events were counted: the forms keep working even if someone floods this address.

const STATS = `CREATE TABLE IF NOT EXISTS site_stats (day TEXT NOT NULL, dim TEXT NOT NULL, key TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0, secs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, dim, key)) WITHOUT ROWID`;
const VIS = `CREATE TABLE IF NOT EXISTS site_vis (k TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`;
const ASKQ = `CREATE TABLE IF NOT EXISTS askq (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, day TEXT NOT NULL, found TEXT NOT NULL,
  need TEXT NOT NULL DEFAULT '', other TEXT NOT NULL DEFAULT '', country TEXT NOT NULL, page TEXT NOT NULL, vk TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '')`;
// Tables made before the email field get the column once per worker start.
let askqEmail = false;
async function askqTable(env) {
  await env.DB.prepare(ASKQ).run();
  if (askqEmail) return;
  try { await env.DB.prepare("ALTER TABLE askq ADD COLUMN email TEXT NOT NULL DEFAULT ''").run(); } catch (e) { /* already there */ }
  askqEmail = true;
}
const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,24}$/i;
const NEEDS = ["Jobs in my country", "Remote jobs", "Visa sponsorship", "CV help", "Other"];
const MAX_ASKQ = 2000;
const MAX_WANT = 1500;         // "talk to a local" requests per day for the whole site
const DEMAND_MIN = 3;          // a city shows on the public list once it has this many requests in 7 days         // answers per day for the whole site
const MAX_EVENTS = 10000;      // per day, for the whole site (about 60,000 rows written at most)
const MAX_PER_VISITOR = 300;   // per day, for one visitor
const FREE_WRITES = 100000, FREE_READS = 5000000; // Cloudflare D1 Workers Free plan, per day (reset 00:00 UTC)

import { statsAllowed } from "./statskey.js";

const BOT = /bot|crawl|spider|slurp|scrape|headless|lighthouse|preview|facebookexternalhit|whatsapp|telegram|slack|discord|curl|wget|python|java\/|go-http|axios|node-fetch/i;
const cairoDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function digest(t) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

// Pages of the Experts section: the two main pages, the page for consultants, and the country pages.
const XP_PAGES = ["/ask-someone-living-there", "/immigration-experts", "/get-immigration-clients", "/talk-to-someone-living-in-", "/immigration-consultants-", "/immigration-lawyers-", "/immigration-solicitors-"];
const isXp = (page) => page === "/experts" || XP_PAGES.some((x) => page.startsWith(x));

// Adds n (and seconds) to one count.
const bump = (env, day, dim, key, n = 1, secs = 0) =>
  env.DB.prepare("INSERT INTO site_stats (day, dim, key, n, secs) VALUES (?, ?, ?, ?, ?) ON CONFLICT (day, dim, key) DO UPDATE SET n = n + excluded.n, secs = secs + excluded.secs")
    .bind(day, dim, key, n, secs);

async function countEvent(request, env, ctx, b) {
  const e = b.e;
  if (e !== "pv" && e !== "clk" && e !== "tm") return;
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return;
  let page = clean(b.p, 150).toLowerCase().split(/[?#]/)[0] || "/";
  if (!page.startsWith("/")) return;
  page = page.replace(/\/index\.html$/, "/").replace(/\.html$/, ""); // the same page before and after clean addresses
  const day = cairoDay();
  await env.DB.batch([env.DB.prepare(STATS), env.DB.prepare(VIS)]);

  // Whole-site safety limit for the day.
  const total = await env.DB.prepare("INSERT INTO site_stats (day, dim, key, n) VALUES (?, 'events', '', 1) ON CONFLICT (day, dim, key) DO UPDATE SET n = n + 1 RETURNING n").bind(day).first();
  if (!total || total.n > MAX_EVENTS) return;

  // One visitor for the day: first event makes them a new visitor; too many events from one visitor are ignored.
  const ip = request.headers.get("cf-connecting-ip") || "";
  const k = await digest([env.TALENT_ADMIN_PASSWORD || "uhirable", day, ip, ua].join("|"));
  const vis = await env.DB.prepare("INSERT INTO site_vis (k, day, n) VALUES (?, ?, 1) ON CONFLICT (k) DO UPDATE SET n = n + 1 RETURNING n").bind(k, day).first();
  if (!vis || vis.n > MAX_PER_VISITOR) return;

  const country = String((request.cf && request.cf.country) || "XX").toUpperCase().slice(0, 2);
  const out = [];
  if (e === "pv") {
    out.push(bump(env, day, "views", ""), bump(env, day, "page", page), bump(env, day, "country", country));
    // A new visitor for the day: their first page view (whatever else they sent before it).
    const vk = await digest([k, "visitor"].join("|"));
    const fresh = await env.DB.prepare("INSERT OR IGNORE INTO site_vis (k, day, n) VALUES (?, ?, 1)").bind(vk, day).run();
    if (fresh.meta && fresh.meta.changes) out.push(bump(env, day, "visitors", ""), bump(env, day, "vcountry", country));
    if (b.land) out.push(bump(env, day, "visits", ""), bump(env, day, "source", clean(b.src, 60) || "Direct"));
    // The Experts section alone (/experts-stats): where its readers are, and where visits that start on it come from.
    if (isXp(page)) {
      out.push(bump(env, day, "xpcountry", country));
      if (b.land) out.push(bump(env, day, "xpsource", clean(b.src, 60) || "Direct"));
    }
  } else if (e === "clk") {
    const label = clean(b.k, 80);
    if (!label) return;
    // The same visitor pressing the same thing again on the same day counts once.
    const ck = await digest([k, "clk", label].join("|"));
    const first = await env.DB.prepare("INSERT OR IGNORE INTO site_vis (k, day, n) VALUES (?, ?, 1)").bind(ck, day).run();
    if (!first.meta || !first.meta.changes) return;
    out.push(bump(env, day, "click", label), bump(env, day, "clickpage", label + " | " + page), bump(env, day, "clickcountry", label + " | " + country));
    // Job-partner clicks also keep the page and the visitor's country together: a click pays only when the visitor is in the job's own country.
    if (/whatjobs/i.test(label)) out.push(bump(env, day, "clickpc", page + " | " + country));
  } else {
    const s = Math.round(Number(b.s) || 0);
    if (s < 1 || s > 1800) return;
    out.push(bump(env, day, "time", page, b.first ? 1 : 0, s), bump(env, day, "time", "*", b.first ? 1 : 0, s));
  }
  await env.DB.batch(out);

  // Visitor codes from before yesterday are no longer needed.
  if (vis.n === 1) {
    const old = cairoDay(new Date(Date.now() - 864e5));
    const tidy = env.DB.prepare("DELETE FROM site_vis WHERE day < ?").bind(old).run().catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(tidy);
  }
}

// Today's use of the free database allowance for the whole Cloudflare account, from Cloudflare's own numbers.
// Needs two settings on the Worker: CF_ACCOUNT_ID and CF_API_TOKEN (a token with only "Account Analytics: Read").
async function quota(env) {
  const utc = new Date().toISOString().slice(0, 10);
  const resetIn = Math.max(0, Math.round((Date.parse(utc + "T00:00:00Z") + 864e5 - Date.now()) / 60000));
  const base = { utcDay: utc, resetInMinutes: resetIn, freeWrites: FREE_WRITES, freeReads: FREE_READS };
  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID) return { ...base, ok: false, error: "missing" };
  const query = `query ($a: string!, $d: Date!) { viewer { accounts(filter: { accountTag: $a }) {
    d1AnalyticsAdaptiveGroups(limit: 10000, filter: { date_geq: $d, date_leq: $d }) { sum { rowsRead rowsWritten } } } } }`;
  try {
    const r = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + env.CF_API_TOKEN },
      body: JSON.stringify({ query, variables: { a: env.CF_ACCOUNT_ID, d: utc } }),
    });
    const d = await r.json();
    if (d.errors && d.errors.length) return { ...base, ok: false, error: String(d.errors[0].message || "Cloudflare refused the request.").slice(0, 200) };
    const acc = d && d.data && d.data.viewer && d.data.viewer.accounts && d.data.viewer.accounts[0];
    if (!acc) return { ...base, ok: false, error: "Cloudflare found no account with this ID for this token." };
    let written = 0, read = 0;
    (acc.d1AnalyticsAdaptiveGroups || []).forEach((g) => { written += (g.sum && g.sum.rowsWritten) || 0; read += (g.sum && g.sum.rowsRead) || 0; });
    return { ...base, ok: true, written, read };
  } catch (e) {
    return { ...base, ok: false, error: "Could not reach Cloudflare right now." };
  }
}

// The "Found what you need?" card: one row per visitor's answer, with their country (from Cloudflare) and the page they were on.
async function askq(request, env, b) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua) || !env.DB) return json({ ok: true });
  await askqTable(env);
  if (b.id) {
    const id = clean(b.id, 40), need = NEEDS.includes(b.need) ? b.need : "";
    if (!need) return json({ ok: true });
    const other = need === "Other" ? clean(b.other, 300) : "";
    let email = need === "Other" ? clean(b.email, 120).toLowerCase() : "";
    if (email && !EMAIL.test(email)) email = "";
    const since = new Date(Date.now() - 30 * 60000).toISOString();
    await env.DB.prepare("UPDATE askq SET need = ?, other = ?, email = ? WHERE id = ? AND found = 'no' AND need = '' AND created_at > ?").bind(need, other, email, id, since).run();
    return json({ ok: true });
  }
  const found = b.a === "yes" ? "yes" : b.a === "no" ? "no" : "";
  if (!found) return json({ ok: true });
  let page = clean(b.p, 150).toLowerCase().split(/[?#]/)[0] || "/";
  if (!page.startsWith("/")) page = "/";
  page = page.replace(/\/index\.html$/, "/").replace(/\.html$/, ""); // the same page before and after clean addresses
  const day = cairoDay();
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM askq WHERE day = ?").bind(day).first();
  if (n && n.n >= MAX_ASKQ) return json({ ok: true });
  const vk = await digest([env.TALENT_ADMIN_PASSWORD || "uhirable", day, request.headers.get("cf-connecting-ip") || "", ua, "askq"].join("|"));
  const mine = await env.DB.prepare("SELECT COUNT(*) AS n FROM askq WHERE vk = ?").bind(vk).first();
  if (mine && mine.n >= 2) return json({ ok: true });
  const country = String((request.cf && request.cf.country) || "XX").toUpperCase().slice(0, 2);
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO askq (id, created_at, day, found, country, page, vk) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, new Date().toISOString(), day, found, country, page, vk).run();
  return json({ ok: true, id });
}

// "Talk to someone who lives there": a count per city, per day, and the country the request came from. Nothing personal is kept.
const cityName = (v) => clean(v, 40).replace(/[^\p{L}\p{M} .'\-]/gu, "").replace(/\s+/g, " ").trim()
  .toLowerCase().replace(/(^|[\s\-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
async function want(request, env, b) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua) || !env.DB) return json({ ok: true });
  const cc = String(b.cc || "").toLowerCase(), city = cityName(b.city);
  if (!/^[a-z]{2}$/.test(cc) || city.length < 2) return json({ error: "Type a city." }, 400);
  const day = cairoDay();
  await env.DB.batch([env.DB.prepare(STATS), env.DB.prepare(VIS)]);
  const total = await env.DB.prepare("INSERT INTO site_stats (day, dim, key, n) VALUES (?, 'wanttotal', '', 1) ON CONFLICT (day, dim, key) DO UPDATE SET n = n + 1 RETURNING n").bind(day).first();
  if (!total || total.n > MAX_WANT) return json({ ok: true });
  const ip = request.headers.get("cf-connecting-ip") || "";
  const k = await digest([env.TALENT_ADMIN_PASSWORD || "uhirable", day, ip, ua, "want", cc, city].join("|"));
  const first = await env.DB.prepare("INSERT OR IGNORE INTO site_vis (k, day, n) VALUES (?, ?, 1)").bind(k, day).run();
  if (!first.meta || !first.meta.changes) return json({ ok: true });
  const from = String((request.cf && request.cf.country) || "XX").toUpperCase().slice(0, 2);
  await env.DB.batch([bump(env, day, "want", cc + "|" + city), bump(env, day, "wantfrom", cc + "|" + city + "|" + from)]);
  return json({ ok: true });
}
async function demand(env) {
  if (!env.DB) return json({ cities: [] });
  await env.DB.prepare(STATS).run();
  const since = cairoDay(new Date(Date.now() - 6 * 864e5));
  const { results } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE dim = 'want' AND day >= ? GROUP BY key HAVING SUM(n) >= ? ORDER BY n DESC LIMIT 20").bind(since, DEMAND_MIN).all();
  return new Response(JSON.stringify({ min: DEMAND_MIN, cities: (results || []).map((r) => { const [cc, city] = r.key.split("|"); return { cc, city, n: r.n }; }) }),
    { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600" } });
}

export async function siteStatsApi(request, env, url, ctx) {
  if (request.method !== "POST") return json({ error: "Not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin) { try { if (new URL(origin).host !== url.host) return json({ error: "Not allowed." }, 403); } catch (e) { return json({ error: "Not allowed." }, 403); } }
  let b = {};
  try { b = JSON.parse((await request.text()).slice(0, 4000) || "{}") || {}; } catch (e) { b = {}; }

  if (url.pathname === "/api/site/t") {
    if (env.DB) { try { await countEvent(request, env, ctx, b); } catch (e) {} }
    return json({ ok: true });
  }

  if (url.pathname === "/api/site/q") {
    try { return await askq(request, env, b); } catch (e) { return json({ ok: true }); }
  }

  if (url.pathname === "/api/site/want") {
    try { return await want(request, env, b); } catch (e) { return json({ ok: true }); }
  }

  if (url.pathname === "/api/site/demand") {
    try { return await demand(env); } catch (e) { return json({ cities: [] }); }
  }

  if (url.pathname === "/api/site/qstats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await statsAllowed(env, b))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await askqTable(env);
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const { results } = await env.DB.prepare("SELECT created_at, day, found, need, other, email, country, page FROM askq WHERE day >= ? AND day <= ? ORDER BY created_at DESC LIMIT 5000").bind(from, to).all();
    await env.DB.prepare(STATS).run();
    const { results: wants } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'wantfrom' GROUP BY key ORDER BY n DESC LIMIT 500").bind(from, to).all();
    return json({ today, from, to, answers: results, needs: NEEDS, wants });
  }

  if (url.pathname === "/api/site/xpstats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await statsAllowed(env, b))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await env.DB.prepare(STATS).run();
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const like = XP_PAGES.map(() => "key LIKE ?").join(" OR ") + " OR key IN ('/experts', '/experts' || '.html')", likes = XP_PAGES.map((x) => x + "%");
    const [pages, others, wants] = await Promise.all([
      env.DB.prepare(`SELECT day, dim, key, n, secs FROM site_stats WHERE day >= ? AND day <= ? AND dim IN ('page', 'time') AND (${like})`).bind(from, to, ...likes).all(),
      env.DB.prepare("SELECT day, dim, key, n FROM site_stats WHERE day >= ? AND day <= ? AND (dim IN ('xpcountry', 'xpsource', 'xpev') OR (dim IN ('click', 'clickpage') AND key LIKE 'XP %'))").bind(from, to).all(),
      env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'want' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all(),
    ]);
    // Applications: numbers only, never a name or an email.
    let status = [], applied = [];
    try {
      status = (await env.DB.prepare("SELECT kind, status, COUNT(*) AS n FROM experts GROUP BY kind, status").all()).results;
      applied = (await env.DB.prepare("SELECT substr(created_at, 1, 10) AS day, kind, COUNT(*) AS n FROM experts WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ? GROUP BY day, kind").bind(from, to).all()).results;
    } catch (e) {}
    return json({ today, from, to, pages: pages.results, rows: others.results, wants: wants.results, status, applied });
  }

  // The referral clicks page (/referral-stats): every click, day by day, with the page it was on and the visitor's country.
  if (url.pathname === "/api/site/refstats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await statsAllowed(env, b))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await env.DB.prepare(STATS).run();
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const { results: rows } = await env.DB.prepare("SELECT day, dim, key, n FROM site_stats WHERE day >= ? AND day <= ? AND dim IN ('click', 'clickpage', 'clickcountry', 'clickpc') ORDER BY day DESC LIMIT 20000").bind(from, to).all();
    return json({ today, from, to, rows });
  }

  // The paid Excel lists, for /excel-stats: views of the two pages, the buttons that lead to them, and the PayPal orders.
  if (url.pathname === "/api/site/xlstats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await statsAllowed(env, b))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await env.DB.prepare(STATS).run();
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const PAGES = ["/uk-visa-sponsors-excel", "/canada-lmia-employers-excel", "/us-h1b-sponsors-excel", "/australia-labour-agreements-excel", "/uk-visa-sponsors", "/canada-lmia-employers", "/us-h1b-sponsors", "/australia-labour-agreement-sponsors", "/excel-thanks"];
    const [{ results: pages }, { results: clicks }] = await Promise.all([
      env.DB.prepare(`SELECT day, key, n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'page' AND key IN (${PAGES.map(() => "?").join(",")})`).bind(from, to, ...PAGES).all(),
      env.DB.prepare("SELECT day, dim, key, n FROM site_stats WHERE day >= ? AND day <= ? AND dim IN ('click', 'clickpage', 'clickcountry') AND key LIKE 'XL %'").bind(from, to).all(),
    ]);
    // Orders: the table is made by worker/excel.js on the first payment step, so it may not exist yet.
    let orders = [];
    try { await env.DB.prepare("ALTER TABLE xl_orders ADD COLUMN visitor_country TEXT").run().catch(() => {});
      orders = (await env.DB.prepare("SELECT product, amount, status, created_at, paid_at, downloads, payer_country, visitor_country FROM xl_orders WHERE test = 0 AND created_at >= ? ORDER BY created_at DESC LIMIT 5000").bind(from + "T00:00:00Z").all()).results
      .map((o) => ({ ...o, day: cairoDay(new Date(o.created_at)), paid_day: o.paid_at ? cairoDay(new Date(o.paid_at)) : "" })).filter((o) => o.day >= from && o.day <= to); } catch (e) {}
    return json({ today, from, to, pages, clicks, orders });
  }

  if (url.pathname === "/api/site/stats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await statsAllowed(env, b))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await env.DB.batch([env.DB.prepare(STATS), env.DB.prepare(VIS)]);
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const [{ results: rows }, q] = await Promise.all([
      env.DB.prepare("SELECT day, dim, key, n, secs FROM site_stats WHERE day >= ? AND day <= ? AND dim NOT IN ('clickpage', 'clickcountry', 'clickpc')").bind(from, to).all(),
      quota(env),
    ]);
    const { results: clickpages } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'clickpage' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all();
    const { results: clickcountries } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'clickcountry' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all();
    const { results: clickpc } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'clickpc' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all();
    return json({ today, from, to, rows, clickpages, clickcountries, clickpc, quota: q, maxEvents: MAX_EVENTS });
  }
  return json({ error: "Not found." }, 404);
}
