// Experts: paid advice from licensed immigration consultants. A consultant pays U Hirable a monthly
// subscription to be listed; clients book and pay the consultant directly (on the consultant's own Cal.com or
// Calendly page). U Hirable holds no money.
//   kind "consultant" -> licensed immigration consultants (license checked on the official register). Since 5 Dec 2026
//                        they sign up in ONE form (experts.html): name, email, country, licensing, licence number,
//                        price per session, booking link (Cal.com / Calendly) and languages. No second step.
//   kind "local"      -> people living in the destination country. Closed to new sign-ups on 5 Dec 2026; the
//                        rows already saved stay in the database and are not shown publicly.
//
//   GET  /api/experts         -> live expert cards + how many founding slots are used
//   POST /api/experts         -> an expert sends the join form (checked by Turnstile); saved as "pending".
//                                Someone living there also attaches a CV (PDF): it is emailed to the owner with the
//                                notification and is never written to the database or kept anywhere on the site.
//                                with "short": true only the few sign-up fields are needed (experts.html); the rest comes later
//   POST /api/experts/profile -> { id } tells what that expert still has to fill in; with the fields it saves them
//                                (price, booking link, languages, years, bio, and the role for locals)
//   POST /api/experts/status  -> { email } -> where the application stands; when approved, the subscribe link
//   POST /api/experts/admin   -> review page: list, approve, reject, live, delete, setplans (admin password)
//   GET  /api/experts/start?id=<expert id> -> the link in the approval email and on the status check: starts that expert's
//                                PayPal subscription (their own plan, tagged with their id) and sends them to PayPal
//   POST /api/experts/reviewreq -> a client pressed "Book a session": { id, first, last, email }, all required before
//                                the booking page opens. Two days later the daily run (expertsCron, from the Worker's cron trigger) emails
//                                them one review link. The email is cleared 30 days after that.
//   POST /api/experts/review  -> { t } -> the consultant this review link is for; with { t, stars, comment, name, problem }
//                                saves the review as "pending" (one review per link). Shown on the card once approved.
//   POST /api/experts/paypal  -> PayPal's webhook: subscription activated -> the profile goes live by itself;
//                                cancelled / suspended / expired -> the profile comes down (status back to "approved")
//
// PayPal settings on the Worker (secrets): PAYPAL_CLIENT_ID, PAYPAL_SECRET, PAYPAL_WEBHOOK_ID. Without them the
// start link falls back to the plain plan link and going live stays a manual press on the review page.
//
// Statuses: pending (sent) -> approved (verified; waiting for the subscription) -> live (subscribed, shown on the page).
// The first FOUNDING_SLOTS approved experts of each kind get the founding price for good; assigned at approval.
// The PayPal subscribe links live in the meta table (keys pp_cons_f, pp_cons_r, pp_local_f, pp_local_r),
// so they can be set or changed without a deploy. Secrets reused from Open to Work:
// TURNSTILE_SECRET, TALENT_ADMIN_PASSWORD, TALENT_NOTIFY_EMAIL (+ the MAIL binding).

import { EmailMessage } from "cloudflare:email";

const FOUNDING_SLOTS = 5;
const PRICES = { consultant: { f: 19, r: 25 }, local: { f: 7, r: 10 } };
const PLAN_KEYS = { consultant: { f: "pp_cons_f", r: "pp_cons_r" }, local: { f: "pp_local_f", r: "pp_local_r" } };
const BODIES = ["CICC (Canada)", "OISC/IAA (UK)", "MARA (Australia)", "IAA (New Zealand)", "US attorney / DOJ accredited", "Rechtsanwalt (Germany)", "Solicitor (Ireland)", "Other official register"];
// The only countries a consultant can sign up for, each with the licensing it accepts (same order as experts.html).
const LICENSING = { ca: ["CICC (Canada)"], gb: ["OISC/IAA (UK)"], au: ["MARA (Australia)"], nz: ["IAA (New Zealand)"],
  us: ["US attorney / DOJ accredited"], de: ["Rechtsanwalt (Germany)"], ie: ["Solicitor (Ireland)"] };
