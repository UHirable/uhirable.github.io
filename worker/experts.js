// Experts: licensed immigration consultants, listed for free (since 16 Dec 2026; before that the listing was a PayPal
// subscription). A consultant sends the form on /experts, the owner checks the licence on the official register and
// approves on /experts-admin, and the profile is shown straight away. Clients contact, book and pay the consultant
// directly on the consultant's own website. U Hirable takes no fee and holds no money.
//   kind "consultant" -> licensed immigration consultants: name, email, licensing, licence number, the visas they help
//                        with, whether they take clients outside the country, first consultation (free / paid), an
//                        optional price line, the link where clients contact or book them, and languages.
//   kind "local"      -> people living in the destination country. Closed on 5 Dec 2026; old rows stay in the database
//                        and are not shown.
//
//   GET  /api/experts         -> the live consultant cards
//   POST /api/experts         -> a consultant sends the form (checked by Turnstile); saved as "pending"
//   POST /api/experts/status  -> { email } -> where the application stands
//   POST /api/experts/admin   -> review page: list, approve (goes live), edit (every field, kept in xp_edits), reject / take down, live, delete (admin password)
//   POST /api/experts/reviewreq -> a client pressed the contact button: { id, first, last, email }, all required before
//                                the consultant's page opens. Two days later the daily run (expertsCron) emails them one
//                                review link. The email is cleared 30 days after that.
//   POST /api/experts/review  -> { t } -> the consultant this review link is for; with { t, stars, comment, name, problem }
//                                saves the review as "pending" (one review per link). Shown on the card once approved.
//   GET  /api/experts/start, POST /api/experts/paypal -> left from the paid listing: they answer politely and do nothing.
//
// Statuses: pending (sent) -> live (approved, shown on the page). "approved" is an old status (approved, not subscribed).
// Secrets reused from Open to Work: TURNSTILE_SECRET, TALENT_ADMIN_PASSWORD, TALENT_NOTIFY_EMAIL (+ the MAIL binding).

import { EmailMessage } from "cloudflare:email";

const BODIES = ["CICC (Canada)", "OISC/IAA (UK)", "MARA (Australia)", "IAA (New Zealand)", "US attorney / DOJ accredited", "Rechtsanwalt (Germany)", "Solicitor (Ireland)", "Other official register"];
// The only countries a consultant can sign up for, each with the licensing it accepts (same order as /experts).
const LICENSING = { ca: ["CICC (Canada)"], gb: ["OISC/IAA (UK)"], au: ["MARA (Australia)"], nz: ["IAA (New Zealand)"],
  us: ["US attorney / DOJ accredited"], de: ["Rechtsanwalt (Germany)"], ie: ["Solicitor (Ireland)"] };
const CNAME = { ca: "Canada", gb: "United Kingdom", au: "Australia", nz: "New Zealand", us: "United States", de: "Germany", ie: "Ireland" };
// The official register of each licensing. The card links to it, so a visitor can look the licence number up.
const REGISTER = { ca: ["CICC register", "https://register.college-ic.ca/Public-Register-EN/RCIC_Search.aspx"], gb: ["official adviser register", "https://www.gov.uk/find-an-immigration-adviser"],
  au: ["MARA register", "https://portal.mara.gov.au/search-the-register-of-migration-agents/"], nz: ["IAA register", "https://www.iaa.govt.nz/"],
  us: ["US Department of Justice (EOIR)", "https://www.justice.gov/eoir"], de: ["German lawyer directory (BRAK)", "https://bravsearch.bea-brak.de/bravsearch/"],
  ie: ["Law Society of Ireland", "https://www.lawsociety.ie/find-a-solicitor"] };
// What a consultant can tick under "Visas you help with" (same wording as the form on /experts).
const VISAS = ["Work visa with employer sponsorship", "Skilled migration", "Study visa", "Family and partner visa", "Permanent residence", "Visa refusals and appeals"];
const MAX_PENDING = 200;
const CV_MAX = 3 * 1024 * 1024; // the CV of someone living there: PDF, 3 MB at most

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

