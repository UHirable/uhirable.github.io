/* U Hirable — "Hiring now in <your country>" box.
   When a page shows live jobs for one country and the visitor is in another country that WhatJobs covers,
   a small box with live WhatJobs jobs from the visitor's own country is added under those jobs.
   (WhatJobs pays only for clicks from inside the job's country, so these are the clicks that count.)
   Nothing changes for visitors searching their own country, or from a country WhatJobs does not cover.

   Usage, from the scripts that draw job lists:  UHHome.after(element, pageCc, keyword)
     element: the box is placed right after it (once; a later call replaces it)
     pageCc:  the country code of the jobs on the page ("ca", "uk", ...); "" or "all" for no single country
   Country of the visitor comes from the device time zone (next-step.js -> window.UHVisitor); nothing is sent anywhere. */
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

  var seq = 0;
  function after(el, pageCc, keyword) {
    if (!el || !el.parentNode) return;
    var my = ++seq;
    pageCc = String(pageCc || "").toLowerCase();
    prepare().then(function () {
      var v = window.UHVisitor;
      var old = document.getElementById("uhh-box");
      // Nothing to add: no single country on the page, the visitor's country is unknown, it is the same country, or WhatJobs has no feed for it.
      if (!pageCc || pageCc === "all" || !v || !v.cc || v.cc === pageCc || !(window.UHWJF && UHWJF.has(v.cc))) { if (old && my === seq) old.remove(); return null; }
      var kw = String(keyword || "").trim();
      return UHWJF.fetch(v.cc, kw, null, 1).catch(function () { return { jobs: [] }; }).then(function (r) {
        if ((r.jobs || []).length >= 2 || !kw) return r;
        return UHWJF.fetch(v.cc, "", null, 1).catch(function () { return { jobs: [] }; }); // too few for the same job title: any live jobs
      }).then(function (r) {
        if (my !== seq) return;
        var top = !!(window.__uhhTop && window.__uhhTop()); // sponsor pages: bigger box at the top (UK visitors on Canada pages, Dec 11, 2026)
        var jobs = (r.jobs || []).slice(0, top ? 6 : SHOW);
        var o = document.getElementById("uhh-box"); if (o) o.remove();
        if (!jobs.length) return;
        addStyle();
        var where = v.label || v.country;
        var box = document.createElement("section");
        box.id = "uhh-box"; box.className = top ? "uhh uhh-big" : "uhh";
        box.innerHTML = '<div class="uhh-top"><span class="uhh-dot"></span><h3>Hiring now in ' + esc(where) + "</h3></div>" +
          '<p class="uhh-sub">' + (top ? "You are in " + esc(where) + ". These employers are hiring there right now, so you can apply while you plan your move." : "Live openings where you are, while you plan your next move.") + "</p>" +
          '<div class="jobs-list">' + jobs.map(card).join("") + "</div>" +
          '<p class="uhh-more"><a href="/jobs?country=' + encodeURIComponent(v.country) + '">See more jobs in ' + esc(where) + " →</a></p>";
        var ref = (window.__uhhTop && window.__uhhTop()) || null; // sponsor pages: the box goes at the top, above the visa jobs box
        if (ref && ref.parentNode) ref.parentNode.insertBefore(box, ref); else el.parentNode.insertBefore(box, el.nextSibling);
      });
    });
  }
  window.UHHome = { after: after };
})();