const CNAME = { ca: "Canada", gb: "United Kingdom", au: "Australia", nz: "New Zealand", us: "United States", de: "Germany", ie: "Ireland" };
// Clients book and pay on the consultant's own scheduling page: Cal.com or Calendly only (no meeting-room links).
const okBooking = (v) => { try { const u = new URL(String(v || "").trim()); return u.protocol === "https:" && /(^|\.)(cal\.com|cal\.eu|calendly\.com)$/i.test(u.hostname) && u.pathname.length > 1; } catch (e) { return false; } };
const MAX_PENDING = 200;
const CV_MAX = 3 * 1024 * 1024; // the CV of someone living there: PDF, 3 MB at most

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

const line = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const text = (v, max) => String(v == null ? "" : v).replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const whole = (v, hi) => { const n = Number(String(v).trim()); return Number.isInteger(n) && n >= 0 && n <= hi ? n : NaN; };
const okUrl = (v) => /^https:\/\/[^\s<>"']{6,300}$/i.test(String(v || "").trim());

// What the public page gets for one card. The email stays in the database.
const card = (r, rate) => ({ rating: rate && rate[r.id] ? rate[r.id] : null, id: r.id, kind: r.kind, name: r.name, countries: r.countries, cc: r.cc, role: r.role,
  license: r.kind === "consultant" ? (r.license_body || "") + (r.license_no ? " · " + r.license_no : "") : "",
  linkedin: r.linkedin || "", years: r.years, languages: r.languages, price: r.price, booking: r.booking_url,
  bio: r.bio, founding: r.founding === 1, since: (r.decided_at || r.created_at).slice(0, 10) });

// A profile can be shown and subscribed to only when the part the client sees is filled in.
// Consultant: a booking link and languages (the price is set in the same form; 0 means a free first session).
const complete = (r) => !!(r && (r.kind === "consultant" ? r.booking_url && r.languages : r.booking_url && r.bio && r.price >= 5 && r.role));
const finishUrl = (id) => "https://uhirable.com/experts?finish=" + id + "#finish";

// The second step (experts.html?finish=<id>): what clients see on the card. Returns { row } or { error }.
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
    if (String(b.price == null ? "" : b.price).trim() === "" || Number.isNaN(price)) return { error: "Enter your price per session in US dollars (0 if the first session is free)." };
    if (!okBooking(booking)) return { error: "Enter your booking link from Cal.com or Calendly, like https://cal.com/your-name. Clients book and pay you there." };
    if (languages.length < 2) return { error: "Choose the languages you speak." };
    if (b.consent !== true) return { error: "Tick the box to agree before you sign up." };
    return { row: { kind, name, email, countries: CNAME[cc], cc, role: "", licenseNo, licenseBody, linkedin: "", years: 0, languages, price, booking, bio: "", video: "" } };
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
    "Name: " + r.name, "Email: " + r.email, "Countries: " + r.countries,
    r.kind === "consultant" ? "License: " + r.licenseBody + " " + r.licenseNo : "Role there: " + r.role,
    r.linkedin ? "LinkedIn: " + r.linkedin : "",
    r.video ? "Intro video: " + r.video : "",
    cv ? "CV: attached to this email. It is not kept on the site, so save it from here." : "",
    ...(r.short ? ["", "Short sign-up: price, booking link and bio are filled in by the expert after you approve."]
      : r.kind === "consultant" ? ["Languages: " + r.languages, "Price: " + (r.price ? "$" + r.price + " per session" : "free first session"), "Booking: " + r.booking]
      : ["Experience: " + r.years + " years", "Languages: " + r.languages, "Price: $" + r.price + " per session", "Booking: " + r.booking, "", "Bio:", r.bio]), "",
    "Review it here: https://uhirable.com/experts-admin.html"].filter((l) => l !== "").join("\n");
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

// Founding slots used for one kind: approved or live experts that hold one.
const foundingUsed = (env, kind) =>
  env.DB.prepare("SELECT COUNT(*) AS n FROM experts WHERE kind = ? AND founding = 1 AND status IN ('approved','live')").bind(kind).first().then((r) => (r ? r.n : 0));

// The PayPal subscribe link for one expert, from the meta table. Null when not set yet.
async function planUrl(env, kind, founding) {
  const k = PLAN_KEYS[kind][founding ? "f" : "r"];
  const row = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first();
  return row && okUrl(row.v) ? row.v : null;
}

