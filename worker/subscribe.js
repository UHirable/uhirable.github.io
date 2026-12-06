// U Hirable "Weekly jobs in your inbox": the email sign-up on /jobs, the visa-sponsorship pages and above the footer (subscribe.js).
//
//   POST /api/subscribe           {email, countries[], page, hp}  -> keeps the sign-up as "pending" and emails a confirm link
//   GET  /api/subscribe/confirm?t=<token>                     -> confirms it, adds the person to the Brevo list "Weekly jobs",
//                                                                then sends them to /subscribed
//
// Double opt-in: nobody is added to the list until they press the link in the email (from hello@uhirable.com, sent with Brevo).
// The weekly email itself is sent from Brevo (unsubscribe link included by Brevo).
// Needs the Cloudflare secret BREVO_API_KEY. Sign-ups are also kept in the database table "subscribers" (owner backup).

const SITE = "https://uhirable.com";
const SENDER = { name: "U Hirable", email: "hello@uhirable.com" };
const LIST_NAME = "Weekly jobs";
const MAX_PER_VISITOR = 5;   // sign-up attempts per visitor per day
const MAX_PER_DAY = 400;     // confirm emails per day for the whole site (Brevo's free plan sends 300 a day; the weekly email needs room too)
const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,24}$/i;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|java\/|go-http|axios|node-fetch/i;

