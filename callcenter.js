/* U Hirable — Call Center Jobs page (/call-center-jobs), added 21 Dec 2026.
   One tab per country that has a WhatJobs feed and call center jobs (measured on 21 Dec 2026).
   The page opens on the visitor's own country when it is in the list (device time zone, next-step.js -> UHVisitor),
   because WhatJobs pays only for clicks from inside the job's country. ?country=xx in the address opens another tab.
   Jobs come from two WhatJobs searches per country ("call center" and "customer service"), joined, with duplicates
   removed, and only titles that are call center / customer service jobs are kept. */
(() => {
  const box = document.getElementById("cc-app"); if (!box) return;
  // [code, name] in order of how many call center jobs WhatJobs had on 21 Dec 2026
  const COUNTRIES = [
    ["ph", "Philippines"], ["es", "Spain"], ["id", "Indonesia"], ["it", "Italy"], ["sg", "Singapore"], ["ca", "Canada"],
    ["za", "South Africa"], ["my", "Malaysia"], ["br", "Brazil"], ["us", "United States"], ["de", "Germany"], ["nl", "Netherlands"],
    ["pk", "Pakistan"], ["pt", "Portugal"], ["ie", "Ireland"], ["mx", "Mexico"], ["uk", "United Kingdom"], ["ar", "Argentina"],
    ["cn", "China"], ["in", "India"], ["au", "Australia"], ["ma", "Morocco"], ["nz", "New Zealand"], ["ng", "Nigeria"],
    ["fr", "France"], ["eg", "Egypt"], ["ae", "United Arab Emirates"], ["qa", "Qatar"]
  ];
  const NAME = {}; COUNTRIES.forEach((c) => { NAME[c[0]] = c[1]; });
  const IN = (cc) => (/^(ph|us|uk|nl|ae)$/.test(cc) ? "the " : "") + NAME[cc]; // "in the Philippines"
  const KW = ["call center", "customer service"];
  const RX = /call ?cent|call ?centre|contact ?cent|customer|client service|cliente|help ?desk|service desk|telesales|telemarket|\bbpo\b|inbound|outbound|kunden|atenci[oó]n|atendi|servizio clienti|assistenza clienti|teleoperador|operatore|technical support|tech support|chat support|chat agent|call agent|phone agent/i;
  const FIRST_PAGES = 3; // pages per search on the first load; "Load more" adds one page per search

  const tabs = document.getElementById("cc-tabs"), list = document.getElementById("cc-list"), status = document.getElementById("cc-status"),
    more = document.getElementById("cc-more"), next = document.getElementById("cc-next"), title = document.getElementById("cc-where");
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clean = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const ago = (d) => { const t = Date.parse(d); if (!t) return ""; const days = Math.floor((Date.now() - t) / 864e5); return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 30 ? days + " days ago" : ""; };
  const count = (path, t) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title: t, event: true }); } catch (e) {} };
  const load = (src) => new Promise((ok) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  const timeout = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok({ jobs: [], hasMore: false }), ms))]);

  const card = (j, i) => { const desc = clean(j.snippet).slice(0, 170);
    const chips = [j.location && `<span class="chip">📍 ${esc(j.location)}</span>`, j.type && `<span class="chip pc">${esc(j.type)}</span>`, j.salary && `<span class="chip gold">${esc(j.salary)}</span>`, ago(j.updated) && `<span class="chip">${ago(j.updated)}</span>`].filter(Boolean).join("");
    const ini = ((String(j.company || j.title || "").trim().match(/[\p{L}\p{N}]/u) || ["•"])[0]).toUpperCase();
    return `<article class="job-card live-card"><div class="job-head"><div class="icon3d ${i % 2 ? "gold" : ""} js-ini">${esc(ini)}</div><div><h3>${esc(j.title)}</h3><p class="meta">${esc(j.company || "via WhatJobs")}</p></div></div><div class="chips">${chips}</div><p class="desc">${esc(desc)}${desc.length >= 170 ? "…" : ""}</p><div class="job-actions"><a class="btn btn-primary btn-sm apply-btn" href="${esc(j.link)}" target="_blank" rel="noopener nofollow sponsored" data-src="whatjobs">Apply</a></div></article>`; };

  tabs.innerHTML = COUNTRIES.map((c) => `<button type="button" class="cc-tab" data-cc="${c[0]}">${esc(c[1])}</button>`).join("");

  let cur = "", page = 0, seen = null, shown = 0, more1 = {}, run = 0;

  async function fetchPage(cc, p, id) {
    const rs = await Promise.all(KW.map((k) => (p === 1 || more1[k]) ? timeout(UHWJF.fetch(cc, k, "", p), 15000) : Promise.resolve({ jobs: [], hasMore: false })));
    if (id !== run) return null;
    const jobs = [];
    rs.forEach((r, n) => { more1[KW[n]] = !!r.hasMore; (r.jobs || []).forEach((j) => {
      const key = (j.title + "|" + j.location + "|" + (j.company || "")).toLowerCase();
      if (seen.has(key) || !RX.test(j.title || "")) return; seen.add(key); jobs.push(j); }); });
    return jobs;
  }

  async function show(cc, pages) {
    const id = run; status.className = "js-bar"; status.textContent = "Loading call center jobs in " + IN(cc) + "…"; more.hidden = true;
    for (let k = 0; k < pages; k++) {
      page++;
      const jobs = await fetchPage(cc, page, id); if (jobs === null) return;
      if (jobs.length) { list.insertAdjacentHTML("beforeend", jobs.map((j, i) => card(j, shown + i)).join("")); shown += jobs.length; }
      if (!KW.some((w) => more1[w])) break;
    }
    if (id !== run) return;
    const plus = KW.some((w) => more1[w]) ? "+" : "";
    status.innerHTML = shown ? `<b>${shown}${plus}</b> call center jobs in ${esc(IN(cc))} · updated daily` : `No call center jobs in ${esc(IN(cc))} right now. Pick another country above.`;
    if (!shown) status.className = "js-bar empty";
    more.hidden = !plus;
  }

  function pick(cc, how) {
    if (!NAME[cc]) cc = COUNTRIES[0][0];
    cur = cc; run++; page = 0; shown = 0; seen = new Set(); more1 = {}; list.innerHTML = "";
    tabs.querySelectorAll(".cc-tab").forEach((b) => { const on = b.dataset.cc === cc; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    title.textContent = IN(cc); q.value = NAME[cc]; closeMenu();
    if (how === "click") { try { const u = new URL(location.href); u.searchParams.set("country", cc); history.replaceState(null, "", u.pathname + u.search); } catch (e) {} count("call-center/" + cc, "Call center tab " + cc); }
    show(cc, FIRST_PAGES);
  }

  // "Choose country" box: type to filter, pick one country from the menu (one country at a time).
  const q = document.getElementById("cc-q"), menu = document.getElementById("cc-menu");
  let act = -1, items = [];
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  function openMenu(filter) {
    const f = norm(filter);
    items = COUNTRIES.filter((c) => !f || norm(c[1]).includes(f) || (c[0] === "uk" && /^(uk|gb|britain|england)/.test(f)) || (c[0] === "us" && /^(us|usa|america)/.test(f)) || (c[0] === "ae" && /^(uae|dubai|emirates)/.test(f)));
    items.sort((a, b) => (norm(a[1]).startsWith(f) ? 0 : 1) - (norm(b[1]).startsWith(f) ? 0 : 1));
    act = items.length ? 0 : -1;
    menu.innerHTML = items.length ? items.map((c, i) => `<li role="option" data-cc="${c[0]}" class="${i === act ? "act" : ""}" aria-selected="${c[0] === cur}">${esc(c[1])}</li>`).join("") : `<li class="none">No country found</li>`;
    menu.hidden = false; q.setAttribute("aria-expanded", "true");
  }
  function closeMenu() { menu.hidden = true; q.setAttribute("aria-expanded", "false"); }
  function choose(cc) { closeMenu(); q.blur(); if (cc && cc !== cur) pick(cc, "click"); else q.value = NAME[cur] || ""; }
  q.addEventListener("focus", () => { q.select(); openMenu(""); });
  q.addEventListener("input", () => openMenu(q.value));
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (menu.hidden) openMenu(q.value); if (!items.length) return;
      act = (act + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      menu.querySelectorAll("li").forEach((li, i) => li.classList.toggle("act", i === act)); menu.children[act].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); if (items[act]) choose(items[act][0]); }
    else if (e.key === "Escape") { closeMenu(); q.value = NAME[cur] || ""; q.blur(); }
  });
  menu.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-cc]"); if (li) { e.preventDefault(); choose(li.dataset.cc); } });
  q.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== q) { closeMenu(); q.value = NAME[cur] || ""; } }, 120));

  tabs.addEventListener("click", (e) => { const b = e.target.closest(".cc-tab"); if (b && b.dataset.cc !== cur) pick(b.dataset.cc, "click"); });
  next.addEventListener("click", () => show(cur, 1));

  const steps = [];
  if (!window.UHWJF) steps.push(load("wjfeed.js?v=10"));
  if (window.UHVisitor === undefined) steps.push(load("next-step.js?v=13"));
  Promise.all(steps).then(() => {
    let cc = ""; try { cc = (new URLSearchParams(location.search).get("country") || "").toLowerCase(); } catch (e) {}
    if (cc === "gb") cc = "uk";
    if (!NAME[cc]) cc = (window.UHVisitor && NAME[window.UHVisitor.cc]) ? window.UHVisitor.cc : COUNTRIES[0][0];
    if (!window.UHWJF) { status.className = "js-bar empty"; status.textContent = "Couldn't load jobs right now. Please try again later."; return; }
    pick(cc, "start");
  });
})();