// ---- PayPal ----
const PP = "https://api-m.paypal.com";
const ppReady = (env) => !!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET);
async function ppToken(env) {
  const r = await fetch(PP + "/v1/oauth2/token", { method: "POST",
    headers: { authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_SECRET), "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials" });
  const d = await r.json().catch(() => ({}));
  return r.ok && d.access_token ? d.access_token : null;
}
// A short line to the owner about something PayPal did. Never blocks.
async function tell(env, subject, lines) {
  try { if (env.MAIL && env.TALENT_NOTIFY_EMAIL) await env.MAIL.send({ from: "talent@uhirable.com", to: env.TALENT_NOTIFY_EMAIL, subject, text: lines.join("\n") }); } catch (e) {}
}
const pageOf = () => "https://uhirable.com/experts";

// The approved expert presses the link: make their subscription (tagged with their id, so the webhook knows whose it is) and go to PayPal.
async function startSubscription(env, id) {
  const html = (t) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>U Hirable</title><body style="font-family:system-ui,Arial;max-width:520px;margin:60px auto;padding:0 20px;line-height:1.6;color:#0b1240"><h2>U Hirable Experts</h2><p>${t}</p><p><a href="https://uhirable.com/experts">Back to U Hirable</a></p></body>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  const r = /^[0-9a-f-]{36}$/i.test(id) ? await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first() : null;
  if (!r) return html("This link is not valid. Check your status on the page where you applied, or email hello@uhirable.com.");
  if (r.status === "live") return html("Your subscription is already active and your profile is live. Thank you!");
  if (r.status !== "approved") return html("Your application is not approved yet. We verify every profile within a day or two.");
  if (!complete(r)) return r.kind === "consultant"
    ? html("Your profile is missing your booking link or languages. Email hello@uhirable.com with them and we will add them, then this link takes you to PayPal.")
    : Response.redirect(finishUrl(r.id), 302); // older local profiles: the card details first, then PayPal
  // Counted for experts-stats.html: an approved expert opened their subscribe link.
  try {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    await env.DB.prepare("INSERT INTO site_stats (day, dim, key, n, secs) VALUES (?, 'xpev', ?, 1, 0) ON CONFLICT (day, dim, key) DO UPDATE SET n = n + 1").bind(day, "Opened the subscribe link (" + r.kind + ")").run();
  } catch (e) {}
  const plan = await planUrl(env, r.kind, r.founding === 1);
  if (!plan) return html("The subscription link is being set up. Please try again within a day.");
  const planId = (plan.match(/[?&]plan_id=([A-Z0-9-]+)/i) || [])[1];
  if (ppReady(env) && planId) {
    try {
      const token = await ppToken(env);
      if (token) {
        const back = pageOf(r.kind);
        const res = await fetch(PP + "/v1/billing/subscriptions", { method: "POST",
          headers: { authorization: "Bearer " + token, "content-type": "application/json", "paypal-request-id": "uh-" + r.id + "-" + new Date().toISOString().slice(0, 13) },
          body: JSON.stringify({ plan_id: planId, custom_id: r.id,
            application_context: { brand_name: "U Hirable", user_action: "SUBSCRIBE_NOW", shipping_preference: "NO_SHIPPING",
              return_url: back + "?subscribed=1#status", cancel_url: back + "#status" } }) });
        const d = await res.json().catch(() => ({}));
        const go = ((d.links || []).find((l) => l.rel === "approve") || {}).href;
        if (res.ok && go) return Response.redirect(go, 302);
      }
    } catch (e) {}
  }
  return Response.redirect(plan, 302); // plain plan link: still works, but going live then needs the review page
}

