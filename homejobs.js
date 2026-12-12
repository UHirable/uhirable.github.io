/* U Hirable — "Hiring now in <your country>" box.
   When a page shows live jobs for one country and the visitor is in another country that WhatJobs covers,
   a small box with live WhatJobs jobs from the visitor's own country is added under those jobs.
   (WhatJobs pays only for clicks from inside the job's country, so these are the clicks that count.)
   Nothing changes for visitors searching their own country, or from a country WhatJobs does not cover.

   Usage, from the scripts that draw job lists:  UHHome.after(element, pageCc, keyword)
     element: the box is placed right after it (once; a later call replaces it)
     pageCc:  the country code of the jobs on the page ("ca", "uk", ...); "" or "all" for no single country
   Country of the visitor comes from the device time zone (next-step.js -> window.UHVisitor); nothing is sent anywhere.

   12 Dec 2026: where WhatJobs has no feed for the visitor's country (or its feed comes back empty), the box shows
   Careerjet jobs from that country instead (Careerjet's own job box, paid per click). One box either way, never both.
   Also adds one quiet line at the end of the page for visitors outside the page's country: remote work paid in US dollars. */
(function () {
  "use strict";
  if (window.UHHome) return;
  var SHOW = 3;
  var esc = function (t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var clean = function (h) { return String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); };

  function loadScript(src) {
    return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  }
  var ready = null;
  function prepare() {
    if (ready) return ready;
    var steps = [];
    if (window.UHVisitor === undefined) steps.push(loadScript("next-step.js?v=13"));
    if (!window.UHWJF) steps.push(loadScript("wjfeed.js?v=10"));
    ready = Promise.all(steps);
    return ready;
  }

  function addStyle() {
    if (document.getElementById("uhh-style")) return;
    var st = document.createElement("style"); st.id = "uhh-style";
    st.textContent = ".uhh{grid-column:1/-1;margin:22px 0 6px;padding:20px 18px 16px;border-radius:20px;background:#f3f6ff;border:1.5px solid #dfe5ff}" +
      ".uhh-top{display:flex;align-items:center;gap:10px;margin:0 0 4px}.uhh-dot{width:9px;height:9px;border-radius:50%;background:#12b76a;box-shadow:0 0 0 4px rgba(18,183,106,.18);flex:none}" +
      ".uhh h3{margin:0;font-size:1.15rem;line-height:1.25;color:#141a52}.uhh p.uhh-sub{margin:0 0 14px;color:#5b6391;font-size:.92rem}" +
      ".uhh .jobs-list{margin:0}.uhh-more{margin:12px 0 0;text-align:center}.uhh-more a{font-weight:800;color:#0112ff;text-decoration:none}.uhh-more a:hover{text-decoration:underline}" +
      ".uhh .apply-btn{color:#fff!important}" +
      "@media (max-width:640px){.uhh .job-card:nth-child(n+3){display:none}.uhh.uhh-big .job-card:nth-child(-n+4){display:block}}" +
      ".uhh.uhh-big{border:2px solid #12b76a}.uhh.uhh-big h3{font-size:1.3rem}";
    document.head.appendChild(st);
  }

  function card(j, i) {
    var desc = clean(j.snippet).slice(0, 140);
    var chips = [j.location && '<span class="chip">📍 ' + esc(j.location) + "</span>", j.type && '<span class="chip pc">' + esc(j.type) + "</span>", j.salary && '<span class="chip gold">' + esc(j.salary) + "</span>"].filter(Boolean).join("");
    var ini = ((String(j.company || j.title || "").trim().match(/[\p{L}\p{N}]/u) || ["•"])[0]).toUpperCase();
    return '<article class="job-card live-card"><span class="promo-badge live">Live</span><div class="job-head"><div class="icon3d ' + (i % 2 ? "gold" : "") + ' js-ini">' + esc(ini) + "</div><div><h3>" + esc(j.title) + '</h3><p class="meta">via WhatJobs</p></div></div><div class="chips">' + chips + '</div><p class="desc">' + esc(desc) + (desc.length >= 140 ? "…" : "") + '</p><div class="job-actions"><a class="btn btn-primary btn-sm apply-btn" href="' + esc(j.link) + '" target="_blank" rel="noopener nofollow sponsored" data-src="whatjobs">Apply</a></div></article>';
  }

  // Careerjet for visitors in countries WhatJobs does not cover. Time zone -> [code, country name, how Careerjet finds the country].
  // Every country was checked in Careerjet's box on 12 Dec 2026: the jobs returned are in that country.
  // Left out because the box showed jobs from elsewhere or none: Sudan (Texas), Angola (none), Eswatini, Jordan and Zimbabwe (mixed with other countries).
  var CJ_TZ = {};
  [["jp", "Japan", "", "Asia/Tokyo"], ["tr", "Turkey", "", "Europe/Istanbul Asia/Istanbul"], ["dz", "Algeria", "", "Africa/Algiers"],
   ["bd", "Bangladesh", "", "Asia/Dhaka Asia/Dacca"], ["vn", "Vietnam", "", "Asia/Ho_Chi_Minh Asia/Saigon"], ["tn", "Tunisia", "", "Africa/Tunis"],
   ["lb", "Lebanon", "", "Asia/Beirut"], ["cm", "Cameroon", "", "Africa/Douala"], ["pl", "Poland", "Polska", "Europe/Warsaw"],
   ["kr", "South Korea", "", "Asia/Seoul"], ["cd", "DR Congo", "Democratic Republic of the Congo", "Africa/Kinshasa Africa/Lubumbashi"],
   ["ro", "Romania", "", "Europe/Bucharest"], ["np", "Nepal", "", "Asia/Kathmandu Asia/Katmandu"], ["mw", "Malawi", "", "Africa/Blantyre"],
   ["gh", "Ghana", "", "Africa/Accra"], ["af", "Afghanistan", "", "Asia/Kabul"], ["uz", "Uzbekistan", "", "Asia/Tashkent Asia/Samarkand"],
   ["sn", "Senegal", "", "Africa/Dakar"], ["gn", "Guinea", "", "Africa/Conakry"], ["rw", "Rwanda", "", "Africa/Kigali"], ["iq", "Iraq", "", "Asia/Baghdad"],
   ["ci", "Ivory Coast", "", "Africa/Abidjan"], ["et", "Ethiopia", "", "Africa/Addis_Ababa"], ["th", "Thailand", "", "Asia/Bangkok"],
   ["ua", "Ukraine", "", "Europe/Kyiv Europe/Kiev"], ["ch", "Switzerland", "", "Europe/Zurich"], ["se", "Sweden", "", "Europe/Stockholm"],
   ["at", "Austria", "", "Europe/Vienna"], ["cz", "Czech Republic", "", "Europe/Prague"], ["hu", "Hungary", "", "Europe/Budapest"],
   ["dk", "Denmark", "", "Europe/Copenhagen"], ["no", "Norway", "", "Europe/Oslo"], ["fi", "Finland", "", "Europe/Helsinki"],
   ["il", "Israel", "", "Asia/Jerusalem Asia/Tel_Aviv"], ["tw", "Taiwan", "", "Asia/Taipei"], ["co", "Colombia", "", "America/Bogota"],
   ["cl", "Chile", "", "America/Santiago"], ["pe", "Peru", "", "America/Lima"], ["tz", "Tanzania", "", "Africa/Dar_es_Salaam"], ["zm", "Zambia", "", "Africa/Lusaka"],
   ["ru", "Russia", "", "Europe/Moscow Europe/Samara Asia/Yekaterinburg Asia/Novosibirsk"], ["kz", "Kazakhstan", "", "Asia/Almaty Asia/Qyzylorda Asia/Aqtobe"],
   ["ly", "Libya", "", "Africa/Tripoli"], ["mz", "Mozambique", "", "Africa/Maputo"], ["ec", "Ecuador", "", "America/Guayaquil"]
  ].forEach(function (r) { r[3].split(" ").forEach(function (z) { CJ_TZ[z] = { cc: r[0], country: r[1], label: r[1], cj: r[2] || r[1] }; }); });
  // Countries WhatJobs covers, for the days its feed comes back empty: how Careerjet finds each (checked in the real box, Nov 2026).
  var CJ_WHERE = { eg: "Egypt", ae: "United Arab Emirates", sa: "Saudi Arabia", qa: "Qatar", kw: "Kuwait", bh: "Bahrain", om: "Oman", de: "Germany", fr: "France",
    nl: "Netherlands", be: "Belgium", ie: "Ireland", es: "Spain", pt: "Portugal", gr: "Hellas", za: "South Africa", ke: "Kenya", ug: "Uganda", ng: "Nigeria",
    in: "Indien", pk: "Pakistan", lk: "Sri Lanka", ph: "Philippines", id: "Indonesia", my: "Malaysia", sg: "Singapore", br: "Brazil", ar: "Argentina", mx: "Mexico" };
  var CJ_BOX = "https://widget.careerjet.net/job-box/9be6c12d3940297b6d0bddce6e0c7394";
  var CJ_LOADER = "https://static.careerjet.org/js/all_widget_job_box_3rd_party.min.js";
  var deviceTz = function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };

  function place(box, el) {
    var ref = (window.__uhhTop && window.__uhhTop()) || null; // sponsor pages: the box goes at the top, above the visa jobs box
    if (ref && ref.parentNode) ref.parentNode.insertBefore(box, ref); else el.parentNode.insertBefore(box, el.nextSibling);
  }

  // The same "Hiring now in <country>" box, filled by Careerjet's own job box (their frame, their script).
  // It is loaded when it comes close to the screen, and taken away again if Careerjet has nothing to show.
  function cjBox(el, v, where, my) {
    var o = document.getElementById("uhh-box"); if (o) o.remove();
    addStyle();
    var top = !!(window.__uhhTop && window.__uhhTop());
    var name = v.label || v.country;
    var box = document.createElement("section");
    box.id = "uhh-box"; box.className = top ? "uhh uhh-big" : "uhh";
    box.innerHTML = '<div class="uhh-top"><span class="uhh-dot"></span><h3>Hiring now in ' + esc(name) + "</h3></div>" +
      '<p class="uhh-sub">' + (top ? "You are in " + esc(name) + ". These employers are hiring there right now, so you can apply while you plan your move." : "Live openings where you are, while you plan your next move.") + "</p>" +
      '<div class="uhh-cj" style="background:#fff;border-radius:16px;border:1.5px solid #dfe4ff;padding:4px 8px;overflow-x:hidden;overflow-y:auto;min-height:140px;max-height:430px"></div>';
    place(box, el);
    var frame = box.querySelector(".uhh-cj"), tall = false, gone = 0;
    var onMsg = function (e) {
      if (e.origin !== "https://widget.careerjet.net") return;
      var f = frame.querySelector("iframe"); if (!f || e.source !== f.contentWindow) return;
      var d = e.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch (x) { return; } }
      if (!d || typeof d.h !== "number") return;
      if (d.h >= 200) { tall = true; clearTimeout(gone); }
      else if (!tall) { clearTimeout(gone); gone = setTimeout(function () { if (!tall) { removeEventListener("message", onMsg); box.remove(); } }, 2500); }
    };
    var start = function () {
      if (my !== seq || !box.parentNode) return;
      addEventListener("message", onMsg);
      var b = document.createElement("div");
      b.className = "cj-job-box"; b.dataset.url = CJ_BOX; b.dataset.search = ""; b.dataset.location = where;
      frame.appendChild(b);
      var old = document.getElementById("cj-job-box"); if (old) old.remove();
      var js = document.createElement("script"); js.id = "cj-job-box"; js.async = true; js.src = CJ_LOADER + "?t=" + Date.now();
      document.body.appendChild(js);
      gone = setTimeout(function () { if (!tall) { removeEventListener("message", onMsg); box.remove(); } }, 9000); // the frame never answered: no empty box left behind
      try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "cj-home/" + v.cc, title: "Careerjet own-country box " + v.cc, event: true }); } catch (e) {}
    };
    if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: "600px 0px" }); io.observe(box); } else start();
  }

  // One quiet line at the very end of the page for visitors outside the page's country (12 Dec 2026): most of them cannot take
  // a job that needs them in that country yet, and some remote work pays in US dollars wherever they live. Not a box, not at the top.
  function remoteLine() {
    if (document.getElementById("uhh-remote") || /get-paid-to-train-ai|remote-jobs/.test(location.pathname)) return;
    var main = document.querySelector("main"); if (!main) return;
    var p = document.createElement("p");
    p.id = "uhh-remote";
    p.style.cssText = "max-width:760px;margin:34px auto 6px;padding:16px 16px 0;border-top:1px solid #e3e7fb;text-align:center;color:#5b6391;font-size:.95rem;line-height:1.5";
    p.innerHTML = 'Not able to move yet? Some remote work pays in US dollars wherever you live. <a href="/get-paid-to-train-ai" style="color:#0112ff;font-weight:700;white-space:nowrap">See who it is open to →</a>';
    main.appendChild(p);
  }

  var seq = 0;
  function after(el, pageCc, keyword) {
    if (!el || !el.parentNode) return;
    var my = ++seq;
    pageCc = String(pageCc || "").toLowerCase();
    prepare().then(function () {
      var tz = deviceTz();
      var v = window.UHVisitor || CJ_TZ[tz] || null;
      var old = document.getElementById("uhh-box");
      var onePage = !!pageCc && pageCc !== "all";
      // Outside the page's country (known country, or a time zone of a country we do not list): the remote-work line at the end of the page.
      if (onePage && tz && tz !== "UTC" && (!v || v.cc !== pageCc)) remoteLine();
      // Nothing to add: no single country on the page, the visitor's country is unknown, or it is the same country.
      if (!onePage || !v || !v.cc || v.cc === pageCc) { if (old && my === seq) old.remove(); return null; }
      // No WhatJobs feed for the visitor's country: Careerjet, where it has jobs for that country.
      if (!(window.UHWJF && UHWJF.has(v.cc))) { if (my !== seq) return null; if (v.cj) cjBox(el, v, v.cj, my); else if (old) old.remove(); return null; }
      var kw = String(keyword || "").trim();
      return UHWJF.fetch(v.cc, kw, null, 1).catch(function () { return { jobs: [] }; }).then(function (r) {
        if ((r.jobs || []).length >= 2 || !kw) return r;
        return UHWJF.fetch(v.cc, "", null, 1).catch(function () { return { jobs: [] }; }); // too few for the same job title: any live jobs
      }).then(function (r) {
        if (my !== seq) return;
        var top = !!(window.__uhhTop && window.__uhhTop()); // sponsor pages: bigger box at the top (UK visitors on Canada pages, Dec 11, 2026)
        var jobs = (r.jobs || []).slice(0, top ? 6 : SHOW);
        var o = document.getElementById("uhh-box"); if (o) o.remove();
        if (!jobs.length) { if (CJ_WHERE[v.cc]) cjBox(el, v, CJ_WHERE[v.cc], my); return; } // WhatJobs has nothing today: Careerjet takes the place
        addStyle();
        var where = v.label || v.country;
        var box = document.createElement("section");
        box.id = "uhh-box"; box.className = top ? "uhh uhh-big" : "uhh";
        box.innerHTML = '<div class="uhh-top"><span class="uhh-dot"></span><h3>Hiring now in ' + esc(where) + "</h3></div>" +
          '<p class="uhh-sub">' + (top ? "You are in " + esc(where) + ". These employers are hiring there right now, so you can apply while you plan your move." : "Live openings where you are, while you plan your next move.") + "</p>" +
          '<div class="jobs-list">' + jobs.map(card).join("") + "</div>" +
          '<p class="uhh-more"><a href="/jobs?country=' + encodeURIComponent(v.country) + '">See more jobs in ' + esc(where) + " →</a></p>";
        place(box, el);
      });
    });
  }
  window.UHHome = { after: after };
})();
