// Paid Excel lists: the full UK visa sponsors list, the Canada LMIA employers list, the US H-1B sponsors list and the
// Australia labour agreements list (US and Australia added 17 Dec 2026), sold as one file each.
// The buyer pays on PayPal (one payment), comes back to /excel-thanks, the Worker asks PayPal itself whether the money
// was taken, and only then gives a download link. The files are never in the public repository: they live in the KV
// namespace "uhirable-paid-files" (binding XL) and are uploaded on /excel-admin with the review password.
//
//   POST /api/excel/buy      -> form or JSON { p: "uk" | "ca" | "us" | "au" }: makes a PayPal order and sends the buyer to PayPal
//   POST /api/excel/confirm  -> { order } (the id PayPal adds to the return address): captures the payment; when PayPal
//                               says COMPLETED, returns the download link. Safe to call again: a paid order answers the same.
//   GET  /api/excel/file?t=  -> the file, for a paid order: DAYS days after payment, MAX_DOWNLOADS times at most
//   PUT  /api/excel/upload?p= -> the owner uploads a file (header x-admin-password); stored in KV
//   POST /api/excel/admin    -> { password, action: "list" | "test" } : files, orders, PayPal state; "test" makes a free
//                               test order so the owner can see the download step without paying
//
// Secrets: PAYPAL_CLIENT_ID, PAYPAL_SECRET (the live PayPal app), TALENT_ADMIN_PASSWORD, TALENT_NOTIFY_EMAIL (+ MAIL).

const PP = "https://api-m.paypal.com";
const SITE = "https://uhirable.com";
const DAYS = 7, MAX_DOWNLOADS = 5, MAX_FILE = 24 * 1024 * 1024, MAX_OPEN_ORDERS_A_DAY = 400;
export const PRODUCTS = {
  uk: { price: "5.00", name: "UK visa sponsors list (Excel)", file: "U-Hirable-UK-Visa-Sponsors.xlsx", page: "/uk-visa-sponsors-excel" },
  ca: { price: "4.00", name: "Canada LMIA employers list (Excel)", file: "U-Hirable-Canada-LMIA-Employers.xlsx", page: "/canada-lmia-employers-excel" },
  us: { price: "5.00", name: "US H-1B visa sponsors list (Excel)", file: "U-Hirable-US-H1B-Sponsors.xlsx", page: "/us-h1b-sponsors-excel" },
  au: { price: "3.00", name: "Australia labour agreements list (Excel)", file: "U-Hirable-Australia-Labour-Agreements.xlsx", page: "/australia-labour-agreements-excel" },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const go = (to) => new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store" } });
const line = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}
async function owner(env, password) {
  if (!env.TALENT_ADMIN_PASSWORD) return false;
  if (await same(String(password || ""), env.TALENT_ADMIN_PASSWORD)) return true;
  await new Promise((ok) => setTimeout(ok, 800));
  return false;
}

const ppReady = (env) => !!(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET);
async function ppToken(env) {
  const r = await fetch(PP + "/v1/oauth2/token", { method: "POST",
    headers: { authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_SECRET), "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials" });
  const d = await r.json().catch(() => ({}));
  return r.ok && d.access_token ? d.access_token : null;
}