// PayPal tells us what happened to a subscription. Only messages PayPal itself confirms are acted on.
async function paypalHook(request, env) {
  const raw = await request.text();
  if (!ppReady(env) || !env.PAYPAL_WEBHOOK_ID) return json({ error: "not set up" }, 503);
  let ev; try { ev = JSON.parse(raw); } catch (e) { return json({ error: "bad" }, 400); }
  const h = (n) => request.headers.get(n) || "";
  const token = await ppToken(env);
  if (!token) return json({ error: "paypal unavailable" }, 503);
  const vr = await fetch(PP + "/v1/notifications/verify-webhook-signature", { method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: `{"auth_algo":${JSON.stringify(h("paypal-auth-algo"))},"cert_url":${JSON.stringify(h("paypal-cert-url"))},"transmission_id":${JSON.stringify(h("paypal-transmission-id"))},"transmission_sig":${JSON.stringify(h("paypal-transmission-sig"))},"transmission_time":${JSON.stringify(h("paypal-transmission-time"))},"webhook_id":${JSON.stringify(env.PAYPAL_WEBHOOK_ID)},"webhook_event":${raw}}` });
  const vd = await vr.json().catch(() => ({}));
  if (vd.verification_status !== "SUCCESS") return json({ error: "not verified" }, 400);

  const type = String(ev.event_type || ""), res = ev.resource || {}, subId = String(res.id || "").slice(0, 40);
  const payer = String((res.subscriber && res.subscriber.email_address) || "").toLowerCase();
  await env.DB.prepare("ALTER TABLE experts ADD COLUMN sub_id TEXT").run().catch(() => {});
  let x = null;
  if (/^[0-9a-f-]{36}$/i.test(String(res.custom_id || ""))) x = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(res.custom_id).first();
  if (!x && subId) x = await env.DB.prepare("SELECT * FROM experts WHERE sub_id = ?").bind(subId).first();
  const now = new Date().toISOString();

  if (type === "BILLING.SUBSCRIPTION.ACTIVATED" || type === "BILLING.SUBSCRIPTION.RE-ACTIVATED") {
    // Started from the plain plan link (no tag): match the PayPal email to one approved application.
    if (!x && payer) { const { results } = await env.DB.prepare("SELECT * FROM experts WHERE lower(email) = ? AND status = 'approved'").bind(payer).all(); if (results.length === 1) x = results[0]; }
    if (x && (x.status === "approved" || x.status === "live")) {
      await env.DB.prepare("UPDATE experts SET status = 'live', sub_id = ?, decided_at = ? WHERE id = ?").bind(subId, x.status === "live" ? x.decided_at : now, x.id).run();
      await tell(env, "Expert subscribed and is now live: " + x.name, [x.name + " (" + x.email + ") started the PayPal subscription.", "The profile is live on " + pageOf(x.kind), "Subscription: " + subId, "", "Nothing for you to do."]);
    } else {
      await tell(env, "PayPal subscription started, but no matching expert", ["A subscription started in PayPal and could not be matched to an approved application.", "PayPal email: " + (payer || "unknown"), "Subscription: " + subId, "",
        "If this is one of your approved experts, press \"Mark paid -> live\" on https://uhirable.com/experts-admin.html"]);
    }
  } else if (["BILLING.SUBSCRIPTION.CANCELLED", "BILLING.SUBSCRIPTION.SUSPENDED", "BILLING.SUBSCRIPTION.EXPIRED"].includes(type)) {
    if (x && x.status === "live" && (!x.sub_id || x.sub_id === subId)) {
      await env.DB.prepare("UPDATE experts SET status = 'approved', decided_at = ? WHERE id = ?").bind(now, x.id).run();
      await tell(env, "Expert subscription ended, profile taken down: " + x.name, [x.name + " (" + x.email + "): " + type.split(".").pop().toLowerCase() + " in PayPal.", "The profile is no longer shown. It moved back to \"Approved, unpaid\"; they can subscribe again with the same link."]);
    }
  } else if (type === "BILLING.SUBSCRIPTION.PAYMENT.FAILED" && x) {
    await tell(env, "Expert payment failed: " + x.name, [x.name + " (" + x.email + "): a subscription payment failed. PayPal retries by itself; the profile stays up unless PayPal suspends the subscription."]);
  }
  return json({ ok: true });
}

// ---- reviews: the client leaves an email when booking; two days later one review link is emailed ----
const REVIEW_AFTER_DAYS = 2;
const reviewLink = (t) => "https://uhirable.com/review.html?t=" + t;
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
// stays on experts-admin.html under "Review requests to send", with a Gmail button.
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

