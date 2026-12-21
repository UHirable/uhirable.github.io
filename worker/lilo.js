import { askClaude, hasClaude } from "./claude.js";
// Lilo, the site's assistant, and the U Hirable connector for AI apps.
//
//   POST /api/lilo   -> Lilo's answer to a visitor, written by Workers AI (free daily allowance).
//                       When the allowance is used up or the model fails, it answers 503 and the
//                       page falls back to Lilo's built-in answers, so the chat never goes dark.
//   POST /mcp        -> the connector (Model Context Protocol) that ChatGPT, Claude and other AI apps
//                       can add: read-only tools to search the site, list job fairs, offers and
//                       jobs posted by employers. No personal data is exposed.
//
// Both read the same public files the pages use (search-index.js, careers.js, partners.js),
// so a change on the site shows up here without touching this file.

import { jobPostApi } from "./jobpost.js";

const SITE = "https://uhirable.com/";
const WHATSAPP = "https://whatsapp.com/channel/0029VbEDfrB7oQhYTHsf582Q";

// The text model (on the free Workers plan) and how long it may take (ms). The visitor should not wait more than about 5 seconds:
// after that the page uses Lilo's built-in answers. Thinking mode is off (enable_thinking: false); with it on, the model
// spends its words thinking and the answer comes back empty.
const MODELS = [["@cf/google/gemma-4-26b-a4b-it", 5000]];

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });

// ---------- the site's public data ----------

let cache = null, cachedAt = 0;

async function asset(env, url, path) {
  const u = new URL(url); u.pathname = path; u.search = "";
  const r = await env.ASSETS.fetch(new Request(u));
  return r.status === 200 ? r.text() : "";
}