const line = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const text = (v, max) => String(v == null ? "" : v).replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const whole = (v, hi) => { const n = Number(String(v).trim()); return Number.isInteger(n) && n >= 0 && n <= hi ? n : NaN; };
const okUrl = (v) => /^https:\/\/[^\s<>"']{6,300}$/i.test(String(v || "").trim());

// What the public page gets for one card. The email stays in the database.
const card = (r, rate) => ({ rating: rate && rate[r.id] ? rate[r.id] : null, id: r.id, kind: r.kind, name: r.name, company: r.company || "", countries: r.countries, cc: r.cc, role: r.role,
  license: r.kind === "consultant" ? (r.license_body || "") + (r.license_no ? " · " + r.license_no : "") : "",
  licenseBody: r.license_body || "", licenseNo: r.license_no || "", register: REGISTER[String(r.cc || "").toLowerCase()] || null,
  visas: String(r.visas || "").split("|").filter((v) => VISAS.includes(v)), offshore: r.offshore == null ? null : r.offshore === 1,
  firstFree: r.first_free == null ? !r.price : r.first_free === 1, priceText: r.price_text || (r.price ? "$" + r.price : ""),
  linkedin: r.linkedin || "", years: r.years, languages: r.languages, price: r.price, booking: r.booking_url,
  bio: r.bio, since: (r.decided_at || r.created_at).slice(0, 10) });

// A profile can be shown only when the part the client sees is filled in: the contact link and the languages.
const complete = (r) => !!(r && (r.kind === "consultant" ? r.booking_url && r.languages : r.booking_url && r.bio && r.price >= 5 && r.role));
const finishUrl = (id) => "https://uhirable.com/experts?finish=" + id + "#finish";

// The second step (/experts?finish=<id>): what clients see on the card. Returns { row } or { error }.
function readProfile(b, kind) {
  const role = line(b.role, 90), languages = line(b.languages, 120), booking = String(b.booking || "").trim().slice(0, 300);
  const years = whole(b.years, 60), price = whole(b.price, 2000), bio = text(b.bio, 700);
  if (kind === "local" && role.length < 2) return { error: "Enter what you do there (your job or role)." };
  if (Number.isNaN(years)) return { error: "Enter your years of experience" + (kind === "local" ? " living there" : "") + " as a number." };
  if (languages.length < 2) return { error: "Enter the languages you speak." };
  if (Number.isNaN(price) || price < 5) return { error: "Enter your price per session in US dollars (at least 5)." };
  if (!okUrl(booking)) return { error: "Enter your booking link (https://...), such as a Calendly or Cal.com page where clients book and pay you." };
  if (bio.length < 80) return { error: "Write at least 80 characters about who you help and how a session works." };
  if (/(https?:\/\/|www\.)/i.test(bio)) return { error: "Links are not allowed in the bio. Your booking link has its own field." };
  return { row: { role, years, languages, price, booking, bio } };
}

// Reads and checks the join form. Returns { row } or { error }.
function readForm(b) {
  const kind = b.kind === "consultant" || b.kind === "local" ? b.kind : "";
  const name = line(b.name, 60), email = line(b.email, 120).toLowerCase(), countries = line(b.countries, 120);
  const cc = String(b.cc || "").toLowerCase(), role = line(b.role, 90), languages = line(b.languages, 200);
  const licenseNo = line(b.licenseNo, 40), licenseBody = line(b.licenseBody, 60);
  const linkedin = String(b.linkedin || "").trim().slice(0, 200), booking = String(b.booking || "").trim().slice(0, 300);
  const years = whole(b.years, 60), price = whole(b.price, 2000), bio = text(b.bio, 700);
  const video = String(b.video || "").trim().slice(0, 300);
  const company = line(b.company, 80); // optional firm name, shown under the name on the card (added 17 Dec 2026)
  if (!kind) return { error: "Choose which kind of expert you are." };
  if (kind === "local") return { error: "Sign-ups for people living abroad are closed. U Hirable now lists licensed immigration consultants only." };
  if (name.length < 2) return { error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter your email address." };
  if (kind === "local" && countries.length < 2) return { error: "Enter your city and country." };
  if (!/^[a-z]{2}$/.test(cc)) return { error: "Choose the country you advise on." };
  if (kind === "consultant") {
    if (!LICENSING[cc]) return { error: "Choose your licensing." };
    if (!LICENSING[cc].includes(licenseBody)) return { error: "Choose your licensing." };
    if (licenseNo.length < 3) return { error: "Enter your licence or registration number. It is checked on the official register." };
    const visas = (Array.isArray(b.visas) ? b.visas : []).map((v) => String(v)).filter((v, i, a) => VISAS.includes(v) && a.indexOf(v) === i);
    if (!visas.length) return { error: "Tick at least one kind of visa you help with." };
    if (b.offshore !== "yes" && b.offshore !== "no") return { error: "Say whether you take clients who are still outside the country." };
    if (b.first !== "free" && b.first !== "paid") return { error: "Choose whether your first consultation is free or paid." };
    const priceText = line(b.priceText, 40);
    if (/(https?:\/\/|www\.)/i.test(priceText)) return { error: "Write the price as plain text, such as NZD 150." };
    if (!okUrl(booking)) return { error: "Enter the link where clients contact or book you. It must start with https://" };
    if (languages.length < 2) return { error: "Choose the languages you speak." };
    if (/(https?:\/\/|www\.)/i.test(company)) return { error: "Write the company name as plain text, without a link." };
    if (b.consent !== true) return { error: "Tick the box to agree before you send the form." };
    return { row: { kind, name, company, email, countries: CNAME[cc], cc, role: "", licenseNo, licenseBody, linkedin: "", years: 0, languages, price: 0, booking, bio: "", video: "",
      visas: visas.join("|"), offshore: b.offshore === "yes" ? 1 : 0, firstFree: b.first === "free" ? 1 : 0, priceText } };
  } else {
    if (b.short !== true && role.length < 2) return { error: "Enter what you do there (your job or role)." };
    if (!/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s/?#]{2,100}\/?$/i.test(linkedin)) return { error: "Enter your LinkedIn profile link, like https://www.linkedin.com/in/your-name" };
  }
  if (kind === "local" && video && !okUrl(video)) return { error: "The video link must start with https://. It is optional: leave it empty if you have none." };
  if (b.consent !== true) return { error: "Tick the box to agree before you sign up." };
  // The short sign-up: the card details are asked for after approval (readProfile).
  if (b.short === true) return { row: { kind, name, email, countries, cc, role: "", licenseNo, licenseBody, linkedin: linkedin.replace(/\/$/, ""), years: 0, languages: "", price: 0, booking: "", bio: "", short: true, video: kind === "local" ? video : "" } };
  if (Number.isNaN(years)) return { error: "Enter your years of experience" + (kind === "local" ? " living there" : "") + " as a number." };
  if (languages.length < 2) return { error: "Enter the languages you speak." };
  if (Number.isNaN(price) || price < 5) return { error: "Enter your price per session in US dollars (at least 5)." };
  if (!okUrl(booking)) return { error: "Enter your booking link (https://...), such as a Calendly or Cal.com page where clients book and pay you." };
  if (bio.length < 80) return { error: "Write at least 80 characters about who you help and how a session works." };
  if (/(https?:\/\/|www\.)/i.test(bio)) return { error: "Links are not allowed in the bio. Your booking link has its own field." };
  return { row: { kind, name, email, countries, cc, role, licenseNo, licenseBody, linkedin: linkedin.replace(/\/$/, ""), years, languages, price, booking, bio, video: kind === "local" ? video : "" } };
}

// The owner's edit of an application on /experts-admin (added 16 Dec 2026). Same checks as the form, without the consent box.
// Returns { set } (the database columns and their new values) or { error }.
function readEdit(b) {
  const name = line(b.name, 60), email = line(b.email, 120).toLowerCase(), cc = String(b.cc || "").toLowerCase();
  const licenseBody = line(b.licenseBody, 60), licenseNo = line(b.licenseNo, 40), languages = line(b.languages, 200);
  const booking = String(b.booking || "").trim().slice(0, 300), priceText = line(b.priceText, 40), bio = text(b.bio, 700), company = line(b.company, 80);
  if (name.length < 2) return { error: "Enter the name." };
  if (/(https?:\/\/|www\.)/i.test(company)) return { error: "Write the company name as plain text, without a link." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a valid email." };
  if (!LICENSING[cc]) return { error: "Choose the country." };
  if (!LICENSING[cc].includes(licenseBody)) return { error: "The licensing does not match the country. " + CNAME[cc] + " takes " + LICENSING[cc].join(" or ") + "." };
  if (licenseNo.length < 3) return { error: "Enter the licence or registration number." };
  const visas = (Array.isArray(b.visas) ? b.visas : []).map((v) => String(v)).filter((v, i, a) => VISAS.includes(v) && a.indexOf(v) === i);
  if (!visas.length) return { error: "Tick at least one kind of visa." };
  if (b.offshore !== "yes" && b.offshore !== "no") return { error: "Choose whether they take clients outside the country." };
  if (b.first !== "free" && b.first !== "paid") return { error: "Choose whether the first consultation is free or paid." };
  if (/(https?:\/\/|www\.)/i.test(priceText)) return { error: "Write the price as plain text, such as NZD 150." };
  if (!okUrl(booking)) return { error: "The contact link must start with https://" };
  if (languages.length < 2) return { error: "Enter the languages." };
  if (/(https?:\/\/|www\.)/i.test(bio)) return { error: "Links are not allowed in the bio." };
  return { set: { name, company, email, cc, countries: CNAME[cc], license_body: licenseBody, license_no: licenseNo, visas: visas.join("|"), offshore: b.offshore === "yes" ? 1 : 0,
    first_free: b.first === "free" ? 1 : 0, price_text: priceText, booking_url: booking, languages, bio } };
}
// What each column is called in the edit history.
const EDIT_LABEL = { name: "Name", company: "Company", email: "Email", cc: "Country", countries: "", license_body: "Licensing", license_no: "Licence number", visas: "Visas", offshore: "Clients outside the country",
  first_free: "First consultation", price_text: "Price", booking_url: "Contact link", languages: "Languages", bio: "About" };
const editShow = (k, v) => k === "offshore" ? (v === 1 ? "yes" : v === 0 ? "no" : "") : k === "first_free" ? (v === 1 ? "free" : v === 0 ? "paid" : "") : k === "visas" ? String(v || "").split("|").join(", ") : k === "cc" ? CNAME[v] || String(v || "") : String(v == null ? "" : v);

async function human(env, token, ip) {
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token || "") });
  if (ip) body.set("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const d = await r.json().catch(() => ({}));
  return d.success === true;
}

// Tells the owner that an expert application is waiting. A failure here never blocks the form.
async function notify(env, r, cv) {
  const note = (v) => env.DB.prepare("INSERT INTO meta (k, v) VALUES ('last_notify_expert', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(new Date().toISOString() + " " + v).run().catch(() => {});
  if (!env.MAIL || !env.TALENT_NOTIFY_EMAIL) return note("skipped: " + (!env.MAIL ? "no MAIL binding" : "no TALENT_NOTIFY_EMAIL"));
  const from = "talent@uhirable.com", to = env.TALENT_NOTIFY_EMAIL;
  const subject = "New expert application: " + r.name + " (" + (r.kind === "consultant" ? "Immigration consultant" : "Living there") + ")";
  let body = ["A new expert application is waiting for your review.", "", "Kind: " + (r.kind === "consultant" ? "Licensed immigration consultant" : "Someone living there"),
    "Name: " + r.name, r.company ? "Company: " + r.company : "", "Email: " + r.email, "Countries: " + r.countries,
    r.kind === "consultant" ? "License: " + r.licenseBody + " " + r.licenseNo : "Role there: " + r.role,
    r.linkedin ? "LinkedIn: " + r.linkedin : "",
    r.video ? "Intro video: " + r.video : "",
    cv ? "CV: attached to this email. It is not kept on the site, so save it from here." : "",
    ...(r.short ? ["", "Short sign-up: price, booking link and bio are filled in by the expert after you approve."]
      : r.kind === "consultant" ? ["Visas: " + String(r.visas || "").split("|").join(", "), "Clients outside the country: " + (r.offshore ? "yes" : "no"), "Languages: " + r.languages,
        "First consultation: " + (r.firstFree ? "free" : "paid") + (r.priceText ? " · price: " + r.priceText : ""), "Contact link: " + r.booking, "", "Check the licence on: " + ((REGISTER[r.cc] || [])[1] || "the official register")]
      : ["Experience: " + r.years + " years", "Languages: " + r.languages, "Price: $" + r.price + " per session", "Booking: " + r.booking, "", "Bio:", r.bio]), "",
    "Review it here: https://uhirable.com/experts-admin"].filter((l) => l !== "").join("\n");
  // The CV travels only as an attachment on this one email. If the attachment is refused, the note still goes out and says so.
  if (cv) {
    try { await env.MAIL.send({ from, to, subject, text: body, attachments: [{ content: cv.data, filename: cv.name, type: "application/pdf", disposition: "attachment" }] }); return note("sent with CV"); }
    catch (e) { body = body.replace("CV: attached to this email. It is not kept on the site, so save it from here.", "CV: could NOT be attached (" + String((e && e.message) || e).slice(0, 120) + "). Ask the applicant to email it to you."); }
  }
  try { await env.MAIL.send({ from, to, subject, text: body }); await note(cv ? "sent WITHOUT the CV" : "sent"); }
  catch (e) {
    try {
      const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(body))).replace(/(.{76})/g, "$1\r\n");
      const raw = ["From: U Hirable <" + from + ">", "To: " + to, "Subject: " + subject.replace(/[^\x20-\x7e]/g, "?"), "Message-ID: <" + crypto.randomUUID() + "@uhirable.com>", "Date: " + new Date().toUTCString(),
        "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64].join("\r\n");
      await env.MAIL.send(new EmailMessage(from, to, raw));
      await note("sent (raw message)");
    } catch (x) { await note("failed: " + String((e && e.message) || e).slice(0, 200)); }
  }
}

async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

// A short line to the owner. Never blocks.
async function tell(env, subject, lines) {
  try { if (env.MAIL && env.TALENT_NOTIFY_EMAIL) await env.MAIL.send({ from: "talent@uhirable.com", to: env.TALENT_NOTIFY_EMAIL, subject, text: lines.join("\n") }); } catch (e) {}
}
const pageOf = () => "https://uhirable.com/experts";

// Links left from the paid listing (old approval emails): the listing is free now, so there is nothing to start.
const startSubscription = () => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>U Hirable</title><body style="font-family:system-ui,Arial;max-width:520px;margin:60px auto;padding:0 20px;line-height:1.6;color:#0d1240"><h1 style="font-size:1.3rem">U Hirable</h1><p>Listing on U Hirable is free now, so there is no subscription to start. Check where your application stands on <a href="${pageOf()}#status">the sign-up page</a>, or email hello@uhirable.com.</p></body>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

// ---- reviews: the client leaves an email when booking; two days later one review link is emailed ----
const REVIEW_AFTER_DAYS = 2;
const reviewLink = (t) => "https://uhirable.com/review?t=" + t;
const REVIEW_SUBJECT = (name) => "How was your session with " + name + "?";
const reviewBody = (name, t, first) => ["Hi" + (first ? " " + first : "") + ",", "", "You booked a session with " + name + " through U Hirable. How did it go?", "",
  "It takes a minute and helps the next person choose well:", reviewLink(t), "",
  "If something went wrong, you can tell us on the same page.", "", "U Hirable"].join("\n");
async function reviewTables(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS xp_reqs (token TEXT PRIMARY KEY, expert_id TEXT NOT NULL, email TEXT NOT NULL, first TEXT, last TEXT, created_at TEXT NOT NULL, due_at TEXT NOT NULL, sent_at TEXT, sent_how TEXT, review_id TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS xp_reviews (id TEXT PRIMARY KEY, expert_id TEXT NOT NULL, token TEXT, stars INTEGER, comment TEXT, name TEXT, problem INTEGER DEFAULT 0, created_at TEXT NOT NULL, status TEXT NOT NULL)").run();
}

// Runs once a day from the Worker's cron trigger (wrangler.jsonc). Emails the review links that are due.
// If the email service refuses (for example: sending only to verified addresses on the free plan), the request
// stays on /experts-admin under "Review requests to send", with a Gmail button.
export async function expertsCron(env) {
  if (!env.DB) return;
  await reviewTables(env);
  const now = new Date().toISOString();
  // Privacy: the client's email is cleared 30 days after the review link went out.
  await env.DB.prepare("UPDATE xp_reqs SET email = '', last = '' WHERE sent_at IS NOT NULL AND sent_at < ?").bind(new Date(Date.now() - 30 * 864e5).toISOString()).run();
  if (!env.MAIL) return;
  const { results } = await env.DB.prepare("SELECT q.token, q.email, q.first, e.name AS ename FROM xp_reqs q JOIN experts e ON e.id = q.expert_id WHERE q.sent_at IS NULL AND (q.sent_how IS NULL OR q.sent_how = '') AND q.due_at <= ? AND q.email != '' LIMIT 50").bind(now).all();
  for (const q of results) {
    try {
      await env.MAIL.send({ from: "talent@uhirable.com", to: q.email, subject: REVIEW_SUBJECT(q.ename), text: reviewBody(q.ename, q.token, q.first) });
      await env.DB.prepare("UPDATE xp_reqs SET sent_at = ?, sent_how = 'auto' WHERE token = ?").bind(new Date().toISOString(), q.token).run();
    } catch (e) {
      await env.DB.prepare("UPDATE xp_reqs SET sent_how = ? WHERE token = ?").bind("manual: " + String((e && (e.code || e.message)) || e).slice(0, 80), q.token).run();
    }
  }
}

let colsReady = false;
// Edit history of the owner's changes on /experts-admin (one row per save).
const editTable = (env) => env.DB.prepare("CREATE TABLE IF NOT EXISTS xp_edits (id TEXT PRIMARY KEY, expert_id TEXT NOT NULL, at TEXT NOT NULL, changes TEXT NOT NULL)").run();
export async function expertsApi(request, env, url, ctx) {
  const path = url.pathname.replace(/\/+$/, "");
  if (!env.DB) return json({ error: "Not set up yet." }, 503);
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS experts (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, countries TEXT NOT NULL, cc TEXT, role TEXT,
    license_no TEXT, license_body TEXT, linkedin TEXT, years INTEGER, languages TEXT, price INTEGER,
    booking_url TEXT NOT NULL, bio TEXT NOT NULL, founding INTEGER DEFAULT 0, decided_at TEXT, consent_at TEXT, sub_id TEXT, video_url TEXT)`).run();

  // Columns added on 16 Dec 2026 (free listing). Tried once per Worker start; "already there" is fine.
  if (!colsReady) { for (const c of ["visas TEXT", "offshore INTEGER", "first_free INTEGER", "price_text TEXT", "company TEXT"]) await env.DB.prepare("ALTER TABLE experts ADD COLUMN " + c).run().catch(() => {}); colsReady = true; }

  if (path === "/api/experts" && request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM experts WHERE status = 'live' ORDER BY decided_at ASC LIMIT 200").all();
    await reviewTables(env);
    const rate = {};
    const rs = await env.DB.prepare("SELECT expert_id, AVG(stars) AS a, COUNT(*) AS n FROM xp_reviews WHERE status = 'approved' AND problem = 0 GROUP BY expert_id").all();
    for (const x of rs.results) rate[x.expert_id] = { avg: Math.round(x.a * 10) / 10, n: x.n };
    return json({ experts: results.filter((r) => r.kind === "consultant" && complete(r)).map((r) => card(r, rate)) }, 200, { "cache-control": "public, max-age=60" });
  }

  if (path === "/api/experts/start" && request.method === "GET") return startSubscription();

  if (request.method !== "POST") return json({ error: "Not found." }, 404);
  if (path === "/api/experts/paypal") return json({ ok: true }); // PayPal may still call the old webhook: nothing to do
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== url.host) return json({ error: "Not allowed." }, 403);
  // The join form of someone living there comes as a form with a file (the CV); everything else is JSON.
  let b = null, cvFile = null;
  if (path === "/api/experts" && /^multipart\/form-data/i.test(request.headers.get("content-type") || "")) {
    if (Number(request.headers.get("content-length") || 0) > CV_MAX + 200000) return json({ error: "The CV is too large. Attach a PDF under 3 MB." }, 413);
    const fd = await request.formData().catch(() => null);
    if (fd) {
      b = {};
      for (const [k, v] of fd) if (typeof v === "string") b[k] = v;
      b.short = b.short === "true"; b.consent = b.consent === "true";
      const f = fd.get("cv"); if (f && typeof f !== "string") cvFile = f;
    }
  } else b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") return json({ error: "Bad request." }, 400);

  if (path === "/api/experts") {
    if (!env.TURNSTILE_SECRET) return json({ error: "The form is not open yet. Please try again later." }, 503);
    if (b.website) return json({ ok: true }); // hidden field only robots fill in
    const f = readForm(b);
    if (f.error) return json({ error: f.error }, 400);
    // Someone living there: the CV is required, a real PDF, under 3 MB. It is only passed on by email below.
    let cv = null;
    if (f.row.kind === "local") {
      if (!cvFile || !cvFile.size) return json({ error: "Attach your CV as a PDF." }, 400);
      if (cvFile.size > CV_MAX) return json({ error: "The CV is too large. Attach a PDF under 3 MB." }, 400);
      const data = await cvFile.arrayBuffer(), head = new Uint8Array(data.slice(0, 5));
      if (!(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2d)) return json({ error: "The CV must be a PDF file." }, 400);
      cv = { data, name: "CV - " + (f.row.name.replace(/[^A-Za-z0-9 ._-]/g, "").trim() || "expert") + ".pdf" };
    }
    if (!(await human(env, b.token, request.headers.get("cf-connecting-ip")))) return json({ error: "The robot check did not pass. Please try it again." }, 400);
    const waiting = await env.DB.prepare("SELECT COUNT(*) AS n FROM experts WHERE status = 'pending'").first();
    if (waiting && waiting.n >= MAX_PENDING) return json({ error: "We are reviewing many applications right now. Please try again tomorrow." }, 429);
    const dup = await env.DB.prepare("SELECT id FROM experts WHERE lower(email) = ? AND status != 'rejected'").bind(f.row.email).first();
    if (dup) return json({ error: "An application with this email has already been sent. Check your status below on this page." }, 409);
    const r = f.row, now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO experts (id, created_at, status, kind, name, email, countries, cc, role, license_no, license_body, linkedin, years, languages, price, booking_url, bio, consent_at, video_url, visas, offshore, first_free, price_text, company)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), now, r.kind, r.name, r.email, r.countries, r.cc, r.role, r.licenseNo, r.licenseBody, r.linkedin, r.years, r.languages, r.price, r.booking, r.bio, now, r.video || "", r.visas || "", r.offshore == null ? null : r.offshore, r.firstFree == null ? null : r.firstFree, r.priceText || "", r.company || "").run();
    if (ctx && ctx.waitUntil) ctx.waitUntil(notify(env, r, cv)); else await notify(env, r, cv);
    return json({ ok: true });
  }

  if (path === "/api/experts/profile") {
    const id = String(b.id || "");
    const r = /^[0-9a-f-]{36}$/i.test(id) ? await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first() : null;
    if (!r || r.status === "rejected") return json({ error: "This link is not valid. Email hello@uhirable.com and we will help." }, 404);
    const next = null;
    if (b.save !== true) return json({ kind: r.kind, first: String(r.name).split(/\s+/)[0], status: r.status, complete: complete(r), next });
    if (r.status === "live" && complete(r)) return json({ error: "Your profile is already live. To change it, email hello@uhirable.com." }, 409);
    const f = readProfile(b, r.kind);
    if (f.error) return json({ error: f.error }, 400);
    const p = f.row;
    await env.DB.prepare("UPDATE experts SET role = ?, years = ?, languages = ?, price = ?, booking_url = ?, bio = ? WHERE id = ?")
      .bind(r.kind === "local" ? p.role : r.role, p.years, p.languages, p.price, p.booking, p.bio, r.id).run();
    return json({ ok: true, status: r.status, next });
  }

  if (path === "/api/experts/reviewreq") {
    if (b.website) return json({ ok: true }); // hidden field only robots fill in
    const email = line(b.email, 120).toLowerCase(), id = String(b.id || ""), first = line(b.first, 40), last = line(b.last, 40);
    if ((first + " " + last).trim().length < 2) return json({ error: "Enter your name." }, 400); // one name field since 17 Dec 2026: the last name can be empty
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email." }, 400);
    const x = /^[0-9a-f-]{36}$/i.test(id) ? await env.DB.prepare("SELECT id FROM experts WHERE id = ? AND status = 'live'").bind(id).first() : null;
    if (!x) return json({ error: "This consultant is not listed any more." }, 404);
    await reviewTables(env);
    const waiting = await env.DB.prepare("SELECT COUNT(*) AS n FROM xp_reqs WHERE sent_at IS NULL").first();
    if (waiting && waiting.n >= 2000) return json({ ok: true }); // a flood: quietly stop taking more
    const dup = await env.DB.prepare("SELECT token FROM xp_reqs WHERE expert_id = ? AND email = ? AND created_at > ?").bind(id, email, new Date(Date.now() - 30 * 864e5).toISOString()).first();
    if (!dup) {
      const now = new Date();
      await env.DB.prepare("INSERT INTO xp_reqs (token, expert_id, email, first, last, created_at, due_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID().replace(/-/g, ""), id, email, first, last, now.toISOString(), new Date(now.getTime() + REVIEW_AFTER_DAYS * 864e5).toISOString()).run();
    }
    return json({ ok: true });
  }

  if (path === "/api/experts/review") {
    await reviewTables(env);
    const t = String(b.t || "");
    const q = /^[0-9a-f]{32}$/i.test(t) ? await env.DB.prepare("SELECT q.*, e.name AS ename, e.license_body AS lic FROM xp_reqs q JOIN experts e ON e.id = q.expert_id WHERE q.token = ?").bind(t).first() : null;
    if (!q) return json({ error: "This review link is not valid. Email hello@uhirable.com if you need help." }, 404);
    if (q.review_id) return json({ error: "Thank you, your review for this session has already been sent." }, 409);
    if (b.save !== true) return json({ name: q.ename, license: q.lic || "", first: q.first || "" });
    const stars = whole(b.stars, 5), comment = text(b.comment, 600), who = line(b.name, 40) || line(q.first, 40), problem = b.problem === true ? 1 : 0;
    if (!problem && (Number.isNaN(stars) || stars < 1)) return json({ error: "Choose from 1 to 5 stars." }, 400);
    if (problem && comment.length < 10) return json({ error: "Tell us what went wrong, in a few words." }, 400);
    if (/(https?:\/\/|www\.)/i.test(comment)) return json({ error: "Links are not allowed in a review." }, 400);
    const rid = crypto.randomUUID(), now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO xp_reviews (id, expert_id, token, stars, comment, name, problem, created_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')")
      .bind(rid, q.expert_id, t, problem ? 0 : stars, comment, who, problem, now).run();
    await env.DB.prepare("UPDATE xp_reqs SET review_id = ? WHERE token = ?").bind(rid, t).run();
    const note = problem ? "A client reported a problem with " + q.ename : "New review for " + q.ename + ": " + stars + " stars";
    if (ctx && ctx.waitUntil) ctx.waitUntil(tell(env, note, [note, "", comment || "(no comment)", who ? "From: " + who : "", "", "Approve or hide it on https://uhirable.com/experts-admin"]));
    return json({ ok: true });
  }

  if (path === "/api/experts/status") {
    const email = line(b.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter the email you applied with." }, 400);
    const r = await env.DB.prepare("SELECT * FROM experts WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 1").bind(email).first();
    if (!r) return json({ status: "none" });
    if (r.status === "pending") return json({ status: "pending" });
    if (r.status === "rejected") return json({ status: "rejected" });
    if (r.status === "live") return json({ status: "live" });
    return json({ status: "approved" });
  }

  if (path === "/api/experts/admin") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await same(String(b.password || ""), env.TALENT_ADMIN_PASSWORD))) {
      await new Promise((ok) => setTimeout(ok, 800));
      return json({ error: "Wrong password." }, 401);
    }
    const id = String(b.id || ""), now = new Date().toISOString();
    if (b.action === "approve" || b.action === "live") {
      // Free listing: approving shows the profile straight away.
      const r = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first();
      if (!r) return json({ error: "This application is not there any more." }, 404);
      if (r.kind !== "consultant") return json({ error: "Only licensed immigration consultants are listed." }, 400);
      if (!complete(r)) return json({ error: "This profile is missing " + (!r.booking_url ? "the contact link" : "the languages") + ", so it cannot go live. It would not show on the site." }, 400);
      await env.DB.prepare("UPDATE experts SET status = 'live', founding = 0, decided_at = ? WHERE id = ?").bind(now, id).run();
    }
    else if (b.action === "edit") {
      const r = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first();
      if (!r) return json({ error: "This application is not there any more." }, 404);
      if (r.kind !== "consultant") return json({ error: "Only consultant applications can be edited." }, 400);
      const f = readEdit(b.fields || {});
      if (f.error) return json({ error: f.error }, 400);
      const changes = Object.keys(f.set).filter((k) => EDIT_LABEL[k] && String(r[k] == null ? "" : r[k]) !== String(f.set[k])).map((k) => ({ f: EDIT_LABEL[k], from: editShow(k, r[k]), to: editShow(k, f.set[k]) }));
      if (changes.length) {
        const keys = Object.keys(f.set);
        await env.DB.prepare("UPDATE experts SET " + keys.map((k) => k + " = ?").join(", ") + " WHERE id = ?").bind(...keys.map((k) => f.set[k]), id).run();
        await editTable(env);
        await env.DB.prepare("INSERT INTO xp_edits (id, expert_id, at, changes) VALUES (?, ?, ?, ?)").bind(crypto.randomUUID(), id, now, JSON.stringify(changes)).run();
      }
    }
    else if (b.action === "reject") await env.DB.prepare("UPDATE experts SET status = 'rejected', founding = 0, decided_at = ? WHERE id = ?").bind(now, id).run();
    else if (b.action === "delete") await env.DB.prepare("DELETE FROM experts WHERE id = ?").bind(id).run();
    else if (b.action === "review_ok" || b.action === "review_hide") { await reviewTables(env); await env.DB.prepare("UPDATE xp_reviews SET status = ? WHERE id = ?").bind(b.action === "review_ok" ? "approved" : "hidden", id).run(); }
    else if (b.action === "req_sent") { await reviewTables(env); await env.DB.prepare("UPDATE xp_reqs SET sent_at = ?, sent_how = 'gmail' WHERE token = ?").bind(now, id).run(); }
    else if (!["list", "review_ok", "review_hide", "req_sent", "edit"].includes(b.action)) return json({ error: "Unknown action." }, 400);
    const { results } = await env.DB.prepare("SELECT * FROM experts ORDER BY created_at DESC LIMIT 1000").all();
    await reviewTables(env);
    const reviews = (await env.DB.prepare("SELECT v.*, e.name AS ename FROM xp_reviews v LEFT JOIN experts e ON e.id = v.expert_id ORDER BY v.created_at DESC LIMIT 200").all()).results;
    const toSend = (await env.DB.prepare("SELECT q.token, q.email, q.first, q.last, q.due_at, q.sent_how, e.name AS ename FROM xp_reqs q LEFT JOIN experts e ON e.id = q.expert_id WHERE q.sent_at IS NULL AND q.due_at <= ? AND q.email != '' ORDER BY q.due_at LIMIT 100").bind(now).all()).results
      .map((q) => ({ ...q, link: reviewLink(q.token), subject: REVIEW_SUBJECT(q.ename), body: reviewBody(q.ename, q.token, q.first) }));
    const waitingReqs = (await env.DB.prepare("SELECT COUNT(*) AS n FROM xp_reqs WHERE sent_at IS NULL AND due_at > ?").bind(now).first()).n;
    await editTable(env);
    const hist = {};
    for (const h of (await env.DB.prepare("SELECT * FROM xp_edits ORDER BY at DESC LIMIT 2000").all()).results) {
      let c = []; try { c = JSON.parse(h.changes); } catch (e) {}
      (hist[h.expert_id] = hist[h.expert_id] || []).push({ at: h.at, changes: c });
    }
    return json({ reviews, toSend, waitingReqs, experts: results.map((r) => ({ ...card(r), email: r.email, status: r.status, complete: complete(r), created: r.created_at.slice(0, 10), video: r.video_url || "", history: hist[r.id] || [] })) });
  }

  return json({ error: "Not found." }, 404);
}
