// U Hirable: on the visa sponsor pages (UK, Canada, US, Australia, New Zealand, Ireland, Netherlands).
// 1. "Jobs that offer visa sponsorship in <country>": live WhatJobs adverts (wjfeed.js) that say the employer sponsors a visa.
//    Adverts that say "no sponsorship", "must already have the right to work" and the like are left out. Jobs for the page's own
//    occupation come first. The box is not shown when no advert passes.
// 2. A short note: the companies on the page are an official list, not job adverts, and nobody genuine asks you to pay for a visa.
// 3. "Your next step" links at the end of the page.
// 4. Two offer cards before the live jobs: AI auto-apply tools, and paid remote expert work (added 13 Dec 2026).
// Nothing about the visitor is sent anywhere; the jobs are kept in this browser tab for 30 minutes so other pages open faster.
(() => {
  const body = document.querySelector(".page-body .container");
  if (!body || document.querySelector(".vj, .vj-next")) return;
  const path = location.pathname;
  const box = document.getElementById("cv-jobs");
  const PREFIX = [[/^\/uk-visa-sponsors|^\/care-homes/, "uk"], [/^\/canada-lmia/, "ca"], [/^\/us-h1b/, "us"], [/^\/australia-labour/, "au"],
    [/^\/new-zealand-accredited/, "nz"], [/^\/ireland-work-permit/, "ie"], [/^\/netherlands-recognised/, "nl"], [/^\/uae-/, "ae"]];
  let cc = box && box.dataset.cc; if (!cc) { const m = PREFIX.find(([re]) => re.test(path)); cc = m ? m[1] : ""; }
  if (!cc) return;
  const occ = ((box && box.dataset.q) || "").replace(/visa sponsorship|nurse visa sponsorship/i, "").trim().toLowerCase();

  const NAME = { uk: "the UK", ca: "Canada", us: "the US", au: "Australia", nz: "New Zealand", ie: "Ireland", nl: "the Netherlands", ae: "the UAE" };
  // Searches that return sponsored jobs (checked on WhatJobs, 2 December 2026). Ireland has no WhatJobs feed and the
  // Netherlands returned none. Canada is left out: its "visa sponsorship" adverts were almost all Canadian nurses moving
  // to the US or teaching abroad, not employers in Canada hiring from abroad. Those pages get the note and the links only.
  const SEARCH = { uk: ["visa sponsorship"], au: ["482 visa", "visa sponsorship"], nz: ["visa sponsorship"], us: ["visa sponsorship", "H1B"], nl: ["visa sponsorship"], ae: ["visa sponsorship"] };
  // Adverts for a job in another country, which the country feeds sometimes carry.
  const ELSEWHERE = /teach english|overseas|abroad/i;
  // UK: care worker and senior care worker jobs have been closed to new visa applications from abroad since 22 July 2025
  // (GOV.UK), so adverts for them are left out even when they mention sponsorship.
  const NOT_HERE = { uk: /\b(senior )?care (worker|assistant)s?\b|\bcarers?\b|home care|support worker|healthcare assistant|\bUSA\b|in the U\.?S\b|\bTN visa|NCLEX|US[- ]?RN\b|australia|new zealand|canada|dubai/i,
    au: /\bUSA\b|in the U\.?S\b|\bTN visa|NCLEX|US[- ]?RN\b|new zealand|\bNZ\b|united kingdom|\bUK\b|canada/i,
    nz: /\bUSA\b|in the U\.?S\b|\bTN visa|NCLEX|US[- ]?RN\b|australia|AHPRA|queensland|\bNSW\b|morayfield|united kingdom|canada/i,
    ae: /saudi|qatar|kuwait|oman\b|bahrain|\bUSA\b|in the U\.?S\b|canada|australia|united kingdom/i,
    us: /canada|united kingdom|australia|new zealand/i, nl: /\bUSA\b|in the U\.?S\b|united kingdom|canada|australia/i };
  const POS = /sponsor|visa|lmia|h-?1b|\b482\b|work permit|relocat/i;
  const NEG = /no (visa )?sponsor|not (offer|provide|able)[^.]{0,25}sponsor|unable to (offer )?sponsor|cannot sponsor|can ?not sponsor|without (visa )?sponsor|must already|already (have|hold)[^.]{0,20}(right|permit|visa)|right to work in the uk is required|in china|in japan|in korea|in vietnam/i;
  const SYN = [[/care|caregiver|aged|support worker|nurse|health/, ["care", "carer", "caregiver", "support worker", "nurse", "nursing", "aged"]],
    [/farm|agricultur|harvest/, ["farm", "agricultur", "harvest", "dairy", "orchard"]], [/driver|truck|courier/, ["driver", "truck", "hgv", "courier"]],
    [/cook|chef|kitchen|food service|restaurant|hospitality/, ["chef", "cook", "kitchen", "restaurant", "hospitality"]],
    [/software|computer|it specialist|developer|network/, ["software", "developer", "engineer", "data"]]];

  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const count = (p, t) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: p, title: t, event: true }); } catch (e) {} };

  const css = document.createElement("style");
  css.textContent = `.vj{background:#fff;border:1.5px solid #dde1ff;border-radius:20px;padding:18px 18px 14px;margin:6px 0 22px;box-shadow:0 12px 24px -14px rgba(5,11,63,.25)}
.vj-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:0 0 4px}.vj-h h2{font-size:1.18rem;margin:0;color:#050b3f;line-height:1.3}
.vj-live{background:#12b76a;color:#fff;font-size:.7rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;border-radius:99px;padding:3px 9px}
.vj-sub{color:#5b6290;font-size:.9rem;margin:0 0 10px}.vj-l{list-style:none;margin:0!important;padding:0!important}.vj-l li::before{display:none!important}
.vj-l li{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid #eef0ff}.vj-l li[hidden]{display:none}
.vj-x{flex:1;min-width:0}.vj-t{display:block;font-weight:700;color:#0d1240;text-decoration:none;line-height:1.35}.vj-t:hover{color:#0112ff}
.vj-s{display:block;color:#5b6290;font-size:.86rem;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vj-a{flex:none;background:#0112ff;color:#fff!important;font-weight:700;font-size:.88rem;border-radius:99px;padding:8px 16px;text-decoration:none}.vj-a:hover{background:#000ed6}
.vj-m{display:block;width:100%;margin:6px 0 0;background:#eef0ff;color:#0112ff;border:0;border-radius:12px;padding:10px;font:inherit;font-weight:700;cursor:pointer}
.vj-n{background:#fff6cc;border:1.5px solid #f5d77a;border-radius:14px;padding:11px 14px;color:#5a4a1a;font-size:.9rem;line-height:1.5;margin:12px 0 0}.vj-n b{color:#3d3000}
.vj-n.solo{margin:6px 0 22px}
.vj-cs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}.vj-c{background:#0112ff;color:#fff!important;font-weight:700;font-size:.88rem;border-radius:99px;padding:8px 14px;text-decoration:none}
.vj-c.alt{background:#fff;color:#0112ff!important;border:1.5px solid #dde1ff;padding:7px 13px}
.vj-next{margin:28px auto 8px;max-width:1160px}.vj-next h2{font-size:1.25rem;color:#050b3f;margin:0 0 12px}
.vj-g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.vj-g a{display:block;background:#fff;border:1.5px solid #dde1ff;border-radius:18px;padding:15px 16px;text-decoration:none;color:#0d1240}
.vj-g a:hover{border-color:#0112ff}.vj-g b{display:block;color:#0112ff;margin-bottom:3px}.vj-g span{font-size:.9rem;color:#5b6290;line-height:1.45}
.vj-off{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:26px auto;max-width:1160px}
.vj-o{border-radius:22px;padding:24px 24px 22px;display:flex;flex-direction:column;gap:10px;position:relative;overflow:hidden}
.vj-o small{font-weight:800;font-size:.74rem;letter-spacing:.13em;text-transform:uppercase}
.vj-o h3{margin:0;font-size:1.4rem;line-height:1.15;letter-spacing:-.01em}.vj-o p{margin:0;font-size:.95rem;line-height:1.55}
.vj-o .vj-ob{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}.vj-o .vj-ob a{font-weight:800;font-size:.95rem;border-radius:999px;padding:11px 18px;text-decoration:none;white-space:nowrap}
.vj-o .vj-of{font-size:.8rem;opacity:.85}
.vj-o.a{background:linear-gradient(140deg,#fff3c4,#ffd35c);color:#050b3f;box-shadow:0 22px 44px -26px rgba(255,170,0,.8)}.vj-o.a small{color:#7a5200}
.vj-o.a .vj-ob a{background:#050b3f;color:#fff!important}.vj-o.a .vj-ob a+a{background:#fff;color:#050b3f!important}
.vj-o.b{color:#fff;background:radial-gradient(520px 260px at 92% -10%,rgba(255,201,60,.25),transparent 60%),linear-gradient(135deg,#050b3f 0%,#0112ff 68%,#0a7bff 100%);box-shadow:0 22px 44px -24px rgba(1,18,255,.75)}
.vj-o.b small{color:#ffc93c}.vj-o.b h3{color:#fff}.vj-o.b p{color:#dfe5ff}.vj-o.b .vj-ob a{background:#ffc93c;color:#050b3f!important}
@media (max-width:760px){.vj-off{grid-template-columns:1fr}.vj-o{padding:20px 18px}.vj-o h3{font-size:1.22rem}.vj-o .vj-ob a{flex:1;text-align:center}}
@media (max-width:700px){.vj{padding:15px 14px 12px}.vj-h h2{font-size:1.05rem}.vj-g{grid-template-columns:1fr}.vj-a{padding:8px 13px}}`;
  document.head.appendChild(css);

  // Where the box goes: under the opening answer and its links, so it is seen before the long list. Otherwise before the live jobs.
  const anchor = body.querySelector(".gd .sp-switch") || body.querySelector(".gd .gd-answer");
  const place = (el) => { if (anchor) anchor.after(el); else if (box) box.before(el); else body.prepend(el); };

  const note = cc === "ae"
    ? `<b>Never pay for a job or a visa.</b> In the UAE the employer pays for your recruitment, travel and residency permit, and charging a worker recruitment fees is illegal. <a href="/check-uae-job-offer">Check a job offer</a>`
    : `<b>These companies are not job adverts.</b> They are on an official government list of employers that can sponsor visas. Look for open roles on each company's own careers page. A genuine employer never asks you to pay for a job offer or a visa.`;
  // A clear next step for people who came for a job with sponsorship, not only a list of employers ("Found what you need?":
  // every visitor who said no on these pages was looking for visa sponsorship). Canada has no sponsored adverts in the feed,
  // so it points to Job Bank's official list of adverts from employers recruiting candidates from abroad.
  const btn = (h, t, ext) => `<a class="vj-c${ext ? "" : " alt"}" href="${h}"${ext ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`;
  const cta = `<span class="vj-cs">${cc === "ca"
    // Job Bank's own search filtered to postings open to international candidates (fglo=1), for this page's occupation
    // (checked 11 Dec 2026: 7,950 postings in all, e.g. 593 for "cook", 109 for "farm worker"; a location filter is ignored).
    ? btn("https://www.jobbank.gc.ca/jobsearch/jobsearch?fglo=1&sort=M" + (occ ? "&searchstring=" + encodeURIComponent(occ) : ""),
      (occ ? esc(occ.charAt(0).toUpperCase() + occ.slice(1)) + " jobs" : "Jobs") + " open to international candidates (official Job Bank) &rarr;", true)
    : btn("/visa-sponsorship-jobs", "Jobs that offer visa sponsorship &rarr;", false).replace(" alt", "")}${box ? btn("#cv-jobs", "Live jobs on this page &darr;", false) : ""}</span>`;
  const noteEl = document.createElement("p"); noteEl.className = "vj-n solo"; noteEl.innerHTML = note + cta; place(noteEl);

  // Visitors from a country WhatJobs pays in get a "Hiring now in <their country>" box at the top of the page,
  // above the visa jobs box, since those are the jobs (and clicks) from where they actually are (homejobs.js).
  window.__uhhTop = () => document.querySelector(".vj") || document.querySelector(".vj-n.solo");
  const uhh = () => { const el = document.querySelector(".vj") || (noteEl.parentNode ? noteEl : null); if (window.UHHome && el) UHHome.after(el, cc, occ); };
  if (window.UHHome) uhh();
  else {
    if (!window.__uhhLoad) window.__uhhLoad = new Promise((ok) => { const s = document.createElement("script"); s.src = "homejobs.js?v=5"; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
    window.__uhhLoad.then(uhh);
  }

  // "Your next step": another country's list (care pages lead to care pages), CV templates and Open to Work.
  const care = /care|caregiver|aged|nurse|health/.test(occ + " " + path);
  const OTHER = care
    ? { uk: ["/australia-labour-agreements-aged-care", "Aged care sponsors in Australia", "Employers with an aged care labour agreement."],
        au: ["/uk-nurse-visa-sponsorship-jobs", "UK nursing jobs with visa sponsorship", "Nurses and midwives can still be sponsored from abroad."],
        ca: ["/uk-nurse-visa-sponsorship-jobs", "UK nursing jobs with visa sponsorship", "Nurses and midwives can still be sponsored from abroad."],
        nz: ["/canada-lmia-employers-caregivers", "Canada caregiver employers", "Employers approved to hire foreign caregivers."],
        us: ["/uk-nurse-visa-sponsorship-jobs", "UK nursing jobs with visa sponsorship", "Nurses and midwives can still be sponsored from abroad."] }
    : {};
  const BASE = { uk: ["/canada-lmia-employers", "Canada LMIA employers", "Employers approved to hire foreign workers."],
    ca: ["/uk-visa-sponsors", "UK visa sponsors", "Search the Home Office register of licensed sponsors."],
    us: ["/uk-visa-sponsors", "UK visa sponsors", "Search the Home Office register of licensed sponsors."],
    au: ["/new-zealand-accredited-employers", "New Zealand accredited employers", "Employers that can hire from overseas."],
    nz: ["/australia-labour-agreement-sponsors", "Australia labour agreements", "Employers with a labour agreement."],
    ie: ["/uk-visa-sponsors", "UK visa sponsors", "Search the Home Office register of licensed sponsors."],
    nl: ["/uk-visa-sponsors", "UK visa sponsors", "Search the Home Office register of licensed sponsors."],
    ae: ["/visa-sponsorship-jobs", "Visa sponsorship in other countries", "UK, US, Australia, New Zealand and more."] };
  const o = OTHER[cc] || BASE[cc];
  const links = [o, ["/immigration-experts", "Talk to a licensed visa expert", "Immigration consultants checked on the official register. Paid advice — never pay for a job or a visa."],
    ["/cv-templates", "Free CV templates", "A clear CV that employers abroad can read fast."],
    ["/open-to-work#join", "Let employers find you", "Add your profile to Open to Work. It's free."]];
  const next = document.createElement("section"); next.className = "vj-next"; next.setAttribute("aria-label", "Your next step");
  next.innerHTML = `<h2>Your next step</h2><div class="vj-g">${links.map(([h, t, s]) => `<a href="${h}"><b>${esc(t)} →</b><span>${esc(s)}</span></a>`).join("")}</div>`;
  body.appendChild(next);
  next.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) count("next-step/" + a.getAttribute("href"), "Next step: " + a.textContent); });

  // Two things a visitor can do today, before the live jobs block (or before "Your next step" when the page has none):
  // tools that apply to jobs for them, and paid remote expert work while they look for a sponsor. The second card takes the
  // place of the small remote-work line at the end of the page (homejobs.js skips its line when #uhh-remote is already there).
  const off = document.createElement("section"); off.className = "vj-off"; off.setAttribute("aria-label", "While you look for a sponsor");
  off.innerHTML = `<div class="vj-o a"><small>Save time</small><h3>Let AI apply to jobs for you</h3>
<p>These tools find jobs that match your CV, write the cover letter and send the application. Free to start.</p>
<div class="vj-ob"><a href="https://www.aiapply.co/?via=uhirable" target="_blank" rel="sponsored noopener noreferrer">Try AIApply &rarr;</a><a href="https://loopcv.pro/?via=uhirable" target="_blank" rel="sponsored noopener noreferrer">Try LoopCV &rarr;</a></div>
<span class="vj-of">They apply to job adverts. Check each one for visa sponsorship.</span></div>
<div class="vj-o b" id="uhh-remote"><small>Until you find a sponsor</small><h3>Your experience can pay by the hour</h3>
<p>Remote expert and AI training work, paid in US dollars and open in many countries. Begun, Mercor and micro1 match people with experience in a field to paid projects.</p>
<div class="vj-ob"><a href="/get-paid-to-train-ai">See who it is open to &rarr;</a></div>
<span class="vj-of">Best with several years of experience. No visa needed.</span></div>`;
  if (box) (box.closest("section") || box).before(off); else next.before(off);
  off.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) count("sponsor-offer/" + (a.hostname === location.hostname ? "train-ai" : a.hostname), "Sponsor page offer: " + a.textContent.replace(/\s*\u2192\s*$/, "")); });

  // Price test (15 Dec 2026): would visitors pay for the whole list as one Excel file? A button with the price on the UK care-home,
  // Canada LMIA and Australia labour-agreement pages. Nothing is sold yet: a click is counted (as "Excel list: <country> $<price>")
  // and the visitor is told the file is not ready. The owner's browser and automated browsers are not counted.
  const XL = /^\/uk-visa-sponsors-care-homes|^\/care-homes-with-visa-sponsorship/.test(path) ? ["UK", 4, "UK care home sponsors"]
    : /^\/australia-labour/.test(path) ? ["Australia", 3, "Australian labour agreement sponsors"]
    : /^\/canada-lmia/.test(path) ? ["Canada", 2, "Canada LMIA employers"] : null;
  const xlAt = body.querySelector(".gd.sp");
  if (XL && xlAt) {
    const x = document.createElement("section"); x.className = "vj-xl"; x.setAttribute("aria-label", "The list as an Excel file");
    x.style.cssText = "max-width:1160px;margin:18px auto;padding:16px 20px;background:#fff;border:1.5px solid #ffc93c;border-radius:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px";
    x.innerHTML = `<div style="flex:1 1 300px;min-width:0"><b style="display:block;color:#050b3f;font-size:1.05rem">The whole list in one Excel file</b>
<span style="color:#3a416f;font-size:.95rem;line-height:1.45">All ${XL[2]} from the official list in one sheet you can sort, filter and keep.</span></div>
<button type="button" style="font-family:inherit;flex:0 0 auto;background:#0112ff;color:#fff;border:0;border-radius:10px;padding:12px 18px;font-weight:800;font-size:.98rem;cursor:pointer">Get the Excel file: $${XL[1]}</button>`;
    xlAt.after(x);
    x.querySelector("button").addEventListener("click", () => {
      let skip = !!navigator.webdriver; try { if (localStorage.getItem("uh_owner") === "1") skip = true; } catch (e) {}
      if (!skip) { try { const d = JSON.stringify({ e: "clk", p: path, k: "Excel list: " + XL[0] + " $" + XL[1] });
        if (!(navigator.sendBeacon && navigator.sendBeacon("/api/site/t", d))) fetch("/api/site/t", { method: "POST", body: d, keepalive: true }).catch(() => {}); } catch (e) {} }
      x.innerHTML = `<div style="flex:1 1 300px;color:#050b3f;line-height:1.5"><b>Thank you.</b> The Excel file is not ready yet. We are preparing it and it will be on this page soon. Nothing was charged.</div>`;
    });
  }

  // The live jobs.
  if (!SEARCH[cc] || !window.UHWJF || !UHWJF.has(cc)) return;
  const key = "uh_vj4:" + cc + ":" + occ;
  const words = (() => { const s = SYN.find(([re]) => re.test(occ)); const w = occ.split(/\s+/).filter((x) => x.length >= 4); return s ? w.concat(s[1]) : w; })();
  // Matched on the job title, at the start of a word, so "care" does not match "career" or "healthcare".
  const fitRe = words.length ? new RegExp("\\b(" + words.map((w) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "i") : null;
  const fits = (j) => !!fitRe && fitRe.test(j.title);

  async function getJobs() {
    try { const c = JSON.parse(sessionStorage.getItem(key) || "null"); if (c && Date.now() - c.t < 18e5) return c.jobs; } catch (e) {}
    const calls = [];
    if (occ) calls.push(UHWJF.fetch(cc, occ + " visa sponsorship", null, 1));
    SEARCH[cc].forEach((q) => { for (let p = 1; p <= 3; p++) calls.push(UHWJF.fetch(cc, q, null, p)); });
    const res = await Promise.all(calls.map((c) => c.catch(() => ({ jobs: [] }))));
    const seen = new Set(), jobs = [];
    res.forEach((r) => (r.jobs || []).forEach((j) => {
      const t = j.title + " " + j.snippet, k = j.title.toLowerCase().replace(/\W+/g, "") + "|" + j.snippet.slice(0, 40);
      if (!POS.test(t) || NEG.test(t) || ELSEWHERE.test(t) || (NOT_HERE[cc] && NOT_HERE[cc].test(t)) || seen.has(k)) return; seen.add(k);
      jobs.push({ title: j.title, snippet: j.snippet, link: j.link });
    }));
    jobs.sort((a, b) => (words.length ? fits(b) - fits(a) : 0));
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), jobs })); } catch (e) {}
    return jobs;
  }

  getJobs().then((jobs) => {
    if (!jobs.length) return;
    const FIRST = 3;
    const el = document.createElement("section"); el.className = "vj"; el.setAttribute("aria-label", "Jobs with visa sponsorship");
    el.innerHTML = `<div class="vj-h"><span class="vj-live">Live</span><h2>${jobs.length} jobs that offer visa sponsorship in ${NAME[cc]}</h2></div>
<p class="vj-sub">Current adverts that say the employer sponsors a visa. Read each advert before you apply.</p>
<ul class="vj-l">${jobs.map((j, i) => `<li${i >= FIRST ? " hidden" : ""}><div class="vj-x"><a class="vj-t" href="${esc(j.link)}" target="_blank" rel="noopener nofollow sponsored">${esc(j.title)}</a><span class="vj-s">${esc(j.snippet)}</span></div><a class="vj-a apply-btn" href="${esc(j.link)}" target="_blank" rel="noopener nofollow sponsored">Apply</a></li>`).join("")}</ul>
${jobs.length > FIRST ? `<button type="button" class="vj-m">Show ${jobs.length - FIRST} more jobs</button>` : ""}
<p class="vj-n">${note}${cta}</p>`;
    noteEl.replaceWith(el);
    const more = el.querySelector(".vj-m");
    if (more) more.addEventListener("click", () => { el.querySelectorAll(".vj-l li[hidden]").forEach((li) => { li.hidden = false; }); more.remove(); count("visa-jobs/more/" + cc, "Visa jobs: show more"); });
    el.addEventListener("click", (e) => { if (e.target.closest("a")) count("out/whatjobs-visa/" + cc, "Visa job click: " + cc); });
  });
})();
