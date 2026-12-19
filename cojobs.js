/* U Hirable — company names on the sponsor and employer lists.
   A click on a company name first looks for live WhatJobs jobs that mention that company, in the country of the list,
   and shows up to 3 of them right under the name, with the link to the company's own careers search beside them.
   When WhatJobs has nothing for that company, the careers search opens as it always did.
   Works on the static tables (a.xs-co) and on the searchable lists drawn by sponsors.js (a.sp-co). */
(function () {
  "use strict";
  if (window.UHCoJobs) return;
  window.UHCoJobs = true;
  var SHOW = 3, WAIT = 3500;
  var esc = function (t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var clean = function (h) { return String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); };

  // Country of the list on this page.
  function pageCc() {
    var j = document.getElementById("cv-jobs"), s = document.getElementById("sp-app");
    var cc = (j && j.getAttribute("data-cc")) || (s && s.getAttribute("data-set")) || "";
    if (!cc) { var p = location.pathname; cc = /canada/.test(p) ? "ca" : /australia/.test(p) ? "au" : /\/uk-|united-kingdom/.test(p) ? "uk" : /\/us-|h1b/.test(p) ? "us" : ""; }
    return String(cc).toLowerCase();
  }

  // The words of a company name that identify it: no legal endings, no branch after a comma, no everyday words.
  var STOP = /^(the|and|of|for|at|in|on|de|la|le|du|des|ltd|limited|plc|llp|llc|inc|incorporated|corp|corporation|ulc|co|company|group|holdings|services|service|solutions|canada|canadian|australia|australian|uk|british|usa|international|global|enterprises|restaurant|restaurants|foods|food|farms|farm|care|home|homes|trading|management|pty)$/i;
  function words(name) {
    var n = String(name).replace(/\s+/g, " ").replace(/\bt\/a\b.*$/i, "").replace(/\bo\/a\b.*$/i, "").split(",")[0];
    return n.split(/[^\p{L}\p{N}'&-]+/u).filter(function (w) { return w.length >= 3 && !STOP.test(w) && !/^\d+$/.test(w); });
  }
  function mentions(job, key) {
    var hay = (job.title + " " + clean(job.snippet)).toLowerCase(), k = key.toLowerCase();
    var i = hay.indexOf(k);
    while (i >= 0) {
      var before = i === 0 ? " " : hay.charAt(i - 1), after = hay.charAt(i + k.length) || " ";
      if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) return true;
      i = hay.indexOf(k, i + 1);
    }
    return false;
  }

  function loadScript(src) { return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ok; document.head.appendChild(s); }); }
  var ready = null;
  function feed() { if (window.UHWJF) return Promise.resolve(); if (!ready) ready = loadScript("wjfeed.js?v=10"); return ready; }

  function addStyle() {
    if (document.getElementById("coj-style")) return;
    var st = document.createElement("style"); st.id = "coj-style";
    st.textContent = ".coj{margin:10px 0 6px;padding:16px 14px 14px;border-radius:16px;background:#f3f6ff;border:1.5px solid #dfe5ff;text-align:left;white-space:normal;font-weight:400}" +
      ".coj-top{display:flex;align-items:center;gap:9px;margin:0 0 10px}.coj-dot{width:9px;height:9px;border-radius:50%;background:#12b76a;box-shadow:0 0 0 4px rgba(18,183,106,.18);flex:none}" +
      ".coj h4{margin:0;font-size:1.02rem;line-height:1.3;color:#141a52}.coj .jobs-list{margin:0}.coj-wait{margin:0;color:#5b6391;font-size:.92rem}" +
      ".coj-site{margin:12px 0 0;font-size:.95rem}.coj-site a{font-weight:800;color:#0112ff;text-decoration:none}.coj-site a:hover{text-decoration:underline}" +
      "tr.coj-row>td{padding-top:0!important;border-top:0!important}tr.coj-row .coj{position:sticky;left:10px;box-sizing:border-box}" +
      ".coj a.apply-btn,.coj a.apply-btn:hover{color:#fff!important;text-decoration:none!important}.coj .job-card h3{font-size:1.02rem}";
    document.head.appendChild(st);
  }

  function card(j, i) {
    var desc = clean(j.snippet).slice(0, 140);
    var ini = ((String(j.title || "").trim().match(/[\p{L}\p{N}]/u) || ["•"])[0]).toUpperCase();
    return '<article class="job-card live-card"><span class="promo-badge live">Live</span><div class="job-head"><div class="icon3d ' + (i % 2 ? "gold" : "") + ' js-ini">' + esc(ini) + "</div><div><h3>" + esc(j.title) + '</h3><p class="meta">via WhatJobs</p></div></div><div class="chips">' + (j.location ? '<span class="chip">📍 ' + esc(j.location) + "</span>" : "") + '</div><p class="desc">' + esc(desc) + (desc.length >= 140 ? "…" : "") + '</p><div class="job-actions"><a class="btn btn-primary btn-sm apply-btn" href="' + esc(j.link) + '" target="_blank" rel="noopener nofollow sponsored" data-src="whatjobs">Apply</a></div></article>';
  }

  // Where the box goes: a full-width row under a table row, or inside a list card.
  function holder(a) {
    var tr = a.closest("tr");
    if (tr) {
      var next = tr.nextElementSibling;
      if (next && next.classList.contains("coj-row")) return next.firstElementChild;
      var row = document.createElement("tr"); row.className = "coj-row";
      var td = document.createElement("td"); td.colSpan = tr.children.length || 1; row.appendChild(td);
      tr.parentNode.insertBefore(row, tr.nextSibling);
      return td;
    }
    var box = a.closest("article, li, .sp-card") || a.parentNode;
    var old = box.querySelector(":scope > .coj-in");
    if (old) return old;
    var d = document.createElement("div"); d.className = "coj-in"; box.appendChild(d);
    return d;
  }

  // Inside a table that scrolls sideways on phones, keep the box as wide as the screen part of the table, not the whole table.
  function fit(el) {
    var box = el.querySelector(".coj"), wrap = el.closest(".gd-tw, .spc-tw, [style*='overflow']");
    if (box && wrap && el.tagName === "TD") box.style.maxWidth = Math.max(240, wrap.clientWidth - 20) + "px";
  }

  var done = new WeakSet();
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a.xs-co, a.sp-co") : null;
    if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var href = a.href || "";
    if (!/google\.[^/]+\/search/.test(href)) return;
    if (done.has(a)) return;                     // second click on the same name: the careers search opens as usual
    var cc = pageCc(), name = a.textContent.replace(/↗/g, "").replace(/\s+/g, " ").trim(), w = words(name);
    if (!cc || !w.length) return;
    ev.preventDefault();
    done.add(a);
    addStyle();
    var el = holder(a);
    el.innerHTML = '<div class="coj"><p class="coj-wait">Looking for live jobs at ' + esc(name) + "…</p></div>"; fit(el);
    var site = '<p class="coj-site"><a href="' + esc(href) + '" target="_blank" rel="noopener nofollow">Look for ' + esc(name) + "'s own careers page ↗</a></p>";
    var settled = false;
    var none = function () {
      if (settled) return; settled = true;
      try { window.open(href, "_blank", "noopener"); } catch (e) {}
      // The link also stays on the page, for browsers that block a tab opened a moment after the click.
      el.innerHTML = '<div class="coj"><p class="coj-wait">No live jobs from ' + esc(name) + " in our feed right now.</p>" + site + "</div>"; fit(el);
    };
    var timer = setTimeout(none, WAIT);
    feed().then(function () {
      if (!window.UHWJF || !UHWJF.has(cc)) return { jobs: [] };
      return UHWJF.fetch(cc, w.slice(0, 2).join(" "), null, 1).catch(function () { return { jobs: [] }; });
    }).then(function (r) {
      if (settled) return;
      var jobs = (r.jobs || []).filter(function (j) { return mentions(j, w[0]); }).slice(0, SHOW);
      if (!jobs.length) { clearTimeout(timer); none(); return; }
      clearTimeout(timer); settled = true;
      el.innerHTML = '<div class="coj"><div class="coj-top"><span class="coj-dot"></span><h4>Live jobs that mention ' + esc(name) + '</h4></div><div class="jobs-list">' + jobs.map(card).join("") + "</div>" + site + "</div>"; fit(el);
    });
  });
})();

