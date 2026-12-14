// Live jobs block on the CV pages ("Your CV is ready. Now apply").
// Fills <section id="cv-jobs">. Country comes from the device time zone (next-step.js -> window.UHVisitor); nothing is sent anywhere.
// Jobs come from the same sources as the job search: Jooble (Cloudflare worker) and WhatJobs (wjfeed.js).
(() => {
  const uhBad = (j) => { const t = String((j && j.title) || "").trim(); return /^[\[\(]/.test(t) || /^hiring\s*(in|for|now|!|:|-|\d)/i.test(t) || /\[hiring\]/i.test(t) || (!(j && j.company) && /\b\d+\s*[x×]\s/i.test(t)); };
  const box = document.getElementById("cv-jobs"); if (!box) return;
  const API = "https://uhirable-jobs.amel-moussa10.workers.dev/";
  const JOOBLE = false; // Jooble jobs are switched off until its paid programme is agreed. Set to true to bring them back: the worker and its keys are untouched.
  const COUNTRIES = [["us", "United States"], ["uk", "United Kingdom"], ["ca", "Canada"], ["de", "Germany"], ["ae", "United Arab Emirates"], ["sa", "Saudi Arabia"], ["qa", "Qatar"], ["kw", "Kuwait"], ["bh", "Bahrain"], ["eg", "Egypt"], ["in", "India"], ["pk", "Pakistan"], ["za", "South Africa"], ["es", "Spain"], ["ph", "Philippines"], ["id", "Indonesia"], ["ke", "Kenya"], ["fr", "France"], ["nl", "Netherlands"], ["be", "Belgium"], ["pt", "Portugal"], ["br", "Brazil"], ["mx", "Mexico"], ["ar", "Argentina"], ["om", "Oman"], ["ug", "Uganda"], ["gr", "Greece"], ["cn", "China"], ["lk", "Sri Lanka"], ["ie", "Ireland"], ["sg", "Singapore"], ["my", "Malaysia"], ["hk", "Hong Kong"], ["it", "Italy"], ["ng", "Nigeria"], ["ma", "Morocco"], ["au", "Australia"], ["nz", "New Zealand"]];
  const NAME = Object.fromEntries(COUNTRIES);
  const SHOW = 6;
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clean = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const card = (j, i) => { const desc = clean(j.snippet).slice(0, 150); const chips = [j.location && `<span class="chip">📍 ${esc(j.location)}</span>`, j.type && `<span class="chip pc">${esc(j.type)}</span>`, j.salary && `<span class="chip gold">${esc(j.salary)}</span>`].filter(Boolean).join("");
    return `<article class="job-card live-card"><span class="promo-badge live">Live</span><div class="job-head"><div class="icon3d ${i % 2 ? "gold" : ""} js-ini">${esc(((String(j.company || j.title || "").trim().match(/[\p{L}\p{N}]/u) || ["•"])[0].toUpperCase()))}</div><div><h3>${esc(j.title)}</h3><p class="meta">${j.source === "whatjobs" ? "via WhatJobs" : esc(j.company || "Company not listed")}</p></div></div><div class="chips">${chips}</div><p class="desc">${esc(desc)}${desc.length >= 150 ? "…" : ""}</p><div class="job-actions"><a class="btn btn-primary btn-sm apply-btn" href="${esc(j.link)}" target="_blank" rel="noopener nofollow${j.source === "whatjobs" ? " sponsored" : ""}" data-src="${esc(j.source || "")}">Apply</a></div></article>`; };

  const geo = window.UHVisitor;
  // Guide pages can fix the country, keyword and heading: <section id="cv-jobs" data-cc="uk" data-q="nurse" data-title="…" data-sub="…">
  const D = box.dataset;
  let cc = D.cc && NAME[D.cc] ? D.cc : geo && NAME[geo.cc] ? geo.cc : "us";
  const TITLE = D.title || "Your CV is ready. Now apply.", SUB = "sub" in D ? D.sub : "Live jobs from our job-search partners. Every card opens the original ad.";
  box.classList.add("cvj");
  box.innerHTML = `<div class="cvj-head"><h2>${esc(TITLE)}</h2>${SUB ? `<p>${esc(SUB)}</p>` : ""}</div>
    <form class="cvj-form" id="cvj-form"><label>Job title<input type="search" id="cvj-q" placeholder="e.g. Accountant, Nurse, Developer" autocomplete="off"></label><label>Country<select id="cvj-cc">${COUNTRIES.map(([c, n]) => `<option value="${c}"${c === cc ? " selected" : ""}>${n}</option>`).join("")}</select></label><button type="submit" class="btn btn-primary">Search jobs</button></form>
    ${D.qs ? `<p class="cvj-chips" id="cvj-qs"><span>Job type</span>${D.q ? "" : '<button type="button" data-k="" class="on">All jobs</button>'}${D.qs.split("|").map((k, i) => `<button type="button" data-k="${esc(k)}"${D.q ? (k === D.q || (!D.qs.split("|").includes(D.q) && !i) ? ' class="on"' : "") : ""}>${esc(k)}</button>`).join("")}</p>` : ""}${D.ls ? `<p class="cvj-chips" id="cvj-ls"><span>City</span><button type="button" data-l="" class="on">All</button>${D.ls.split("|").map((k) => `<button type="button" data-l="${esc(k)}">${esc(k)}</button>`).join("")}</p>` : ""}
    <p class="js-bar" id="cvj-status">Loading live jobs…</p>
    <div class="jobs-list" id="cvj-list"></div>
    <div class="cvj-all"><a class="btn btn-soft" id="cvj-all" href="/jobs">See all jobs →</a></div>`;
  const $ = (s) => box.querySelector(s);
  const qEl = $("#cvj-q"), ccEl = $("#cvj-cc"), status = $("#cvj-status"), list = $("#cvj-list"), all = $("#cvj-all");
  // Pre-fill the job title from the CV builder form when there is one
  const fromBuilder = () => { const t = document.getElementById("f-title"); return t && t.value ? t.value.trim() : ""; };

  // "Hiring now in <visitor's country>" box under the jobs (homejobs.js), loaded only when needed.
  const uhh = (el, c, kw) => { const go = () => window.UHHome && UHHome.after(el, c, kw); if (window.UHHome) return go();
    if (!window.__uhhLoad) window.__uhhLoad = new Promise((ok) => { const s = document.createElement("script"); s.src = "homejobs.js?v=5"; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
    window.__uhhLoad.then(go); };
  let seq = 0, LOC = "", HITS = -1, TOWN = "";
  async function fetchJobs(c, kw, wide) {
    const L = !wide && c === D.cc ? (LOC || D.l || "") : ""; // guide pages can fix a city or region: data-l="Manchester"; city chips (data-ls) change it
    const jooble = !JOOBLE ? Promise.resolve({ jobs: [] }) : fetch(API + "?src=jooble&cc=" + c + "&q=" + encodeURIComponent((kw + " " + L).trim()) + "&page=1").then((r) => (r.ok ? r.json() : { jobs: [] })).catch(() => ({ jobs: [] }));
    const wj = window.UHWJF && UHWJF.has(c) ? UHWJF.fetch(c, kw, L || null, 1).catch(() => ({ jobs: [] })) : Promise.resolve({ jobs: [] });
    const [j, w] = await Promise.all([jooble, wj]);
    // The feed does not say where each job is, so a town is shown on a card only when the advert itself names it; those come first.
    HITS = -1; TOWN = L;
    if (L && w.jobs && w.jobs.length) { const rx = new RegExp("(^|[^a-z])" + L.toLowerCase().replace(/[^a-z0-9 ]/g, ".") + "([^a-z]|$)"); let n = 0;
      w.jobs.forEach((x) => { x._h = rx.test((x.title + " " + x.snippet).toLowerCase()); x.location = x._h ? L : NAME[c]; if (x._h) n++; });
      w.jobs = w.jobs.filter((x) => x._h).concat(w.jobs.filter((x) => !x._h)); HITS = n; }
    // WhatJobs (paying partner) first, then Jooble
    return { jobs: (w.jobs || []).concat((j.jobs || []).filter((x) => !uhBad(x))), total: j.totalCount || 0 };
  }
  async function load(auto) {
    const my = ++seq; let kw = qEl.value.trim(); cc = ccEl.value;
    status.hidden = false; status.className = "js-bar"; status.textContent = "Loading live jobs in " + NAME[cc] + "…";
    let res = await fetchJobs(cc, kw);
    if (my !== seq) return;
    // A town or city with nothing for this job title: show the same job title across the whole country instead of an empty block.
    if (D.cc && cc === D.cc && kw && !res.jobs.length && (LOC || D.l)) { const w = await fetchJobs(cc, kw, true); if (my !== seq) return; if (w.jobs.length) res = w; }
    // Guide pages with a fixed country: when the page's own keyword finds nothing, show any live jobs in that country instead of an empty block.
    if (auto && D.cc && kw && !res.jobs.length) { const any = await fetchJobs(cc, ""); if (my !== seq) return; if (any.jobs.length) { res = any; kw = ""; qEl.value = ""; } }
    // First automatic load: if the visitor's country has no live source yet, show US jobs instead of an empty block
    if (JOOBLE && auto && !D.cc && !res.jobs.length && cc !== "us") { cc = "us"; ccEl.value = "us"; res = await fetchJobs("us", kw); if (my !== seq) return; }
    const jobs = res.jobs.slice(0, SHOW);
    list.innerHTML = jobs.map(card).join("");
    const link = "/jobs?country=" + encodeURIComponent(NAME[cc]) + (kw ? "&q=" + encodeURIComponent(kw) : "");
    all.href = link;
    if (jobs.length) {
      const n = Math.max(res.total, res.jobs.length);
      status.innerHTML = `<b>${n.toLocaleString()}${res.total ? "" : "+"}</b> live jobs${kw ? ` for <b>${esc(kw)}</b>` : ""} in ${esc(NAME[cc])}`;
      { const h = box.querySelector(".cvj-head h2"), none = TOWN && HITS >= 0 && !jobs.some((x) => x._h); if (h && D.l && TITLE.endsWith(" in " + D.l)) h.textContent = none ? TITLE.slice(0, -D.l.length) + NAME[cc] : TITLE; }
      if (TOWN && HITS >= 0) { const shown = jobs.filter((x) => x._h).length; status.innerHTML += shown ? `. <b>${shown}</b> of the jobs below ${shown === 1 ? "names" : "name"} ${esc(TOWN)}; the rest are elsewhere in ${esc(NAME[cc])}.` : `. None of them names ${esc(TOWN)} right now, so these are from other parts of ${esc(NAME[cc])}.`; }
      all.hidden = false; all.style.display = ""; all.textContent = "See all " + (kw ? kw + " " : "") + "jobs in " + NAME[cc] + " →";
    } else {
      status.className = "js-bar empty"; status.innerHTML = `No live jobs${kw ? ` for <b>${esc(kw)}</b>` : ""} in ${esc(NAME[cc])} right now. Try a shorter job title or another country.`;
      all.hidden = true; all.style.display = "none"; // the search form above already does this
    }
    count((auto ? (D.page ? "guide-jobs/" + D.page + "/" : "cv-jobs/") : "cv-jobs-search/") + cc, (auto ? "CV page jobs " : "CV page job search ") + cc);
    if (D.cc) tell(!jobs.length, kw);
    uhh(all.parentNode, cc, kw);
  }
  // Tells cjbox.js how a load ended. When the block has no cards, the Careerjet box takes the place of the "No live jobs" line,
  // for the same job title and country; the heading, the search form and the button of the block stay.
  const tell = (empty, kw) => { box.dataset.loaded = "1"; box.dataset.empty = empty ? "1" : ""; box.dataset.kw = kw || ""; box.dataset.ecc = cc; document.dispatchEvent(new Event("uh:jobs")); };
  $("#cvj-form").addEventListener("submit", (e) => { e.preventDefault(); load(false); });
  ccEl.addEventListener("change", () => load(false));
  // Quick chips on guide pages: job types (data-qs="care assistant|nurse") and cities (data-ls="Sydney|Perth")
  box.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".cvj-chips button"); if (!b) return;
    b.parentNode.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    if ("k" in b.dataset) { qEl.value = b.dataset.k; count("cv-jobs-chip/" + b.dataset.k, "Job chip: " + b.dataset.k); } else { LOC = b.dataset.l; if (D.cc) ccEl.value = D.cc; count("cv-jobs-city/" + (LOC || "all"), "Job city chip: " + (LOC || "All")); }
    load(false); });
  box.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a[data-src]"); if (a && a.dataset.src) count("out/" + a.dataset.src, "Job click: " + a.dataset.src); else if (e.target.closest && e.target.closest("#cvj-all")) count("cv-jobs-all/" + cc, "CV page: see all jobs " + cc); });

  // Load only when the block is close to the screen, so visitors who never scroll down cost no requests.
  let started = false;
  // Canada LMIA pages, visitor outside Canada (12 Dec 2026): 181 of 184 clicks on these Canada adverts in December came from
  // outside Canada, and most of the adverts are for people already there. So these visitors first get Job Bank's official list of
  // postings open to international candidates; the Canada adverts open only if they ask for them. Visitors in Canada see no change.
  // The country comes from the device time zone, as in next-step.js; nothing is sent anywhere. Unknown time zone: no change.
  const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })();
  const IN_CA = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Glace_Bay|Goose_Bay|Iqaluit|Whitehorse|Yellowknife|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Thunder_Bay|Nipigon|Atikokan|Creston|Blanc-Sablon)$|^Canada\//.test(TZ);
  const ABROAD = D.cc === "ca" && /^\/canada-lmia/.test(location.pathname) && !!TZ && TZ !== "UTC" && !IN_CA;
  const abroad = () => {
    const parts = [$("#cvj-form"), $("#cvj-qs"), $("#cvj-ls"), status, list, all.parentNode].filter(Boolean);
    parts.forEach((x) => { x.style.display = "none"; });
    // The "Type your job title…" line belongs to the search form, which is hidden here: hide it too, and bring it back with the form.
    const sub = box.querySelector(".cvj-head p"); if (sub) sub.style.display = "none";
    const occ = (D.q || "").trim(), jb = "https://www.jobbank.gc.ca/jobsearch/jobsearch?fglo=1&sort=M" + (occ ? "&searchstring=" + encodeURIComponent(occ) : "");
    const p = document.createElement("div"); p.className = "cvj-abroad";
    p.style.cssText = "background:#fff;border:1.5px solid #dde1ff;border-radius:18px;padding:18px 18px 16px;margin:6px 0 0;text-align:center";
    p.innerHTML = `<p style="margin:0 0 6px;font-weight:800;color:#050b3f;font-size:1.05rem">Applying from outside Canada?</p>
      <p style="margin:0 auto 14px;max-width:620px;color:#3a416f;line-height:1.5">Most live adverts are for people who are already in Canada. Job Bank, the Government of Canada's job site, lists the postings where the employer is open to candidates from abroad.</p>
      <p style="margin:0 0 12px"><a class="btn btn-primary" href="${esc(jb)}" target="_blank" rel="noopener">${occ ? esc(occ.charAt(0).toUpperCase() + occ.slice(1)) + " jobs" : "Jobs"} open to international candidates (official Job Bank) →</a></p>
      <p style="margin:0"><button type="button" id="cvj-open" style="font-family:inherit;background:none;border:0;padding:4px;color:#0112ff;font-weight:700;font-size:.92rem;cursor:pointer;text-decoration:underline">I am already in Canada: show the live jobs</button></p>`;
    box.querySelector(".cvj-head").after(p);
    p.querySelector("a").addEventListener("click", () => count("ca-abroad/jobbank", "Canada abroad: Job Bank"));
    p.querySelector("#cvj-open").addEventListener("click", () => { p.remove(); parts.forEach((x) => { x.style.display = ""; }); if (sub) sub.style.display = ""; count("ca-abroad/open", "Canada abroad: show live jobs"); if (!qEl.value) qEl.value = D.q || fromBuilder(); load(true); });
    count("ca-abroad/shown", "Canada abroad: panel shown");
    tell(false, D.q || "");
  };
  const start = () => { if (started) return; started = true; if (ABROAD) return abroad(); if (!qEl.value) qEl.value = D.q || fromBuilder(); load(true); };
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "500px 0px" }); io.observe(box); } else start();

  // A fixed country with no live source at all (Jooble off, no WhatJobs feed): nothing to wait for, say so at once.
  if (!JOOBLE && D.cc && window.UHWJF && !UHWJF.has(D.cc)) tell(true, D.q || "");

  // Careerjet job box at the end of the page, on guide pages that fix a country. cjbox.js decides which countries it is switched on for.
  // (The Careerjet box that used to follow this block was removed on 5 December 2026: one list of job cards per page.)

  // "Talk to a licensed immigration consultant" box under the jobs, on pages that fix a country (locals.js).
  if (D.cc && !document.querySelector('script[src^="locals.js"]')) { const s = document.createElement("script"); s.src = "locals.js?v=5"; document.head.appendChild(s); }
})();
