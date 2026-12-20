// /api/visa-jobs-eu: live jobs with visa sponsorship in Germany and Europe from Arbeitnow's free public job board API
// (https://www.arbeitnow.com/api/job-board-api?visa_sponsorship=true; no key; "attribution appreciated", so the box on
// the site credits Arbeitnow and every card links to the job on arbeitnow.com). Added 20 Dec 2026 at Amel's go.
// The answer is cached for an hour at the edge, so Arbeitnow is asked at most once an hour per data centre.

const SRC = "https://www.arbeitnow.com/api/job-board-api?visa_sponsorship=true";
const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=900" };

const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

export async function euVisaApi(request, env, url, ctx) {
  const debug = url.searchParams.has("debug");
  const cache = caches.default;
  const key = new Request("https://uhirable.com/api/visa-jobs-eu?v=1");
  const hit = await cache.match(key);
  if (hit && !debug) return hit;
  let jobs = [];
  const dbg = [];
  try {
    for (let page = 1; page <= 2 && jobs.length < 120; page++) {
      const r = await fetch(SRC + "&page=" + page, { headers: { "accept": "application/json", "user-agent": "UHirable/1.0 (+https://uhirable.com)" } });
      dbg.push(r.status + " " + (r.headers.get("content-type") || ""));
      if (!r.ok) break;
      const d = await r.json();
      const list = Array.isArray(d && d.data) ? d.data : [];
      for (const j of list) {
        if (!j || !j.url || !/^https:\/\/(www\.)?arbeitnow\.com\//.test(j.url)) continue;
        jobs.push({
          t: clean(j.title, 120), c: clean(j.company_name, 80), l: clean(j.location, 60), r: !!j.remote,
          u: j.url, d: Number(j.created_at) || 0, k: (Array.isArray(j.tags) ? j.tags : []).slice(0, 4).map((x) => clean(x, 30)),
          y: (Array.isArray(j.job_types) ? j.job_types : []).slice(0, 2).map((x) => clean(x, 20))
        });
      }
      if (!d.links || !d.links.next) break;
    }
  } catch (e) { dbg.push("err " + e.message); }
  jobs.sort((a, b) => b.d - a.d);
  const res = new Response(JSON.stringify(debug ? { dbg, n: jobs.length } : { updated: new Date().toISOString(), source: "Arbeitnow", jobs }), { headers: HEADERS });
  if (jobs.length && !debug) {
    const store = new Response(res.clone().body, { headers: { ...HEADERS, "cache-control": "public, max-age=3600" } });
    ctx.waitUntil(cache.put(key, store));
  }
  return res;
}
