// U Hirable: handles the addresses that match no file, plus the Open to Work page.
// Every other real file (pages, CSS, JS, images, data) is served by Cloudflare directly and never reaches this script.
// Page addresses are clean: /jobs is served from /jobs (html_handling in wrangler.jsonc), and old .html
// addresses get a permanent 301 to the clean one from _redirects (written by tools/clean_links.py).
//
// What it does:
//   /                        -> the home page (/)
//   /jobs/remote-jobs.html   -> permanent redirect to /remote-jobs (old links from uhirable.github.io/jobs/...)
//   /jobs/                   -> permanent redirect to the home page (it was the old site's home)
//   /jobs/job-<old>.html     -> permanent redirect to /jobs (a removed page reached through its old /jobs/ address)
//   /some-page.html          -> permanent redirect to /some-page when _redirects has no line for it
//   /api/talent...           -> the Open to Work profiles (worker/talent.js)
//   /open-to-work       -> the page, with the approved profile cards written into it
//   /api/jobpost...          -> free job posts sent by employers (worker/jobpost.js)
//   /job-post-<id>           -> an approved job post's own page (the old .html form redirects); /sitemap-jobs.xml lists them
//   /api/lilo                -> Lilo's AI answers (worker/lilo.js)
//   /api/subscribe           -> the weekly jobs email sign-up, with a confirm link (worker/subscribe.js)
//   /api/backup              -> the owner's copy of the database, behind the review password (worker/backup.js)
//   /api/site/...            -> visits, sources, clicks and time on the site, for the stats page (worker/sitestats.js)
//   /mcp                     -> the U Hirable connector for AI apps such as ChatGPT and Claude (worker/lilo.js)
//   removed list pages       -> permanent redirect to the nearest page that still exists (see removedPage)
//   anything else            -> the site's 404 page, with a real 404 status

import { talentApi, talentPage } from "./talent.js";
import { applyApi } from "./apply.js";
import { jobPostApi, jobPostPage, jobPostSitemap } from "./jobpost.js";
import { liloApi, mcpApi } from "./lilo.js";
import { siteStatsApi } from "./sitestats.js";
import { expertsApi, expertsCron } from "./experts.js";
import { indexJobPagesApi } from "./indexing.js";
import { backupApi } from "./backup.js";
import { subscribeApi } from "./subscribe.js";
import { excelApi } from "./excel.js";
import { euVisaApi } from "./euvisa.js";
import { aiTrainApi } from "./aitrain.js";

// Same address as the request, with another path and no query string.
function at(url, path) {
  const u = new URL(url);
  u.pathname = path;
  u.search = "";
  return u;
}

// True when the site has a file at this path.
async function exists(env, url, path) {
  const found = await env.ASSETS.fetch(new Request(at(url, path)));
  if (found.body) await found.body.cancel();
  return found.status === 200;
}

// Permanent redirect to another path on the site. The query string is kept.
function moved(url, path) {
  const target = at(url, path);
  target.search = url.search;
  return Response.redirect(target.toString(), 301);
}

// Removed pages: returns the pages to try instead, best first, or null when the path is not one of them.
const UK_HUB = "/uk-visa-sponsors";
const UK_CARE = "/care-homes-with-visa-sponsorship-uk";
const UK_REMOVED = new Set(["care-homes", "nhs-hospitals", "universities", "schools-colleges", "technology", "hotels", "restaurants",
  "pharmacies", "dental-practices", "law-firms", "accountants", "engineering", "construction", "sports-clubs"]);