export async function expertsApi(request, env, url, ctx) {
  const path = url.pathname.replace(/\/+$/, "");
  if (!env.DB) return json({ error: "Not set up yet." }, 503);
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS experts (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT NOT NULL, email TEXT NOT NULL, countries TEXT NOT NULL, cc TEXT, role TEXT,
    license_no TEXT, license_body TEXT, linkedin TEXT, years INTEGER, languages TEXT, price INTEGER,
    booking_url TEXT NOT NULL, bio TEXT NOT NULL, founding INTEGER DEFAULT 0, decided_at TEXT, consent_at TEXT, sub_id TEXT, video_url TEXT)`).run();

  if (path === "/api/experts" && request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM experts WHERE status = 'live' ORDER BY founding DESC, decided_at ASC LIMIT 200").all();
    const founding = { consultant: await foundingUsed(env, "consultant"), local: await foundingUsed(env, "local") };
    await reviewTables(env);
    const rate = {};
    const rs = await env.DB.prepare("SELECT expert_id, AVG(stars) AS a, COUNT(*) AS n FROM xp_reviews WHERE status = 'approved' AND problem = 0 GROUP BY expert_id").all();
    for (const x of rs.results) rate[x.expert_id] = { avg: Math.round(x.a * 10) / 10, n: x.n };
    return json({ experts: results.filter((r) => r.kind === "consultant" && complete(r)).map((r) => card(r, rate)), founding, slots: FOUNDING_SLOTS, prices: PRICES }, 200, { "cache-control": "public, max-age=60" });
  }

  if (path === "/api/experts/start" && request.method === "GET") return startSubscription(env, String(url.searchParams.get("id") || ""));

  if (request.method !== "POST") return json({ error: "Not found." }, 404);
  if (path === "/api/experts/paypal") return paypalHook(request, env);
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
    await env.DB.prepare(`INSERT INTO experts (id, created_at, status, kind, name, email, countries, cc, role, license_no, license_body, linkedin, years, languages, price, booking_url, bio, consent_at, video_url)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), now, r.kind, r.name, r.email, r.countries, r.cc, r.role, r.licenseNo, r.licenseBody, r.linkedin, r.years, r.languages, r.price, r.booking, r.bio, now, r.video || "").run();
    if (ctx && ctx.waitUntil) ctx.waitUntil(notify(env, r, cv)); else await notify(env, r, cv);
    return json({ ok: true });
  }

  if (path === "/api/experts/profile") {
    const id = String(b.id || "");
    const r = /^[0-9a-f-]{36}$/i.test(id) ? await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first() : null;
    if (!r || r.status === "rejected") return json({ error: "This link is not valid. Email hello@uhirable.com and we will help." }, 404);
    const next = r.status === "approved" ? "https://uhirable.com/api/experts/start?id=" + r.id : null;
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
    if (first.length < 2 || last.length < 2) return json({ error: "Enter your first and last name." }, 400);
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
    if (ctx && ctx.waitUntil) ctx.waitUntil(tell(env, note, [note, "", comment || "(no comment)", who ? "From: " + who : "", "", "Approve or hide it on https://uhirable.com/experts-admin.html"]));
    return json({ ok: true });
  }

  if (path === "/api/experts/status") {
    const email = line(b.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter the email you applied with." }, 400);
    const r = await env.DB.prepare("SELECT * FROM experts WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 1").bind(email).first();
    if (!r) return json({ status: "none" });
    if (r.status === "pending") return json({ status: "pending" });
    if (r.status === "rejected") return json({ status: "rejected" });
    if (r.status === "live") return json({ status: "live", founding: r.founding === 1 });
    const price = PRICES[r.kind][r.founding === 1 ? "f" : "r"];
    const subscribe = (await planUrl(env, r.kind, r.founding === 1)) ? "https://uhirable.com/api/experts/start?id=" + r.id : null;
    return json({ status: "approved", founding: r.founding === 1, price, subscribe });
  }

  if (path === "/api/experts/admin") {
    if (!env.TALENT_ADMIN_PASSWORD) return json({ error: "The review page has no password yet." }, 503);
    if (!(await same(String(b.password || ""), env.TALENT_ADMIN_PASSWORD))) {
      await new Promise((ok) => setTimeout(ok, 800));
      return json({ error: "Wrong password." }, 401);
    }
    const id = String(b.id || ""), now = new Date().toISOString();
    if (b.action === "approve") {
      const r = await env.DB.prepare("SELECT kind FROM experts WHERE id = ?").bind(id).first();
      const founding = r && (await foundingUsed(env, r.kind)) < FOUNDING_SLOTS ? 1 : 0;
      await env.DB.prepare("UPDATE experts SET status = 'approved', founding = ?, decided_at = ? WHERE id = ?").bind(founding, now, id).run();
    } else if (b.action === "live") {
      const r = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(id).first();
      if (r && !complete(r)) return json({ error: "This profile is missing " + (r.kind === "consultant" ? (!r.booking_url ? "the booking link" : "the languages") : "the price, booking link or bio") + ", so it cannot go live. It would not show on the site." }, 400);
      await env.DB.prepare("UPDATE experts SET status = 'live', decided_at = ? WHERE id = ?").bind(now, id).run();
    }
    else if (b.action === "reject") await env.DB.prepare("UPDATE experts SET status = 'rejected', founding = 0, decided_at = ? WHERE id = ?").bind(now, id).run();
    else if (b.action === "delete") await env.DB.prepare("DELETE FROM experts WHERE id = ?").bind(id).run();
    else if (b.action === "review_ok" || b.action === "review_hide") { await reviewTables(env); await env.DB.prepare("UPDATE xp_reviews SET status = ? WHERE id = ?").bind(b.action === "review_ok" ? "approved" : "hidden", id).run(); }
    else if (b.action === "req_sent") { await reviewTables(env); await env.DB.prepare("UPDATE xp_reqs SET sent_at = ?, sent_how = 'gmail' WHERE token = ?").bind(now, id).run(); }
    else if (b.action === "setplans") {
      for (const kind of ["consultant", "local"]) for (const t of ["f", "r"]) {
        const v = String((b.plans || {})[PLAN_KEYS[kind][t]] || "").trim();
        if (okUrl(v)) await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(PLAN_KEYS[kind][t], v).run();
      }
    } else if (!["list", "review_ok", "review_hide", "req_sent"].includes(b.action)) return json({ error: "Unknown action." }, 400);
    const { results } = await env.DB.prepare("SELECT * FROM experts ORDER BY created_at DESC LIMIT 1000").all();
    const plans = {};
    for (const kind of ["consultant", "local"]) for (const t of ["f", "r"]) {
      const k = PLAN_KEYS[kind][t];
      const row = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first();
      plans[k] = row ? row.v : "";
    }
    let paypal;
    if (b.action === "list") {
      paypal = { keys: ppReady(env), webhook: !!env.PAYPAL_WEBHOOK_ID, ok: false };
      if (paypal.keys) { try { paypal.ok = !!(await ppToken(env)); } catch (e) {} }
    }
    await reviewTables(env);
    const reviews = (await env.DB.prepare("SELECT v.*, e.name AS ename FROM xp_reviews v LEFT JOIN experts e ON e.id = v.expert_id ORDER BY v.created_at DESC LIMIT 200").all()).results;
    const toSend = (await env.DB.prepare("SELECT q.token, q.email, q.first, q.last, q.due_at, q.sent_how, e.name AS ename FROM xp_reqs q LEFT JOIN experts e ON e.id = q.expert_id WHERE q.sent_at IS NULL AND q.due_at <= ? AND q.email != '' ORDER BY q.due_at LIMIT 100").bind(now).all()).results
      .map((q) => ({ ...q, link: reviewLink(q.token), subject: REVIEW_SUBJECT(q.ename), body: reviewBody(q.ename, q.token, q.first) }));
    const waitingReqs = (await env.DB.prepare("SELECT COUNT(*) AS n FROM xp_reqs WHERE sent_at IS NULL AND due_at > ?").bind(now).first()).n;
    return json({ reviews, toSend, waitingReqs, experts: results.map((r) => ({ ...card(r), email: r.email, status: r.status, complete: complete(r), created: r.created_at.slice(0, 10), video: r.video_url || "" })), plans, paypal, prices: PRICES,
      founding: { consultant: await foundingUsed(env, "consultant"), local: await foundingUsed(env, "local") } });
  }

  return json({ error: "Not found." }, 404);
}
