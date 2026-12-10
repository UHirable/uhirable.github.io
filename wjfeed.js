/* U Hirable — WhatJobs jobs as normal job cards.
   Uses the WhatJobs job-injector endpoint (JSONP, works from the browser) with our publisher codes,
   so every click stays tracked to U Hirable.
   UHWJF.has(cc) -> bool
   UHWJF.fetch(cc, keyword, location, page) -> Promise<{ jobs: [...], hasMore: bool }> */
(function () {
  "use strict";
  var CFG = {
    us: { pub: "7703", loc: "United States" }, // www.whatjobs.com (US jobs), added Nov 26, 2026
    au: { pub: "7801", loc: "Australia" },     // au.whatjobs.com, added Nov 28, 2026
    nz: { pub: "7802", loc: "New Zealand" },   // nz.whatjobs.com, added Nov 28, 2026
    ng: { pub: "7705", loc: "Nigeria" },       // en-ng.whatjobs.com, added Nov 26, 2026
    ma: { pub: "7704", loc: "Morocco" },       // ma.whatjobs.com, added Nov 26, 2026
    eg: { pub: "7501", loc: "Egypt" },
    bh: { pub: "7509", loc: "Bahrain" },
    kw: { pub: "7508", loc: "Kuwait" },
    uk: { pub: "7502", loc: "UK" },
    ca: { pub: "7503", loc: "Canada" },
    de: { pub: "7505", loc: "Germany" },
    ae: { pub: "7595", loc: "United Arab Emirates" },
    in: { pub: "7596", loc: "India" },
    pk: { pub: "7597", loc: "Pakistan" },
    ph: { pub: "7598", loc: "Philippines" },
    id: { pub: "7599", loc: "Indonesia" },
    za: { pub: "7600", loc: "South Africa" },
    es: { pub: "7601", loc: "Spain" },
    br: { pub: "7602", loc: "Brazil" },
    ke: { pub: "7603", loc: "Kenya" },
    be: { pub: "7604", loc: "Belgium" },
    ar: { pub: "7605", loc: "Argentina" },
    pt: { pub: "7607", loc: "Portugal" },
    mx: { pub: "7610", loc: "Mexico" },
    fr: { pub: "7611", loc: "France" },
    nl: { pub: "7612", loc: "Netherlands" },
    ug: { pub: "7615", loc: "Uganda" },
    gr: { pub: "7504", loc: "Greece" },
    cn: { pub: "7609", loc: "China" },
    sa: { pub: "7506", loc: "Saudi Arabia" },  // returns jobs since Dec 10, 2026
    qa: { pub: "7507", loc: "Qatar" },
    lk: { pub: "7614", loc: "Sri Lanka" },       // returns jobs since Dec 9, 2026 (was empty on Nov 12)
    ie: { pub: "7912", loc: "Ireland" },     // registered Dec 6, activated by WhatJobs Dec 9, 2026
    sg: { pub: "7913", loc: "Singapore" },
    my: { pub: "7914", loc: "Malaysia" },
    hk: { pub: "7915", loc: "Hong Kong" },
    it: { pub: "7916", loc: "Italy" },
    om: { pub: "7616", loc: "", label: "Oman" } // this feed returns nothing when the country name is sent as location
    // No jobs yet (checked Nov 12, 2026): ua 7608, jp 7613, bd 7617; ru 7606 has 1 job
    // Checked Dec 10, 2026: th 7917 has no jobs, vn 7918 has 6
  };
  var API = "https://api.whatjobs.com/api/v1/jobinjector.js";
  var pending = {};

  // The endpoint answers by calling window.pnpJobbox.jobsCallback(elementId, html).
  var prev = window.pnpJobbox && window.pnpJobbox.jobsCallback;
  window.pnpJobbox = window.pnpJobbox || {};
  window.pnpJobbox.jobsCallback = function (el, html) {
    if (pending[el]) { var f = pending[el]; delete pending[el]; f(html); }
    else if (typeof prev === "function") prev(el, html);
  };

  function parse(html, locLabel) {
    var d = document.createElement("div");
    d.innerHTML = html || "";
    var jobs = [];
    var nodes = d.querySelectorAll(".pnp-job");
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i].querySelector("a[href]");
      if (!a) continue;
      var title = a.textContent.replace(/\s+/g, " ").trim();
      if (title.length < 3) continue;
      var span = nodes[i].querySelector("span");
      jobs.push({
        title: title.replace(/\s*\.\.\.$/, "…"),
        company: "",
        location: locLabel,
        salary: "",
        snippet: span ? span.textContent.replace(/\s+/g, " ").trim() : "",
        link: a.getAttribute("href"),
        type: "",
        updated: "",
        source: "whatjobs"
      });
    }
    return { jobs: jobs, hasMore: jobs.length > 0 && !!d.querySelector(".pnp-pagination .next") };
  }

  function fetchJobs(cc, kw, loc, page) {
    var c = CFG[cc];
    if (!c) return Promise.resolve({ jobs: [], hasMore: false });
    var where = loc || c.loc, label = where || c.label || "";
    return new Promise(function (resolve) {
      var id = "uhwj" + Math.random().toString(36).slice(2);
      var done = false, s = document.createElement("script");
      var finish = function (r) { if (done) return; done = true; delete pending[id]; if (s.parentNode) s.parentNode.removeChild(s); resolve(r); };
      pending[id] = function (html) { finish(parse(html, where === "UK" ? "United Kingdom" : label)); };
      s.async = true;
      s.src = API + "?publisher=" + encodeURIComponent(c.pub) + "&el=" + id +
        (kw ? "&keyword=" + encodeURIComponent(kw) : "") +
        (where ? "&location=" + encodeURIComponent(where) : "") +
        "&limit=10&radius=25&size%5Btitle_chars%5D=120&size%5Bdesc_chars%5D=220" +
        (page > 1 ? "&page=" + page : "") +
        "&url=" + encodeURIComponent(location.href.split("#")[0]);
      s.onerror = function () { finish({ jobs: [], hasMore: false }); };
      setTimeout(function () { finish({ jobs: [], hasMore: false }); }, 9000);
      document.head.appendChild(s);
    });
  }

  window.UHWJF = { has: function (cc) { return !!CFG[cc]; }, fetch: fetchJobs };
})();
