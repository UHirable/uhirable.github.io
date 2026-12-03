// Tells search engines about an employer job post the moment Amel approves (or removes) it.
//  - Bing and the other IndexNow engines: always (the key file /434f71970dc81e7739833b344ceb4e15.txt is on the site).
//  - Google: through the Indexing API, which Google allows only for pages with JobPosting data (our job posts) and
//    livestreams. It needs the secret GOOGLE_SA_JSON: the JSON key of the service account
//    uhirable-indexer@u-hirable-indexing.iam.gserviceaccount.com, which is an Owner of uhirable.com in Search Console.
//    Without the secret, Google is simply skipped.
// Every call is best effort: a failure here never blocks the approval itself.

const HOST = "uhirable.com";
const INDEXNOW_KEY = "434f71970dc81e7739833b344ceb4e15";

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (s) => b64url(new TextEncoder().encode(s));

async function indexNow(urls) {
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`, urlList: urls }),
  });
  return r.status;
}

// A short-lived Google access token from the service account key (JWT signed with RS256).
async function googleToken(sa) {
  const pem = String(sa.private_key || "").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const head = b64urlText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64urlText(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/indexing", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim));
  const jwt = head + "." + claim + "." + b64url(sig);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt,
  });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error("Google token: " + (d.error_description || d.error || r.status));
  return d.access_token;
}

async function googlePublish(token, url, type) {
  const r = await fetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: JSON.stringify({ url, type }),
  });
  return r.status;
}

const jobUrl = (id) => `https://${HOST}/job-post-${id}.html`;

// Several jobs at once, kept under the Worker's limit on outgoing requests:
// one IndexNow call for all of them, one Google token, then one Google call per job.
// type: "URL_UPDATED" when a job is approved, "URL_DELETED" when it is rejected or removed.
export async function announceJobs(env, ids, type) {
  const urls = ids.map(jobUrl);
  const out = { indexnow: null, google: {} };
  try { out.indexnow = await indexNow(urls.concat(`https://${HOST}/sitemap-jobs.xml`)); } catch (e) { out.indexnow = String(e); }
  if (!env.GOOGLE_SA_JSON) { out.googleNote = "skipped (no GOOGLE_SA_JSON)"; return out; }
  let token;
  try { token = await googleToken(JSON.parse(env.GOOGLE_SA_JSON)); } catch (e) { out.googleNote = String(e); return out; }
  for (const u of urls.slice(0, 40)) { try { out.google[u] = await googlePublish(token, u, type); } catch (e) { out.google[u] = String(e); } }
  return out;
}

export async function announceJob(env, id, type) { return announceJobs(env, [id], type); }

// ---- The site's other job pages (job-<slug>.html, built from tools/confidential_jobs.py and similar) ----
// The IndexNow GitHub workflow calls POST /api/index-job-pages with the job pages a push added or changed.
// To stay inside Google's rules for the Indexing API, a URL is only sent when:
//  - it is one of our own job pages (https://uhirable.com/job-<slug>.html), and
//  - the live page really carries JobPosting data (checked here, not trusted from the caller), and
//  - it was not already sent in the last 24 hours.
// A page that no longer exists (404/410) is reported to Google as removed.
const JOB_PAGE = /^https:\/\/uhirable\.com\/job-(?!post-)[a-z0-9-]{3,140}\.html$/;
export async function indexJobPagesApi(request, env) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  if (request.method !== "POST") return json({ error: "POST only" }, 405);
  const b = await request.json().catch(() => ({}));
  const urls = [...new Set((Array.isArray(b.urls) ? b.urls : []).map(String).filter((u) => JOB_PAGE.test(u)))].slice(0, 15);
  if (!urls.length) return json({ sent: {} });
  if (!env.GOOGLE_SA_JSON) return json({ error: "no GOOGLE_SA_JSON" }, 503);
  const day = 864e5, now = Date.now(), out = {};
  const todo = [];
  for (const u of urls) {
    const row = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind("gidx:" + u).first().catch(() => null);
    if (row && now - Number(row.v) < day) { out[u] = "skipped (sent in the last 24h)"; continue; }
    let type = null;
    try {
      // The site's own files: read them from the Worker's static assets (no outgoing request, no loop through the zone).
      const r = env.ASSETS ? await env.ASSETS.fetch(new Request(u)) : await fetch(u, { headers: { "user-agent": "uhirable-indexer" } });
      if (r.status === 404 || r.status === 410) type = "URL_DELETED";
      else if (r.ok && /"@type"\s*:\s*"JobPosting"/.test(await r.text())) type = "URL_UPDATED";
    } catch (e) {}
    if (!type) { out[u] = "skipped (no JobPosting on the live page)"; continue; }
    todo.push([u, type]);
  }
  if (!todo.length) return json({ sent: out });
  let token;
  try { token = await googleToken(JSON.parse(env.GOOGLE_SA_JSON)); } catch (e) { return json({ error: String(e), sent: out }, 502); }
  for (const [u, type] of todo) {
    try { out[u] = type + " " + (await googlePublish(token, u, type)); } catch (e) { out[u] = String(e); }
    if (/ 200$/.test(out[u])) await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind("gidx:" + u, String(now)).run().catch(() => {});
  }
  return json({ sent: out });
}