const TABLE = `CREATE TABLE IF NOT EXISTS subscribers (email TEXT PRIMARY KEY, country TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', token TEXT NOT NULL, created_at TEXT NOT NULL, confirmed_at TEXT, day TEXT NOT NULL, vk TEXT NOT NULL DEFAULT '')`;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, max);
const cairoDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function digest(t) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function brevo(env, method, path, body) {
  const r = await fetch("https://api.brevo.com/v3" + path, {
    method,
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) {}
  return { ok: r.ok, status: r.status, data, text };
}

// The Brevo list (and the COUNTRY field on contacts), made once and remembered in the meta table.
async function listId(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'brevo_list_weekly'").first().catch(() => null);
  if (row && row.v) return Number(row.v);
  await brevo(env, "POST", "/contacts/attributes/normal/COUNTRY", { type: "text" }); // already there is fine
  let id = 0;
  const lists = await brevo(env, "GET", "/contacts/lists?limit=50&offset=0");
  const found = lists.ok && lists.data && (lists.data.lists || []).find((l) => l.name === LIST_NAME);
  if (found) id = found.id;
  else {
    const folders = await brevo(env, "GET", "/contacts/folders?limit=10&offset=0");
    let folderId = folders.ok && folders.data && folders.data.folders && folders.data.folders[0] && folders.data.folders[0].id;
    if (!folderId) {
      const f = await brevo(env, "POST", "/contacts/folders", { name: "U Hirable" });
      folderId = f.ok && f.data && f.data.id;
    }
    const made = await brevo(env, "POST", "/contacts/lists", { name: LIST_NAME, folderId });
    id = made.ok && made.data && made.data.id;
  }
  if (!id) throw new Error("Could not find or make the Brevo list");
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('brevo_list_weekly', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(String(id)).run();
  return id;
}

function confirmEmail(link, country) {
  const where = country ? "jobs in " + esc(country.replace(/, ([^,]*)$/, " and $1")) : "new jobs";
  return `<!DOCTYPE html><html><body style="margin:0;background:#eef2f8;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef2f8" style="background:#eef2f8;padding:16px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:560px;max-width:100%;background:#ffffff;border-radius:14px;overflow:hidden;color:#1a2233">
<tr><td bgcolor="#0112ff" style="background:#0112ff;background-image:linear-gradient(135deg,#0b3d91 0%,#0112ff 100%);padding:24px 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px"><img src="${SITE}/favicon.png" width="36" height="36" alt="U Hirable" style="display:block;border:0;border-radius:9px"></td><td style="font-size:17px;font-weight:bold;color:#ffffff">U Hirable</td></tr></table>
<div style="margin-top:18px;font-size:24px;line-height:1.25;font-weight:bold;color:#ffffff">One click to get your weekly jobs</div></td></tr>
<tr><td style="padding:26px 28px 8px;font-size:15px;line-height:1.6;color:#1a2233">Hi,<br><br>You asked for ${where} by email, once a week. Please confirm it is you:</td></tr>
<tr><td align="center" style="padding:14px 28px 10px"><a href="${link}" style="display:inline-block;background:#0112ff;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:10px">Confirm my email</a></td></tr>
<tr><td style="padding:12px 28px 26px;font-size:13px;line-height:1.6;color:#5b6478">If you did not ask for this, ignore this email and you will not hear from us.</td></tr>
<tr><td style="padding:16px 28px 22px;font-size:12px;color:#7a8296;text-align:center;border-top:1px solid #eef0f6"><a href="${SITE}" style="color:#0112ff;text-decoration:none">uhirable.com</a> &middot; The Hiring Hub</td></tr>
</table></td></tr></table></body></html>`;
}

export async function subscribeApi(request, env, url) {
  if (!env.DB) return json({ error: "Please try again later." }, 503);
  await env.DB.prepare(TABLE).run();

  if (url.pathname === "/api/subscribe/confirm") {
    const t = clean(url.searchParams.get("t"), 80);
    const go = (state) => Response.redirect(SITE + "/subscribed" + (state ? "?s=" + state : ""), 302);
    if (!t) return go("bad");
    const row = await env.DB.prepare("SELECT email, country, status FROM subscribers WHERE token = ?").bind(t).first();
    if (!row) return go("bad");
    if (row.status !== "confirmed") {
      if (!env.BREVO_API_KEY) return go("later");
      try {
        const id = await listId(env);
        const r = await brevo(env, "POST", "/contacts", { email: row.email, attributes: { COUNTRY: row.country }, listIds: [id], updateEnabled: true });
        if (!r.ok && r.status !== 204) return go("later");
      } catch (e) { return go("later"); }
      await env.DB.prepare("UPDATE subscribers SET status = 'confirmed', confirmed_at = ? WHERE token = ?").bind(new Date().toISOString(), t).run();
    }
    return go("");
  }

  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  const ua = request.headers.get("user-agent") || "";
  const b = await request.json().catch(() => ({}));
  if (!ua || BOT.test(ua) || b.hp) return json({ ok: true }); // robots and the hidden trap field: quietly ignored
  const email = clean(b.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return json({ error: "Check your email address." }, 400);
  // One or more countries (up to 5), kept as "United Kingdom, Canada".
  const list = (Array.isArray(b.countries) ? b.countries : [b.country]).map((c) => clean(c, 40).replace(/,/g, " ")).filter(Boolean);
  const country = [...new Set(list)].slice(0, 5).join(", ");
  if (!country) return json({ error: "Choose at least one country." }, 400);
  let page = clean(b.page, 150).toLowerCase().split(/[?#]/)[0] || "/";
  if (!env.BREVO_API_KEY) return json({ error: "Sign-up is not open yet. Please try again later." }, 503);

  const day = cairoDay();
  const vk = await digest(["sub", day, request.headers.get("cf-connecting-ip") || "", ua].join("|"));
  const mine = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE vk = ? AND day = ?").bind(vk, day).first();
  if (mine && mine.n >= MAX_PER_VISITOR) return json({ error: "Too many tries today. Please try again tomorrow." }, 429);
  const all = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE day = ?").bind(day).first();
  if (all && all.n >= MAX_PER_DAY) return json({ error: "Please try again tomorrow." }, 429);

  const old = await env.DB.prepare("SELECT status FROM subscribers WHERE email = ?").bind(email).first();
  if (old && old.status === "confirmed") {
    await env.DB.prepare("UPDATE subscribers SET country = ? WHERE email = ?").bind(country, email).run();
    try { await brevo(env, "PUT", "/contacts/" + encodeURIComponent(email), { attributes: { COUNTRY: country } }); } catch (e) {}
    return json({ ok: true, already: true });
  }

  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  await env.DB.prepare(`INSERT INTO subscribers (email, country, page, status, token, created_at, day, vk) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
    ON CONFLICT (email) DO UPDATE SET country = excluded.country, page = excluded.page, token = excluded.token, created_at = excluded.created_at, day = excluded.day, vk = excluded.vk`)
    .bind(email, country, page, token, new Date().toISOString(), day, vk).run();

  const link = SITE + "/api/subscribe/confirm?t=" + token;
  const sent = await brevo(env, "POST", "/smtp/email", {
    sender: SENDER, to: [{ email }], subject: "Confirm your weekly jobs email", htmlContent: confirmEmail(link, country),
    textContent: "Confirm your weekly jobs email from U Hirable: " + link + "\n\nIf you did not ask for this, ignore this email.",
    tags: ["weekly-jobs-confirm"],
  });
  if (!sent.ok) return json({ error: "We could not send the email just now. Please try again later." }, 502);
  return json({ ok: true });
}