function removedPage(path) {
  // "Hire Talent" became the free "Post a Job" page.
  if (path === "/employer.html" || path === "/employer") return ["/post-a-job"];
  // The "Top Talent" form page and the job cards that came from the Paraform programme were removed on 16 Dec 2026
  // (the programme closed). Old links go to Open to Work and to the open jobs.
  if (path === "/talent.html" || path === "/talent") return ["/open-to-work"];
  if (/^\/job-(?!post-)[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/jobs"];
  // Care home pages (the main one and one per city) are back since Dec 2026; this only catches a city page
  // that drops off in a monthly refresh, sending it to the guide that answers the same search.
  if (/^\/uk-visa-sponsors-care-homes(-[a-z0-9-]+)?(?:\.html)?$/.test(path)) return [UK_CARE, UK_HUB];
  let m = path.match(/^\/uk-visa-sponsors-([a-z0-9-]+?)(?:\.html)?$/);
  if (m && UK_REMOVED.has(m[1])) return [UK_HUB];
  if (/^\/netherlands-recognised-sponsors-[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/netherlands-recognised-sponsors"];
  if (/^\/ireland-work-permit-companies-[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/ireland-work-permit-companies"];
  if (/^\/denmark-fast-track-companies-[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/denmark-fast-track-certified-companies"];
  // A US city, state or job page that drops off after a monthly refresh of the DOL data.
  if (/^\/us-h1b-sponsors-[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/us-h1b-sponsors"];
  // A Canada page that drops off after a monthly refresh of the LMIA data.
  if (/^\/canada-lmia-employers-[a-z0-9-]+(?:\.html)?$/.test(path)) return ["/canada-lmia-employers"];
  return null;
}

// Share previews for the Events page when it is opened for one country.
const EVENT_SHARE = {
  canada: { img: "og-events-canada.png", title: "Free Job Fairs in Canada | U Hirable", desc: "Free job fairs across Canada, with dates, venues and live jobs in the same city." },
  uk: { img: "og-events-uk.png", title: "Free Careers Fairs in the UK | U Hirable", desc: "Free careers fairs across the UK, with dates, venues and live jobs in the same city." },
};

export default {
  // Once a day (wrangler.jsonc "triggers"): email the expert review links that are due.
  async scheduled(event, env, ctx) { ctx.waitUntil(expertsCron(env)); },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/") {
      return env.ASSETS.fetch(new Request(at(url, "/"), request));
    }

    // The Open to Work page is the one real file that passes through here (see run_worker_first in wrangler.jsonc):
    // the approved profile cards are written into it so search engines can read them.
    if (path === "/open-to-work") return talentPage(request, env);

    // The Events page for one country: /events/uk, /events/canada, /events/saudi-arabia (the old form /events?country=UK still works).
    // It is the same page; the list opens on that country, and Canada and the UK get their own share image and title.
    const evPath = path.match(/^\/events\/([a-z0-9-]+)\/?$/i);
    if (path === "/events" || evPath) {
      const slug = (evPath ? evPath[1] : url.searchParams.get("country") || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const page = await env.ASSETS.fetch(evPath ? new Request(at(url, "/events")) : request);
      const share = EVENT_SHARE[slug];
      if (!share || page.status !== 200) return page;
      try {
        const set = (v) => ({ element(e) { e.setAttribute("content", v); } });
        return new HTMLRewriter()
          .on('meta[property="og:image"]', set("https://uhirable.com/" + share.img))
          .on('meta[property="og:url"]', set("https://uhirable.com/events/" + slug))
          .on('meta[property="og:title"]', set(share.title))
          .on('meta[property="og:description"]', set(share.desc))
          .transform(page);
      } catch (e) { return page; }
    }

    if (path === "/api/apply" || path.startsWith("/api/apply/")) {
      try { return await applyApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }

    // "Weekly jobs in your inbox": sign-up and its confirm link (worker/subscribe.js).
    if (path === "/api/subscribe" || path === "/api/subscribe/confirm") {
      try { return await subscribeApi(request, env, url); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    // The owner's database backup (/backup), behind the review password.
    if (path === "/api/backup") {
      try { return await backupApi(request, env); }
      catch (e) { return new Response(JSON.stringify({ error: "Backup failed. Try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    if (path.startsWith("/api/site/")) {
      return siteStatsApi(request, env, url, ctx);
    }
    if (path === "/api/experts" || path.startsWith("/api/experts/")) {
      try { return await expertsApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    if (path === "/api/jobpost" || path.startsWith("/api/jobpost/")) {
      try { return await jobPostApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    // /api/blob: a drop box for official data files fetched in Amel's browser (where government sites open) and
    // read back through the database. Needs the one-time token kept in meta ('upload_token'); nothing is served back.
    if (path === "/api/blob" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type, x-upload-token", "access-control-max-age": "86400" } });
    }
    if (path === "/api/blob" && request.method === "POST") {
      const cors = { "access-control-allow-origin": "*" };
      try {
        const tok = request.headers.get("x-upload-token") || url.searchParams.get("token") || "";
        const row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'upload_token'").first();
        if (!tok || !row || row.v !== tok) return new Response("no", { status: 403, headers: cors });
        const name = (url.searchParams.get("name") || "").replace(/[^a-z0-9_.-]/gi, "").slice(0, 60);
        const part = parseInt(url.searchParams.get("part") || "0", 10) || 0;
        const body = await request.text();
        if (!name || body.length > 400000) return new Response("bad", { status: 400, headers: cors });
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS blobs (name TEXT NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (name, part))").run();
        await env.DB.prepare("INSERT INTO blobs (name, part, data, at) VALUES (?, ?, ?, ?) ON CONFLICT (name, part) DO UPDATE SET data = excluded.data, at = excluded.at")
          .bind(name, part, body, new Date().toISOString()).run();
        return new Response(JSON.stringify({ ok: true, name, part, bytes: body.length }), { headers: { "content-type": "application/json", ...cors } });
      } catch (e) { return new Response("err", { status: 500, headers: cors }); }
    }
    // Paid Excel lists (worker/excel.js): PayPal payment, then the download.
    if (path === "/api/excel" || path.startsWith("/api/excel/")) {
      try { return await excelApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    // Live AI training jobs (OpenTrain AI's free API), for aitrain.js on /get-paid-to-train-ai.
    if (path === "/api/ai-train-jobs") {
      try { return await aiTrainApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ jobs: [] }), { headers: { "content-type": "application/json" } }); }
    }
    // Live jobs with visa sponsorship in Germany and Europe (Arbeitnow's free API), for euvisa.js.
    if (path === "/api/visa-jobs-eu") {
      try { return await euVisaApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ jobs: [] }), { headers: { "content-type": "application/json" } }); }
    }
    if (path === "/api/lilo") {
      try { return await liloApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "unavailable" }), { status: 503, headers: { "content-type": "application/json" } }); }
    }
    if (path === "/mcp" || path === "/mcp/") {
      try { return await mcpApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Internal error" } }), { status: 500, headers: { "content-type": "application/json" } }); }
    }
    if (path === "/sitemap-jobs.xml") return jobPostSitemap(env);
    if (path === "/api/index-job-pages") { try { return await indexJobPagesApi(request, env); } catch (e) { return new Response(JSON.stringify({ error: "unavailable" }), { status: 503, headers: { "content-type": "application/json" } }); } }
    // An approved job post's page. A job that is not live (never approved, taken down, or older than 30 days) falls through to the 404 page.
    const posted = path.match(/^\/job-post-([a-z0-9-]{3,90})(\.html)?$/);
    if (posted && posted[2]) return moved(url, "/job-post-" + posted[1]); // old address with .html
    if (posted) {
      const page = await jobPostPage(request, env, url, posted[1]).catch(() => null);
      if (page) return page;
    }

    if (path === "/api/talent" || path.startsWith("/api/talent/")) {
      try { return await talentApi(request, env, url, ctx); }
      catch (e) { return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } }); }
    }

    // Old links from when the whole site lived under /jobs/ (uhirable.github.io/jobs/...):
    // the same page now sits one level up.
    if (path.startsWith("/jobs/")) {
      const rest = ("/" + path.slice("/jobs/".length).replace(/^\/+/, "")).replace(/(^|\/)index\.html$/, "/").replace(/\.html$/, "");
      if (rest === "/") return moved(url, "/");
      const short = rest.replace(/\/+$/, "");
      if (await exists(env, url, short)) return moved(url, short);
      // The page itself was removed since (an old Paraform job card, a removed list page): send the old /jobs/ address
      // to the page that replaced it instead of the 404 page (27 Dec 2026).
      const goneOld = removedPage(short);
      if (goneOld) {
        for (const target of goneOld) {
          if (await exists(env, url, target)) return moved(url, target);
        }
      }
    }

    // Pages that were removed in November 2026 (lists grouped by words in company names, which is not
    // an official classification). Old links go to the nearest page that is still there.
    // A page that is back on the site (the UK care-home pages, Dec 2026) is served as it is.
    const gone = removedPage(path);
    if (gone && !(await exists(env, url, path))) {
      for (const target of gone) {
        if (await exists(env, url, target)) return moved(url, target);
      }
    }

    // An old .html address that _redirects has no line for: send it to the clean address when that page exists.
    if (/\.html$/.test(path)) {
      const clean = path.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
      if (clean === "/" || (await exists(env, url, clean))) return moved(url, clean);
    }

    const page = await env.ASSETS.fetch(new Request(at(url, "/404")));
    if (page.status !== 200) return new Response("Not found", { status: 404 });
    return new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: page.headers });
  },
};