/* The paid Excel lists (worker/excel.js): on the UK sponsor pages and the Canada LMIA pages, one bar above
   "Common questions" that leads to the page of the full list. The search pages have their own bar (sponsors.js). */
(function () {
  "use strict";
  var path = location.pathname.replace(/\.html$/, "");
  var P = /^\/uk-visa-sponsors-(?!excel)/.test(path) ? { href: "/uk-visa-sponsors-excel", text: "All 127,355 licensed UK sponsors in one Excel file you can filter by city, rating and visa route.", price: "$5", set: "uk" }
    : /^\/canada-lmia-employers-(?!excel)/.test(path) ? { href: "/canada-lmia-employers-excel", text: "All 26,428 Canada LMIA employers in one Excel file you can filter by province, city and occupation.", price: "$4", set: "ca" } : null;
  if (!P || document.querySelector(".xl-bar")) return;
  // Above "Common questions" ("How to use this list" was taken off these pages on 19 Dec 2026).
  var h = [].filter.call(document.querySelectorAll("main h2"), function (x) { var t = x.textContent.trim(); return t === "Common questions" || t === "How to use this list"; })[0];
  if (!h) return;
  h = h.closest("details.faq-tab") || h;
  var bar = document.createElement("div"); bar.className = "xl-bar";
  bar.style.cssText = "margin:26px 0;padding:18px 20px;border-radius:16px;background:#050b3f;color:#fff;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between";
  var p = document.createElement("p"); p.style.cssText = "margin:0;flex:1 1 260px;line-height:1.5;color:#fff"; p.textContent = P.text;
  var a = document.createElement("a"); a.href = P.href; a.textContent = "Get the full list in Excel · " + P.price;
  a.style.cssText = "display:inline-block;background:#ffc93c;color:#050b3f;font-weight:800;text-decoration:none;padding:13px 20px;border-radius:12px;white-space:nowrap";
  a.addEventListener("click", function () { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "excel-cta/" + P.set + "/page", title: "Excel list: opened from a list page", event: true }); } catch (e) {} });
  bar.appendChild(p); bar.appendChild(a);
  h.parentNode.insertBefore(bar, h);
})();