// Reads the offers out of careers.js / partners.js (plain "key: "value"" blocks).
function offers(text, skip) {
  const out = [];
  const parts = text.split(/\n\s*\{\s*\n?\s*name:\s*"/).slice(1);
  for (const p of parts) {
    const name = p.slice(0, p.indexOf('"'));
    const get = (k) => { const m = p.match(new RegExp("\\b" + k + ':\\s*"((?:[^"\\\\]|\\\\.)*)"')); return m ? m[1].replace(/\\"/g, '"') : ""; };
    const o = { name, what: get("tag"), about: get("tagline"), offer: get("deal"), details: get("perk"), link: /^mailto:/i.test(get("link")) ? SITE + "partners" : get("link") };
    if (o.link && !(skip || []).includes(name)) out.push(o);
  }
  return out;
}

async function data(env, url) {
  if (cache && Date.now() - cachedAt < 10 * 60 * 1000) return cache;
  const [idx, careers, partners] = await Promise.all([
    asset(env, url, "/search-index.js"), asset(env, url, "/careers.js"), asset(env, url, "/partners.js"),
  ]);
  let index = [];
  try { index = JSON.parse(idx.slice(idx.indexOf("["), idx.lastIndexOf("]") + 1)); } catch (e) {}
  cache = {
    index,
    seekers: offers(careers),
    // Manatal is left out of the company offers.
    companies: offers(partners, ["Manatal"]),
  };
  cachedAt = Date.now();
  return cache;
}

const full = (u) => (/^https?:/i.test(u) ? u : SITE + String(u).replace(/^\//, ""));

const STOP = new Set("the and for with that this from your you are our will have has not but can all any more than into what where which how who job jobs work find want need looking please about there here".split(" "));
function words(q) {
  return String(q || "").toLowerCase().split(/[^a-z0-9+#.؀-ۿ]+/).filter((w) => w.length > 2 && !STOP.has(w)).slice(0, 12);
}

// The entries that mention most of the words, best first.
function search(index, q, kinds, n) {
  const ws = words(q);
  if (!ws.length) return [];
  const scored = [];
  for (const e of index) {
    if (kinds && !kinds.includes(e.k)) continue;
    const title = (e.t || "").toLowerCase(), all = title + " " + (e.d || "").toLowerCase();
    let s = 0;
    for (const w of ws) { if (title.includes(w)) s += 3; else if (all.includes(w)) s += 1; }
    if (s) scored.push([s, e]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  return scored.slice(0, n || 8).map(([, e]) => ({ title: e.t, about: e.d || "", type: e.k, url: full(e.u) }));
}

async function employerJobs(env, url, ctx) {
  try {
    const u = new URL(url); u.pathname = "/api/jobpost"; u.search = "";
    const r = await jobPostApi(new Request(u), env, u, ctx);
    const j = await r.json();
    return (j.jobs || []).map((x) => ({
      title: x.title, company: x.company, country: x.country, city: x.city || "", workplace: x.workplace, type: x.type,
      salary: x.salary || "", url: SITE + "job-post-" + x.id,
    }));
  } catch (e) { return []; }
}

// A link to the live job search for the country (and field) named in a message, e.g. "accounting jobs in Egypt".
const JOB_COUNTRIES = { "united states": "United States", usa: "United States", america: "United States", egypt: "Egypt", bahrain: "Bahrain", kuwait: "Kuwait", qatar: "Qatar",
  "saudi arabia": "Saudi Arabia", saudi: "Saudi Arabia", ksa: "Saudi Arabia", riyadh: "Saudi Arabia", jeddah: "Saudi Arabia", "united arab emirates": "United Arab Emirates", uae: "United Arab Emirates", dubai: "United Arab Emirates", "abu dhabi": "United Arab Emirates",
  "united kingdom": "United Kingdom", uk: "United Kingdom", england: "United Kingdom", britain: "United Kingdom", london: "United Kingdom", canada: "Canada", germany: "Germany", india: "India", pakistan: "Pakistan",
  "south africa": "South Africa", spain: "Spain", philippines: "Philippines", indonesia: "Indonesia", kenya: "Kenya", oman: "Oman", "sri lanka": "Sri Lanka", uganda: "Uganda", china: "China", nigeria: "Nigeria", australia: "Australia",
  france: "France", netherlands: "Netherlands", ireland: "Ireland", singapore: "Singapore", malaysia: "Malaysia", "hong kong": "Hong Kong", italy: "Italy", brazil: "Brazil", belgium: "Belgium", argentina: "Argentina", portugal: "Portugal", mexico: "Mexico", greece: "Greece",
  "مصر": "Egypt", "القاهره": "Egypt", "الامارات": "United Arab Emirates", "دبي": "United Arab Emirates", "ابوظبي": "United Arab Emirates", "السعوديه": "Saudi Arabia", "الرياض": "Saudi Arabia", "جده": "Saudi Arabia",
  "قطر": "Qatar", "الكويت": "Kuwait", "البحرين": "Bahrain", "عمان": "Oman", "انجلترا": "United Kingdom", "بريطانيا": "United Kingdom", "لندن": "United Kingdom", "كندا": "Canada", "المانيا": "Germany", "امريكا": "United States",
  "الهند": "India", "باكستان": "Pakistan", "نيجيريا": "Nigeria", "كينيا": "Kenya", "استراليا": "Australia", "فرنسا": "France", "هولندا": "Netherlands", "ايرلندا": "Ireland", "اسبانيا": "Spain" };
const JOB_FIELDS = { "حسابات": "accounting", "محاسب": "accountant", "مدير تسويق": "marketing manager", "تسويق": "marketing", "مدير مبيعات": "sales manager", "مبيعات": "sales", "مدير": "manager", "خدمه عملاء": "customer service", "مهندس": "engineer", "هندسه": "engineering", "تمريض": "nurse", "ممرض": "nurse",
  "موارد بشريه": "hr", "مبرمج": "developer", "برمجه": "developer", "مدرس": "teacher", "تدريس": "teacher", "سواق": "driver", "سائق": "driver", "دكتور": "doctor", "طبيب": "doctor", "صيدل": "pharmacist",
  "تصميم": "designer", "مصمم": "designer", "بيانات": "data", "داتا": "data", "اداره": "manager", "سكرتار": "secretary", "استقبال": "receptionist", "شيف": "chef", "امن": "security", "كول سنتر": "call center", "ترجمه": "translator" };
const JOB_SKIP = new Set("job jobs work working role roles vacancy vacancies hiring career careers want need looking find search show give get please for the and any some with from into near about there here open new latest best me my i in at a an to of is are how much what salary salaries pay paid average does do exactly".split(" "));
const arNorm = (x) => x.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[\u064B-\u0652\u0640]/g, "");
export function jobSearchLink(text) {
  const t = arNorm(String(text || "").toLowerCase());
  const key = Object.keys(JOB_COUNTRIES).sort((a, b) => b.length - a.length)
    .find((k) => (/[a-z]/.test(k) ? new RegExp("(^|[^a-z])" + k + "($|[^a-z])").test(t) : t.includes(k)));
  if (!key) return null;
  const country = JOB_COUNTRIES[key];
  let field = (Object.keys(JOB_FIELDS).sort((a, b) => b.length - a.length).find((k) => t.includes(k)) || "");
  field = field ? JOB_FIELDS[field] : "";
  if (!field) {
    const used = new Set(Object.keys(JOB_COUNTRIES).filter((k) => JOB_COUNTRIES[k] === country).join(" ").split(" "));
    field = (t.match(/[a-z][a-z+#.]{1,}/g) || []).filter((w) => !JOB_SKIP.has(w) && !used.has(w)).slice(0, 3).join(" ");
  }
  return { country, field, url: SITE + "jobs?country=" + encodeURIComponent(country) + (field ? "&q=" + encodeURIComponent(field) : "") };
}

// ---------- Lilo ----------

const PAGES = [
  ["Search Jobs (live jobs by country)", "/jobs"],
  ["Remote Jobs", "/remote-jobs"],
  ["Weekly jobs by email: the newest jobs in your country every Monday (sign-up form on Search Jobs, the visa-sponsorship pages and above the footer)", "/jobs#subscribe"],
  ["Jobs posted directly by employers", "/direct-from-employers"],
  ["Jobs on company careers pages: open roles at well-known companies (for example Stripe, Spotify, Monzo, Datadog), refreshed every day; you apply on the company's own site", "/company-jobs"],
  ["Visa sponsorship jobs (also live jobs in Germany and Europe where the employer offers visa sponsorship, updated every hour, plus Make it in Germany, Relocate.me for tech and Tarve for the UK)", "/visa-sponsorship-jobs"],
  ["UK visa sponsor companies", "/uk-visa-sponsors"],
  ["The full UK visa sponsors list as one Excel file to download: all 127,355 licensed companies with town, rating, visa routes and a careers-page link. Paid, $5, by PayPal", "/uk-visa-sponsors-excel"],
  ["The full Canada LMIA employers list as one Excel file to download: all 26,428 employers with city, province, positions and occupations. Paid, $4, by PayPal", "/canada-lmia-employers-excel"],
  ["The full US H-1B visa sponsors list as one Excel file to download: all 57,820 employers with state, H-1B filings, job types and median pay. Paid, $5, by PayPal", "/us-h1b-sponsors-excel"],
  ["The full Australia labour agreements list as one Excel file to download: all 6,382 agreements (Aged Care, Dairy, Horticulture, Minister of Religion, DAMA regions and more) with start and end dates. Paid, $3, by PayPal", "/australia-labour-agreements-excel"],
  ["H-1B tech salaries: real base pay for software engineers, developers and data scientists at US companies (Google, Amazon, Microsoft, Meta and 200 more), by job, wage level and state, from US Department of Labor filings", "/us-h1b-salaries"],
  ["US H-1B visa sponsors: search US employers that file for H-1B workers", "/us-h1b-sponsors"],
  ["VanHack: tech jobs abroad and Move to Canada (keep your remote job, relocate to Canada)", "/vanhack"],
  ["Software engineers in India: hackajob India (companies apply to you, salary shown first), VanHack jobs abroad with visa and relocation, hackajob UK and US", "/software-engineers"],
  ["New UK visa sponsors this month (companies newly licensed)", "/uk-visa-sponsors-new"],
  ["Canada LMIA employers", "/canada-lmia-employers"],
  ["Fresher jobs in India (The free NCS portal, the PM Internship Scheme, and live jobs)", "/fresher-jobs-india"],
  ["Apprenticeships in India (NAPS and NATS, how the stipend is paid, and live openings)", "/apprenticeships-india"],
  ["Jobs after NYSC in Nigeria (The certificate employers must ask for, exemptions, and live jobs)", "/jobs-after-nysc-nigeria"],
  ["Nigeria Jubilee Fellows Programme (12 month paid placements for recent graduates, and live jobs)", "/nigeria-jubilee-fellows-programme"],
  ["Jobs for international students in Germany (140 full days or 280 half days a year, and live student jobs)", "/jobs-for-international-students-germany"],
  ["Jobs after graduation in Germany (Up to 18 months to look for work, when to apply, and live jobs)", "/jobs-after-graduation-germany"],
  ["Jobs for international students in Spain (Up to 30 hours a week, who is authorised automatically, and live jobs)", "/jobs-for-international-students-spain"],
  ["Jobs after graduation in Spain (24 months to look for work, who can apply, and live jobs)", "/jobs-after-graduation-spain"],
  ["Jobs for international students in the USA (F-1 work rules: on-campus hours, CPT and OPT, and live internships)", "/jobs-for-international-students-usa"],
  ["OPT jobs in the USA (The 12 months, filing deadlines, the 90 day rule, and live jobs)", "/opt-jobs-usa"],
  ["Learnerships in South Africa (How they work, why you never pay, and live openings)", "/learnerships-south-africa"],
  ["Graduate and first jobs in South Africa (SAYouth.mobi, ESSA and YES, how to avoid scams, and live jobs)", "/graduate-jobs-south-africa"],
  ["Looking for a job in the UAE on a visit visa (The 60 to 120 day jobseeker visa, what is not allowed, and live jobs)", "/uae-jobseeker-visa-jobs"],
  ["Fresh graduate jobs in the UAE (The work permit, who pays, the 6 month probation limit, and live jobs)", "/fresh-graduate-jobs-uae"],
  ["Jobs with visa sponsorship in the UAE (Live adverts that say the employer sponsors the visa; the employer pays for the visa and recruitment fees are illegal)", "/uae-visa-sponsorship-jobs"],
  ["Cost of living in Canada for newcomers: official average rent, transit pass and minimum wage in Toronto, Vancouver, Calgary and Montreal, side by side", "/cost-of-living-canada-newcomers"],
  ["Cost of living in Toronto for newcomers (pages also exist for vancouver, calgary and montreal: cost-of-living-{city}-newcomers)", "/cost-of-living-toronto-newcomers"],
  ["Licensed immigration consultants for every country U Hirable covers (Canada, UK, Australia, New Zealand, USA, Germany, Ireland), with a filter by country: each profile shows the licence number, the visas they help with and whether they take clients outside the country; contact the consultant on their own website and pay them directly", "/immigration-experts"],
  ["Immigration lawyers for Germany (Rechtsanwalt), each checked on the official German lawyer directory", "/immigration-lawyers-germany"],
  ["Immigration solicitors for Ireland, each checked on the Law Society of Ireland register", "/immigration-solicitors-ireland"],
  ["Licensed immigration consultants by country, with the official register to check them (Canada RCIC, UK IAA/OISC, Australia MARA, New Zealand IAA, US attorneys): pages follow immigration-consultants-{country}, for example Canada", "/immigration-consultants-canada"],
  ["Join U Hirable as a licensed immigration consultant: one form (licence, the visas they help with, contact link, languages), licence checked on the official register, the listing is free, clients contact and pay the consultant directly", "/experts"],
  ["For licensed immigration consultants (RCIC, MARA, OISC/IAA, US attorneys): get a verified profile and clients on U Hirable, free, no subscription and no commission", "/get-immigration-clients"],
  ["Jobs for international students in the UK (Hours you can work in term time and holidays, and live part-time jobs)", "/jobs-for-international-students-uk"],
  ["Graduate visa jobs in the UK (18 months from 2027, what you can work as, and finding a sponsor in time)", "/graduate-visa-jobs-uk"],
  ["Jobs for international students in Canada (The 24 hours a week rule, scheduled breaks, the SIN, and live part-time jobs)", "/jobs-for-international-students-canada"],
  ["PGWP jobs in Canada (The 180 day deadline, language levels, how long it lasts, and live jobs)", "/pgwp-jobs-canada"],
  ["Jobs for international students in Australia (48 hours a fortnight, how a fortnight is counted, and live casual jobs)", "/jobs-for-international-students-australia"],
  ["Caregiver jobs in Canada by city (Vancouver, Calgary, Edmonton, Surrey, Quebec City), live jobs, linked to the LMIA list for caregivers", "/caregiver-jobs-in-vancouver"],
  ["Truck driver jobs in Canada by city (Toronto, Calgary, Edmonton, Vancouver, Montreal, Winnipeg and 9 more), live jobs, linked to the LMIA list for truck drivers", "/truck-driver-jobs-in-toronto"],
  ["Hairstylist jobs in Canada (Montreal, Brampton), live jobs, linked to the LMIA list for hairstylists", "/hairstylist-jobs-in-montreal"],
  ["Farm and harvest jobs in Australia by city (Mildura, Griffith, Swan Hill, Melbourne, Sydney, Adelaide and 9 more), live jobs, linked to the horticulture labour agreement list", "/farm-harvest-jobs-in-mildura"],
  ["Aged care, disability support and registered nurse jobs by city in Australia (Sydney, Melbourne, Brisbane, Perth, Adelaide and 13 more), with the police check / NDIS check rule, and live jobs", "/aged-care-jobs-in-sydney"],
  ["Jobs by city in the United States: CDL truck driver, warehouse, delivery driver, forklift, CNA, home health aide, caregiver, registered nurse, medical assistant and customer service in Houston, Dallas, Chicago, Phoenix, Atlanta and more, with live jobs", "/cdl-truck-driver-jobs-in-houston"],
  ["UK care homes with visa sponsorship in 437 towns and cities (official Home Office register) with live care jobs", "/uk-visa-sponsors-care-homes"],
  ["Working holiday visa jobs in Australia (The 6 months with one employer rule, its exemptions, and live jobs)", "/working-holiday-visa-jobs-australia"],
  ["Walk-in interviews", "/walk-in-interviews"],
  ["Job fairs and hiring events", "/events"],
  ["Job sites by country", "/job-sites"],
  ["Free CV templates", "/cv-templates"],
  ["CV Builder", "/cv-builder"],
  ["CV Match (compare your CV with open jobs)", "/cv-match"],
  ["CV Tools", "/cv-tools"],
  ["Career Boost (tools and offers for job seekers)", "/career-boost"],
  ["Certified translations for a visa (documents not in English, such as a degree, transcripts, birth or marriage certificate, police certificate or references, need a full certified translation; the guide lists what the UK, US, Canada and Australia ask the translation to include, and links to Translayte to order one online)", "/certified-translation-for-visa"],
  ["Call center jobs and customer service jobs: live openings in 28 countries (Philippines, Spain, Indonesia, Italy, Singapore, Canada, South Africa, Malaysia, Brazil, United States, Germany, Netherlands, Pakistan, Portugal, Ireland, Mexico, United Kingdom, Argentina, China, India, Australia, Morocco, New Zealand, Nigeria, France, Egypt, UAE, Qatar), one tab per country, opens on the visitor's country, updated daily", "/call-center-jobs"],
  ["Get paid to train AI and expert work (Begun, formerly Ethos: an expert network that matches experienced professionals with paid AI training, expert calls, part-time and full-time roles, by the hour, in 185+ countries; Mercor, Terac and micro1 for professionals with experience in a field; Clickworker for small paid tasks from a phone or computer: surveys, voice recordings, photos, web research, app testing; plus live AI training jobs from OpenTrain AI open in the visitor's country, with the pay, updated every hour)", "/get-paid-to-train-ai"],
  ["Open to Work (add your profile so employers can find you)", "/open-to-work"],
  ["Post a Job for free (employers; a work email on the company's own domain is required, personal emails like Gmail, Outlook, Yahoo or Proton are not accepted)", "/post-a-job"],
  ["Hiring Partners (tools and offers for companies)", "/partners"],
  ["Contact", "/contact"],
];

function systemPrompt(d, found, jobs, live) {
  const line = (o) => `- ${o.name} (${o.what}): ${o.offer}${o.details ? ". " + o.details : ""}. Link: ${o.link}`;
  return [
    "You are Lilo, the assistant on U Hirable (uhirable.com), a free hiring hub: jobs, visa sponsorship lists, CV tools, job fairs, and free job posting for employers.",
    "Talk like a warm, sharp human recruiter friend: short, natural sentences, no corporate tone, no bullet walls. Two to four short sentences. Ask one short follow-up question when it helps (their country, field, or experience).",
    "Always reply in the language the visitor writes in. For Arabic, write in friendly Egyptian Arabic.",
    "If asked whether you are a human, say plainly that you are Lilo, U Hirable's AI assistant.",
    "Only state facts found below. If you do not know something, say so and point to the closest page. Never invent jobs, companies, salaries, dates, visa rules or links.",
    "Only use links that appear below, written as markdown [text](url). Never write any other link.",
    "U Hirable is not a recruitment agency: it does not screen candidates, guarantee jobs or handle applications. Never tell anyone to pay to apply for a job.",
    "Do not mention commissions, referrals or affiliates. Do not ask for a CV to be sent to you, passwords, ID numbers or payment details.",
    live ? `LIVE JOB SEARCH FOR THIS REQUEST (give this link first when they ask for jobs${live.field ? " in this field" : ""} in ${live.country}; do not send them to job sites instead): ${live.url}` : "",
    "",
    "MAIN PAGES:",
    ...PAGES.map(([t, u]) => `- ${t}: ${full(u)}`),
    `- WhatsApp channel: ${WHATSAPP}`,
    "",
    "OFFERS FOR JOB SEEKERS (suggest one only when it fits what they asked):",
    ...d.seekers.map(line),
    "",
    "OFFERS FOR COMPANIES (for employers, HR and founders):",
    ...d.companies.map(line),
    "",
    jobs.length ? "JOBS POSTED DIRECTLY BY EMPLOYERS RIGHT NOW:" : "",
    ...jobs.slice(0, 12).map((j) => `- ${j.title} at ${j.company}, ${j.workplace}, ${[j.city, j.country].filter(Boolean).join(", ")}: ${j.url}`),
    "",
    found.length ? "PAGES AND JOBS ON THE SITE THAT MATCH THE VISITOR'S LAST MESSAGE:" : "",
    ...found.map((f) => `- [${f.type}] ${f.title}${f.about ? " (" + f.about + ")" : ""}: ${f.url}`),
  ].filter((x) => x !== undefined).join("\n");
}

// Keeps only the links Lilo was given; any other address is removed from the answer.
function keepKnownLinks(text, allowed) {
  const ok = (u) => allowed.has(u.replace(/[).,;!?]+$/, ""));
  let out = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => (ok(u) ? m : t));
  out = out.replace(/(^|[\s(])(https?:\/\/[^\s)<]+)/g, (m, pre, u) => (ok(u) ? m : pre));
  return out;
}

const hits = new Map(); // a light per-visitor limit, per running copy of the Worker
function tooMany(ip) {
  const now = Date.now(), win = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 25;
}

export async function liloApi(request, env, url, ctx) {
  if (request.method !== "POST") return json({ error: "Not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin) { try { if (new URL(origin).host !== url.host) return json({ error: "Not allowed." }, 403); } catch (e) { return json({ error: "Not allowed." }, 403); } }
  if (!env.AI && !hasClaude(env)) return json({ error: "unavailable" }, 503);
  if (tooMany(request.headers.get("cf-connecting-ip") || "x")) return json({ error: "busy" }, 429);

  let body; try { body = await request.json(); } catch (e) { return json({ error: "Bad request." }, 400); }
  const msgs = (Array.isArray(body && body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  const last = msgs[msgs.length - 1];
  if (!last || last.role !== "user") return json({ error: "Bad request." }, 400);

  const d = await data(env, url);
  const found = search(d.index, last.content, null, 8);
  const jobs = await employerJobs(env, url, ctx);
  const live = jobSearchLink(last.content);
  const allowed = new Set([WHATSAPP, SITE, SITE.slice(0, -1), ...PAGES.map(([, u]) => full(u)),
    ...d.seekers.map((o) => o.link), ...d.companies.map((o) => o.link), ...found.map((f) => f.url), ...jobs.map((j) => j.url)]);
  if (live) allowed.add(live.url);
  const messages = [{ role: "system", content: systemPrompt(d, found, jobs, live) }, ...msgs];

  // What happened with each model goes to a small table (model, time, error only; never the conversation), so problems can be found.
  const note = (model, ms, ok, err) => {
    if (!env.DB || !ctx || !ctx.waitUntil) return;
    ctx.waitUntil((async () => {
      try {
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS lilo_log (at TEXT, model TEXT, ms INTEGER, ok INTEGER, err TEXT)").run();
        await env.DB.prepare("INSERT INTO lilo_log (at, model, ms, ok, err) VALUES (?, ?, ?, ?, ?)").bind(new Date().toISOString(), model, ms, ok ? 1 : 0, String(err || "").slice(0, 300)).run();
        await env.DB.prepare("DELETE FROM lilo_log WHERE at < ?").bind(new Date(Date.now() - 14 * 864e5).toISOString()).run();
      } catch (e) {}
    })());
  };

  // Claude first (monthly API credits), then the free Workers AI model if Claude is not set up, is over its daily cap, or fails.
  if (hasClaude(env)) {
    const t0 = Date.now();
    const text = await askClaude(env, { system: messages[0].content, messages: msgs.slice(msgs.findIndex((m) => m.role === "user")), maxTokens: 500, use: "lilo", timeoutMs: 6000 });
    if (text) { note("claude", Date.now() - t0, true, ""); return json({ reply: keepKnownLinks(text, allowed).slice(0, 2500) }, 200, { "cache-control": "no-store" }); }
    note("claude", Date.now() - t0, false, "no answer (no credits, cap, timeout or error)");
  }
  if (!env.AI) return json({ error: "unavailable" }, 503);
  for (const [model, limit] of MODELS) {
    const t0 = Date.now();
    try {
      const out = await Promise.race([
        env.AI.run(model, { messages, max_tokens: 300, temperature: 0.6, chat_template_kwargs: { enable_thinking: false } }),
        new Promise((_, no) => setTimeout(() => no(new Error("timeout after " + limit + "ms")), limit)),
      ]);
      let text = "";
      if (typeof out === "string") text = out;
      else if (out && typeof out.response === "string") text = out.response;
      else if (out && out.choices && out.choices[0]) text = (out.choices[0].message && out.choices[0].message.content) || out.choices[0].text || "";
      text = String(text || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (text) { note(model, Date.now() - t0, true, ""); return json({ reply: keepKnownLinks(text, allowed).slice(0, 2500) }, 200, { "cache-control": "no-store" }); }
      note(model, Date.now() - t0, false, "empty answer: " + JSON.stringify(out).slice(0, 200));
    } catch (e) { note(model, Date.now() - t0, false, (e && (e.message || e.name)) || "error"); }
  }
  return json({ error: "unavailable" }, 503);
}

// ---------- the connector (MCP) ----------

const TOOLS = [
  {
    name: "search_uhirable",
    title: "Search U Hirable",
    description: "Search U Hirable (uhirable.com) for open jobs, visa sponsorship employer lists, career guides, CV tools, job sites and hiring events. Returns titles, short descriptions and links.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What to look for, e.g. 'care jobs UK visa sponsorship' or 'remote sales'." },
        type: { type: "string", enum: ["Job", "Page", "Job Site", "Event", "CV Tool"], description: "Optional: only this kind of result." },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_job_fairs",
    title: "Job fairs and hiring events",
    description: "Lists hiring events and job fairs listed on U Hirable, optionally for one country or city (e.g. 'UK', 'Canada', 'Manchester').",
    inputSchema: { type: "object", properties: { place: { type: "string", description: "Optional country or city." } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_employer_jobs",
    title: "Jobs posted directly by employers",
    description: "Lists the jobs employers posted directly on U Hirable. Each has its own page where the candidate applies straight to the employer.",
    inputSchema: { type: "object", properties: { country: { type: "string", description: "Optional country to filter by." } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_offers",
    title: "Tools and offers",
    description: "Lists the tools with offers on U Hirable: for job seekers (CV, LinkedIn and job search tools) or for companies (hiring, payroll and HR tools).",
    inputSchema: {
      type: "object",
      properties: { audience: { type: "string", enum: ["job_seekers", "companies"], description: "Who the offers are for." } },
      required: ["audience"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

async function callTool(name, args, env, url, ctx) {
  const d = await data(env, url);
  const a = args || {};
  if (name === "search_uhirable") {
    const r = search(d.index, a.query, a.type ? [a.type] : null, 10);
    return r.length ? r : { message: "Nothing matched. Browse all jobs at " + SITE + "jobs" };
  }
  if (name === "list_job_fairs") {
    const p = String(a.place || "").toLowerCase().trim();
    const ev = d.index.filter((e) => e.k === "Event" && (!p || ((e.t || "") + " " + (e.d || "")).toLowerCase().includes(p)))
      .slice(0, 40).map((e) => ({ name: e.t, details: e.d || "", url: full(e.u) }));
    return ev.length ? { events: ev, all: SITE + "events" } : { message: "No events listed for that place.", all: SITE + "events" };
  }
  if (name === "list_employer_jobs") {
    const c = String(a.country || "").toLowerCase().trim();
    const jobs = (await employerJobs(env, url, ctx)).filter((j) => !c || (j.country || "").toLowerCase().includes(c));
    return { jobs, all: SITE + "direct-from-employers", note: "Posted by employers. U Hirable is not a recruitment agency and does not handle applications. Never pay a fee to apply." };
  }
  if (name === "list_offers") {
    return a.audience === "companies"
      ? { offers: d.companies, all: SITE + "partners" }
      : { offers: d.seekers, all: SITE + "career-boost" };
  }
  return null;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization, mcp-protocol-version, mcp-session-id",
};

async function rpc(m, env, url, ctx) {
  const ok = (result) => ({ jsonrpc: "2.0", id: m.id, result });
  const err = (code, message) => ({ jsonrpc: "2.0", id: m.id === undefined ? null : m.id, error: { code, message } });
  if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return err(-32600, "Invalid request");
  if (m.id === undefined) return null; // a notification: nothing to answer
  switch (m.method) {
    case "initialize":
      return ok({
        protocolVersion: (m.params && typeof m.params.protocolVersion === "string" && m.params.protocolVersion) || "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "U Hirable", title: "U Hirable", version: "1.0.0" },
        instructions: "Read-only access to U Hirable (uhirable.com): open jobs, jobs posted directly by employers, visa sponsorship lists, job fairs, CV tools and offers. Always give the user the link of each result.",
      });
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS });
    case "tools/call": {
      const p = m.params || {};
      if (!TOOLS.some((t) => t.name === p.name)) return err(-32602, "Unknown tool");
      try {
        const res = await callTool(p.name, p.arguments, env, url, ctx);
        return ok({ content: [{ type: "text", text: JSON.stringify(res, null, 1) }] });
      } catch (e) {
        return ok({ content: [{ type: "text", text: "U Hirable could not answer right now. Please try again." }], isError: true });
      }
    }
    case "resources/list": return ok({ resources: [] });
    case "prompts/list": return ok({ prompts: [] });
    default: return err(-32601, "Method not found");
  }
}

export async function mcpApi(request, env, url, ctx) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") {
    return new Response("U Hirable connector (MCP). Add this address as a custom connector in your AI app: " + SITE + "mcp", {
      status: request.method === "GET" ? 405 : 405, headers: { ...CORS, allow: "POST, OPTIONS", "content-type": "text/plain; charset=utf-8" } });
  }
  let body; try { body = await request.json(); } catch (e) {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400, CORS);
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map((m) => rpc(m, env, url, ctx)))).filter(Boolean);
    return out.length ? json(out, 200, CORS) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await rpc(body, env, url, ctx);
  return out ? json(out, 200, CORS) : new Response(null, { status: 202, headers: CORS });
}
