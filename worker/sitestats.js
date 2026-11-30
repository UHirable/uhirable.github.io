// U Hirable: visits, countries, sources, clicks and time on the whole site, counted per day, for the owner's stats page (site-stats.html).
//
//   POST /api/site/t       -> one event from track.js on a page: a view ("pv"), a click ("clk") or time on the page ("tm")
//   POST /api/site/stats   -> the counts for a range of days, plus today's use of the free database allowance (needs the review password)
//
// Only counts are kept: day (Cairo time), what was counted (a page, a country, a source, a click) and how many.
// No IP, browser or personal data is stored. To tell one visitor from another for a day, a one-way code is made
// from the IP and browser with a secret; it cannot be turned back into them and is deleted after a day.
//
// The free database allowance is shared with job posts and Open to Work, so counting stops for the day once
// MAX_EVENTS events were counted: the forms keep working even if someone floods this address.

const STATS = `CREATE TABLE IF NOT EXISTS site_stats (day TEXT NOT NULL, dim TEXT NOT NULL, key TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0, secs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, dim, key)) WITHOUT ROWID`;
const VIS = `CREATE TABLE IF NOT EXISTS site_vis (k TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`;
const MAX_EVENTS = 10000;      // per day, for the whole site (about 60,000 rows written at most)
const MAX_PER_VISITOR = 300;   // per day, for one visitor
const FREE_WRITES = 100000, FREE_READS = 5000000; // Cloudflare D1 Workers Free plan, per day (reset 00:00 UTC)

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
  if (page === "/index.html") page = "/";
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
  } else if (e === "clk") {
    const label = clean(b.k, 80);
    if (!label) return;
    // The same visitor pressing the same thing again on the same day counts once.
    const ck = await digest([k, "clk", label].join("|"));
    const first = await env.DB.prepare("INSERT OR IGNORE INTO site_vis (k, day, n) VALUES (?, ?, 1)").bind(ck, day).run();
    if (!first.meta || !first.meta.changes) return;
    out.push(bump(env, day, "click", label), bump(env, day, "clickpage", label + " | " + page), bump(env, day, "clickcountry", label + " | " + country));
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

  if (url.pathname === "/api/site/stats") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await same(String(b.password || ""), env.TALENT_ADMIN_PASSWORD))) {
      await new Promise((r) => setTimeout(r, 800));
      return json({ error: "Wrong password." }, 401);
    }
    await env.DB.batch([env.DB.prepare(STATS), env.DB.prepare(VIS)]);
    const today = cairoDay(), from = isDay(b.from) ? b.from : today, to = isDay(b.to) ? b.to : today;
    const [{ results: rows }, q] = await Promise.all([
      env.DB.prepare("SELECT day, dim, key, n, secs FROM site_stats WHERE day >= ? AND day <= ? AND dim NOT IN ('clickpage', 'clickcountry')").bind(from, to).all(),
      quota(env),
    ]);
    const { results: clickpages } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'clickpage' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all();
    const { results: clickcountries } = await env.DB.prepare("SELECT key, SUM(n) AS n FROM site_stats WHERE day >= ? AND day <= ? AND dim = 'clickcountry' GROUP BY key ORDER BY n DESC LIMIT 300").bind(from, to).all();
    return json({ today, from, to, rows, clickpages, clickcountries, quota: q, maxEvents: MAX_EVENTS });
  }
  return json({ error: "Not found." }, 404);
}
