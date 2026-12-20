// /api/ai-train-jobs: live AI training jobs from OpenTrain AI's free public jobs API
// (https://app.opentrain.ai/api/public/v1/jobs; no key; reposting open jobs is allowed by OpenTrain). Added 20 Dec 2026 at
// Amel's go, for the box on /get-paid-to-train-ai (aitrain.js). Only jobs open to the visitor's country are asked for
// (Cloudflare's country), English or no language needed, best paid first. Every link carries ch=public_api&sub=uhirable so
// OpenTrain can see the people come from U Hirable. The answer is cached for an hour per country.

const API = "https://app.opentrain.ai/api/public/v1/jobs";
const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=900" };
const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

function payText(p) {
  if (!p) return "";
  const n = (x) => "$" + (Math.round(Number(x) * 100) / 100).toString();
  if (p.paymentType === "PAY_PER_HOUR" && (p.hourlyMin || p.hourlyMax)) {
    if (p.hourlyIsUpTo || !p.hourlyMin) return "Up to " + n(p.hourlyMax) + "/hr";
    return p.hourlyMax && p.hourlyMax !== p.hourlyMin ? n(p.hourlyMin) + "–" + n(p.hourlyMax) + "/hr" : n(p.hourlyMin) + "/hr";
  }
  if (p.paymentType === "PAY_PER_LABEL" && p.perLabelRate) return n(p.perLabelRate) + " per task";
  if (p.paymentType === "FIXED_PRICE" && p.fixedPrice) return n(p.fixedPrice) + " fixed";
  return "";
}
const payValue = (p) => !p ? 0 : p.paymentType === "PAY_PER_HOUR" ? Number(p.hourlyMax || p.hourlyMin || 0) : 0;

export async function aiTrainApi(request, env, url, ctx) {
  const cc = String((request.cf && request.cf.country) || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
  const debug = url.searchParams.has("debug");
  const cache = caches.default;
  const key = new Request("https://uhirable.com/api/ai-train-jobs?v=2&cc=" + (cc || "XX"));
  const hit = await cache.match(key);
  if (hit && !debug) return hit;
  const seen = new Set(), jobs = [], dbg = [];
  try {
    let cursor = null;
    for (let page = 0; page < 3; page++) {
      const q = new URLSearchParams({ view: "compact", order: "newest", limit: "25", sub: "uhirable" });
      if (cc) q.set("country", cc);
      if (cursor) q.set("cursor", cursor);
      const r = await fetch(API + "?" + q, { headers: { accept: "application/json", "user-agent": "UHirable/1.0 (+https://uhirable.com; hello@uhirable.com)" } });
      dbg.push(r.status);
      if (!r.ok) break;
      const d = await r.json();
      for (const j of (d && d.jobs) || []) {
        if (!j || !j.url || seen.has(j.id) || (j.status && j.status !== "OPEN")) continue;
        if (!/^https:\/\/(www\.)?opentrain\.ai\//.test(j.url)) continue;
        const langs = Array.isArray(j.languages) ? j.languages : [];
        if (langs.length && !langs.includes("en") && !langs.includes("ar")) continue;
        const pay = payText(j.pay);
        if (!pay) continue;
        seen.add(j.id);
        const u = new URL(j.url); u.searchParams.set("ch", "public_api"); u.searchParams.set("sub", "uhirable");
        jobs.push({ c: clean(j.category, 40), t: clean(j.title, 110), p: pay, v: payValue(j.pay), ar: langs.includes("ar"),
          pt: Array.isArray(j.employmentTypes) && j.employmentTypes.includes("PART_TIME"), u: u.toString(), d: Date.parse(j.datePosted) || 0 });
      }
      cursor = d && d.nextCursor;
      if (!cursor) break;
    }
  } catch (e) { dbg.push("err " + e.message); }
  // Arabic jobs first for visitors from Arab countries, then the best paid, then the newest.
  const arab = /^(EG|SA|AE|QA|KW|BH|OM|JO|MA|DZ|TN|LB|IQ|SY|YE|SD|LY|PS)$/.test(cc);
  jobs.sort((a, b) => (arab ? b.ar - a.ar : 0) || (b.v - a.v) || (b.d - a.d));
  // A mix of fields: one job per category first (the best-paid jobs are often all from one project), then the rest.
  const picked = [], cats = new Set();
  for (const j of jobs) if (!cats.has(j.c)) { cats.add(j.c); picked.push(j); }
  for (const j of jobs) if (!picked.includes(j)) picked.push(j);
  const out = picked.slice(0, 24).map(({ v, d, c, ...j }) => j);
  const res = new Response(JSON.stringify(debug ? { cc, dbg, n: jobs.length } : { updated: new Date().toISOString(), source: "OpenTrain AI", jobs: out }), { headers: HEADERS });
  if (out.length && !debug) ctx.waitUntil(cache.put(key, new Response(res.clone().body, { headers: { ...HEADERS, "cache-control": "public, max-age=3600" } })));
  return res;
}