async function tables(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS xl_orders (id TEXT PRIMARY KEY, product TEXT NOT NULL, amount TEXT NOT NULL, status TEXT NOT NULL,
    created_at TEXT NOT NULL, paid_at TEXT, token TEXT, downloads INTEGER DEFAULT 0, payer_email TEXT, payer_name TEXT, payer_country TEXT, capture_id TEXT, test INTEGER DEFAULT 0)`).run();
  // The country of the visitor who pressed Pay and download (Cloudflare's guess from the connection), added 16 Dec 2026.
  // payer_country is the one PayPal gives once someone pays.
  if (!visitorCol) { await env.DB.prepare("ALTER TABLE xl_orders ADD COLUMN visitor_country TEXT").run().catch(() => {}); visitorCol = true; }
}
let visitorCol = false;
const fileInfo = async (env, p) => { const r = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind("xl_file_" + p).first(); try { return r ? JSON.parse(r.v) : null; } catch (e) { return null; } };
const newToken = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
const linkOf = (token) => SITE + "/api/excel/file?t=" + token;
const answer = (o) => ({ ok: true, status: "paid", product: o.product, name: PRODUCTS[o.product].name, file: PRODUCTS[o.product].file, order: o.id, download: linkOf(o.token), days: DAYS, max: MAX_DOWNLOADS });

// A short note to the owner about a sale. Never blocks the buyer.
async function tell(env, subject, lines) {
  try { if (env.MAIL && env.TALENT_NOTIFY_EMAIL) await env.MAIL.send({ from: "talent@uhirable.com", to: env.TALENT_NOTIFY_EMAIL, subject, text: lines.join("\n") }); } catch (e) {}
}

// What PayPal says about one order, boiled down: { state: "paid" | "pending" | "open" | "failed", ... }.
function read(order, product) {
  const pu = (order.purchase_units || [])[0] || {};
  const cap = (((pu.payments || {}).captures) || [])[0];
  if (!cap) return { state: order.status === "APPROVED" ? "open" : order.status === "COMPLETED" ? "failed" : "open" };
  const amt = cap.amount || {};
  const right = amt.currency_code === "USD" && Number(amt.value) === Number(PRODUCTS[product].price);
  const payer = order.payer || {};
  const who = { email: line(payer.email_address, 120).toLowerCase(), name: line(((payer.name || {}).given_name || "") + " " + ((payer.name || {}).surname || ""), 80), country: line((payer.address || {}).country_code, 2), capture: line(cap.id, 40) };
  if (cap.status === "COMPLETED" && right) return { state: "paid", ...who };
  if (cap.status === "PENDING" && right) return { state: "pending", ...who };
  return { state: "failed", ...who };
}

async function markPaid(env, o, who, ctx) {
  const token = newToken(), now = new Date().toISOString();
  await env.DB.prepare("UPDATE xl_orders SET status = 'paid', paid_at = ?, token = ?, payer_email = ?, payer_name = ?, payer_country = ?, capture_id = ? WHERE id = ? AND status != 'paid'")
    .bind(now, token, who.email || "", who.name || "", who.country || "", who.capture || "", o.id).run();
  const row = await env.DB.prepare("SELECT * FROM xl_orders WHERE id = ?").bind(o.id).first();
  const note = tell(env, "Excel sale: " + PRODUCTS[o.product].name + " ($" + o.amount + ")", ["A buyer paid for " + PRODUCTS[o.product].name + ".", "Amount: $" + o.amount + " (PayPal takes its fee from this).",
    "Buyer: " + (who.name || "unknown") + (who.email ? " <" + who.email + ">" : "") + (who.country ? " · " + who.country : ""), "PayPal order: " + o.id, "", "All sales: " + SITE + "/excel-admin"]);
  if (ctx && ctx.waitUntil) ctx.waitUntil(note); else await note;
  return row;
}

export async function excelApi(request, env, url, ctx) {
  const path = url.pathname.replace(/\/+$/, "");
  if (!env.DB) return json({ error: "Not set up yet." }, 503);

  // ---- the file itself ----
  if (path === "/api/excel/file" && request.method === "GET") {
    const t = String(url.searchParams.get("t") || "");
    const fail = (msg, status) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>U Hirable</title><body style="font-family:system-ui,Arial;max-width:520px;margin:60px auto;padding:0 20px;line-height:1.6;color:#0d1240"><h1 style="font-size:1.3rem">U Hirable</h1><p>${msg}</p><p>Need help? Email hello@uhirable.com with your PayPal receipt.</p></body>`,
      { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    if (!/^[0-9a-f]{64}$/.test(t)) return fail("This download link is not valid.", 404);
    await tables(env);
    const o = await env.DB.prepare("SELECT * FROM xl_orders WHERE token = ?").bind(t).first();
    if (!o || o.status !== "paid" || !PRODUCTS[o.product]) return fail("This download link is not valid.", 404);
    if (Date.now() - Date.parse(o.paid_at) > DAYS * 864e5) return fail("This download link has expired. It worked for " + DAYS + " days after payment.", 410);
    if ((o.downloads || 0) >= MAX_DOWNLOADS) return fail("This download link has been used " + MAX_DOWNLOADS + " times, which is the limit.", 410);
    if (!env.XL) return fail("The file is not available right now. Please try again in a few minutes.", 503);
    const body = await env.XL.get("file:" + o.product, { type: "stream" });
    if (!body) return fail("The file is not available right now. Please try again in a few minutes.", 503);
    await env.DB.prepare("UPDATE xl_orders SET downloads = downloads + 1 WHERE id = ?").bind(o.id).run();
    const info = await fileInfo(env, o.product);
    const headers = { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": 'attachment; filename="' + PRODUCTS[o.product].file + '"', "cache-control": "no-store", "x-robots-tag": "noindex" };
    if (info && info.size) headers["content-length"] = String(info.size);
    return new Response(body, { headers });
  }

  // ---- the owner uploads a file ----
  if (path === "/api/excel/upload" && request.method === "PUT") {
    if (!(await owner(env, request.headers.get("x-admin-password")))) return json({ error: "Wrong password." }, 401);
    const p = String(url.searchParams.get("p") || "");
    if (!PRODUCTS[p]) return json({ error: "Unknown file." }, 400);
    if (!env.XL) return json({ error: "The file store is not connected to the site yet." }, 503);
    if (Number(request.headers.get("content-length") || 0) > MAX_FILE) return json({ error: "The file is too large (24 MB at most)." }, 413);
    const buf = await request.arrayBuffer(), head = new Uint8Array(buf.slice(0, 4));
    if (buf.byteLength < 10000 || buf.byteLength > MAX_FILE) return json({ error: "This does not look like the Excel file (wrong size)." }, 400);
    if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) return json({ error: "This is not an Excel .xlsx file." }, 400);
    await env.XL.put("file:" + p, buf);
    const info = { size: buf.byteLength, at: new Date().toISOString(), name: line(url.searchParams.get("name"), 80) || PRODUCTS[p].file };
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind("xl_file_" + p, JSON.stringify(info)).run();
    return json({ ok: true, ...info });
  }

  if (request.method !== "POST") return json({ error: "Not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== url.host) return json({ error: "Not allowed." }, 403);
  await tables(env);

  // ---- the buyer presses "Pay and download" ----
  if (path === "/api/excel/buy") {
    let p = "";
    const type = request.headers.get("content-type") || "";
    if (/json/i.test(type)) p = String(((await request.json().catch(() => ({}))) || {}).p || "");
    else { const fd = await request.formData().catch(() => null); p = fd ? String(fd.get("p") || "") : ""; }
    const P = PRODUCTS[p];
    if (!P) return go(SITE + "/");
    const sorry = (why) => go(SITE + P.page + "?pay=" + why + "#buy");
    if (!ppReady(env) || !env.XL || !(await fileInfo(env, p))) return sorry("soon");
    const since = new Date(Date.now() - 864e5).toISOString();
    const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM xl_orders WHERE created_at > ? AND status = 'created'").bind(since).first();
    if (open && open.n >= MAX_OPEN_ORDERS_A_DAY) return sorry("busy");
    try {
      const token = await ppToken(env);
      if (!token) return sorry("paypal");
      const res = await fetch(PP + "/v2/checkout/orders", { method: "POST",
        headers: { authorization: "Bearer " + token, "content-type": "application/json", "paypal-request-id": "uh-xl-" + crypto.randomUUID() },
        body: JSON.stringify({ intent: "CAPTURE",
          purchase_units: [{ reference_id: p, custom_id: "xl-" + p, description: P.name, amount: { currency_code: "USD", value: P.price } }],
          application_context: { brand_name: "U Hirable", user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING", landing_page: "NO_PREFERENCE",
            return_url: SITE + "/excel-thanks?p=" + p, cancel_url: SITE + P.page + "?pay=cancelled#buy" } }) });
      const d = await res.json().catch(() => ({}));
      const to = ((d.links || []).find((l) => l.rel === "approve" || l.rel === "payer-action") || {}).href;
      if (!res.ok || !d.id || !to) {
        await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('xl_last_error', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(new Date().toISOString() + " create " + res.status + " " + JSON.stringify(d).slice(0, 600)).run().catch(() => {});
        return sorry("paypal");
      }
      const vc = String((request.cf && request.cf.country) || "").toUpperCase().slice(0, 2);
      await env.DB.prepare("INSERT INTO xl_orders (id, product, amount, status, created_at, visitor_country) VALUES (?, ?, ?, 'created', ?, ?)").bind(String(d.id).slice(0, 40), p, P.price, new Date().toISOString(), vc).run();
      return go(to);
    } catch (e) { return sorry("paypal"); }
  }

  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object") return json({ error: "Bad request." }, 400);

  // ---- back from PayPal: is it paid? ----
  if (path === "/api/excel/confirm") {
    const id = String(b.order || "");
    if (!/^[A-Z0-9-]{8,40}$/i.test(id)) return json({ error: "This payment link is not valid." }, 400);
    let o = await env.DB.prepare("SELECT * FROM xl_orders WHERE id = ?").bind(id).first();
    if (!o || !PRODUCTS[o.product]) return json({ error: "We could not find this payment. If you paid, email hello@uhirable.com with your PayPal receipt." }, 404);
    if (o.status === "paid") return json(answer(o));
    if (o.test) return json({ error: "This test link is not valid." }, 400);
    if (!ppReady(env)) return json({ error: "Payments are not available right now." }, 503);
    const token = await ppToken(env);
    if (!token) return json({ error: "PayPal did not answer. Please refresh this page in a minute. You will not be charged twice." }, 503);
    const auth = { authorization: "Bearer " + token, "content-type": "application/json" };
    // Take the payment. If it was taken already (the page was refreshed), just read the order.
    let res = await fetch(PP + "/v2/checkout/orders/" + id + "/capture", { method: "POST", headers: { ...auth, "paypal-request-id": "uh-cap-" + id }, body: "{}" });
    let d = await res.json().catch(() => ({}));
    if (!res.ok) {
      const again = await fetch(PP + "/v2/checkout/orders/" + id, { headers: auth });
      const g = await again.json().catch(() => ({}));
      if (again.ok) d = g;
      else {
        await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('xl_last_error', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(new Date().toISOString() + " capture " + res.status + " " + JSON.stringify(d).slice(0, 600)).run().catch(() => {});
        return json({ ok: false, status: "failed", error: "PayPal could not confirm this payment. If money left your account, email hello@uhirable.com with your PayPal receipt and we will send the file." }, 402);
      }
    }
    const what = read(d, o.product);
    if (what.state === "paid") { o = await markPaid(env, o, what, ctx); return json(answer(o)); }
    if (what.state === "pending") {
      await env.DB.prepare("UPDATE xl_orders SET status = 'pending', payer_email = ?, payer_name = ?, payer_country = ?, capture_id = ? WHERE id = ? AND status != 'paid'").bind(what.email || "", what.name || "", what.country || "", what.capture || "", id).run();
      return json({ ok: false, status: "pending", order: id });
    }
    if (what.state === "open") return json({ ok: false, status: "open", order: id, error: "The payment was not completed on PayPal. You have not been charged. You can go back and try again." }, 402);
    return json({ ok: false, status: "failed", order: id, error: "PayPal did not complete this payment. If money left your account, email hello@uhirable.com with your PayPal receipt." }, 402);
  }

  // ---- the owner's page ----
  if (path === "/api/excel/admin") {
    if (!(await owner(env, b.password))) return json({ error: "Wrong password." }, 401);
    let test = null;
    if (b.action === "test") {
      const p = String(b.p || "");
      if (!PRODUCTS[p]) return json({ error: "Unknown file." }, 400);
      const id = "TEST-" + crypto.randomUUID().slice(0, 13).toUpperCase(), now = new Date().toISOString(), token = newToken();
      await env.DB.prepare("INSERT INTO xl_orders (id, product, amount, status, created_at, paid_at, token, test) VALUES (?, ?, '0.00', 'paid', ?, ?, ?, 1)").bind(id, p, now, now, token).run();
      test = { order: id, thanks: SITE + "/excel-thanks?p=" + p + "&token=" + id };
    } else if (b.action !== "list") return json({ error: "Unknown action." }, 400);
    const files = {};
    for (const p of Object.keys(PRODUCTS)) files[p] = { ...PRODUCTS[p], uploaded: await fileInfo(env, p) };
    let paypal = { keys: ppReady(env), ok: false };
    if (paypal.keys) { try { paypal.ok = !!(await ppToken(env)); } catch (e) {} }
    const { results } = await env.DB.prepare("SELECT id, product, amount, status, created_at, paid_at, downloads, payer_email, payer_name, payer_country, visitor_country, test FROM xl_orders ORDER BY created_at DESC LIMIT 300").all();
    const err = await env.DB.prepare("SELECT v FROM meta WHERE k = 'xl_last_error'").first();
    return json({ files, paypal, store: !!env.XL, orders: results, test, lastError: err ? err.v : "", days: DAYS, max: MAX_DOWNLOADS });
  }

  return json({ error: "Not found." }, 404);
}
