// U Hirable site stats: counts page views, where visitors came from, what they click and how long a page stays open in front of them.
// Sends small counts to worker/sitestats.js (/api/site/t); the owner sees them on site-stats.html. No cookies, no personal data.
// The owner's own browser is not counted (the review pages set localStorage "uh_owner").
(() => {
  // The "Found what you need?" card (askq.js): not for the owner's browser, unless the address has ?askq=1 to check it.
  try {
    if (localStorage.getItem("uh_owner") !== "1" || /[?&]askq=1/.test(location.search)) {
      const q = document.createElement("script"); q.src = "/askq.js?v=4"; q.defer = true; document.head.appendChild(q);
    }
  } catch (e) {}
  // "Weekly jobs in your inbox" sign-up (subscribe.js): one form per page, for everyone.
  try { const w = document.createElement("script"); w.src = "/subscribe.js?v=3"; w.defer = true; document.head.appendChild(w); } catch (e) {}
  try { if (localStorage.getItem("uh_owner") === "1") return; } catch (e) {}
  if (navigator.webdriver) return;

  const send = (data) => {
    try {
      const body = JSON.stringify(data);
      if (!(navigator.sendBeacon && navigator.sendBeacon("/api/site/t", body)))
        fetch("/api/site/t", { method: "POST", body, keepalive: true }).catch(() => {});
    } catch (e) {}
  };
  const page = location.pathname;
  const host = (h) => String(h || "").toLowerCase().replace(/^www\./, "");
  const own = (h) => { h = host(h); return h === host(location.hostname) || h === "uhirable.com" || h === "uhirable.github.io"; };

  // Where the visit came from: worked out once, on the first page of the visit.
  const SOURCES = [
    [/chatgpt|openai/, "ChatGPT"], [/perplexity/, "Perplexity"], [/claude\.ai|anthropic/, "Claude"], [/gemini\.google|bard\.google/, "Gemini"],
    [/copilot|bing\.com\/chat/, "Copilot"], [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com/, "Bing"], [/duckduckgo/, "DuckDuckGo"],
    [/yahoo\./, "Yahoo"], [/yandex/, "Yandex"], [/linkedin|lnkd\.in/, "LinkedIn"], [/whatsapp|wa\.me/, "WhatsApp"],
    [/facebook|fb\.com|fb\.me/, "Facebook"], [/instagram/, "Instagram"], [/(^|\.)t\.co$|twitter|(^|\.)x\.com/, "X"],
    [/telegram|t\.me/, "Telegram"], [/reddit/, "Reddit"], [/youtube|youtu\.be/, "YouTube"], [/tiktok/, "TikTok"],
  ];
  const named = (t) => { for (const [re, n] of SOURCES) if (re.test(t)) return n; return ""; };
  let land = false, src = "";
  try {
    if (!sessionStorage.getItem("uh_v")) {
      sessionStorage.setItem("uh_v", "1");
      let ref = ""; try { ref = host(new URL(document.referrer).hostname); } catch (e) {}
      if (!ref || !own(ref)) {
        land = true;
        const utm = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
        src = named(ref) || named(utm) || ref || (utm ? utm.slice(0, 40) : "") || "Direct";
      }
    }
  } catch (e) {}
  send({ e: "pv", p: page, land, src });

  // Clicks worth knowing: links to other sites (WhatJobs, partner offers, programs), Apply buttons, downloads, email, Post a Job.
  const BRANDS = [
    [/whatjobs/, "WhatJobs"], [/careerjet/, "Careerjet"], [/jooble/, "Jooble"], [/cal\.com|refer\.cal/, "Cal.com"],
    [/sharegoogleworkspace|workspace\.google|google\.com\/workspace/, "Google Workspace"], [/remotive/, "Remotive"], [/vanhack/, "VanHack"],
    [/hackajob/, "hackajob"], [/mercor/, "Mercor"], [/terac/, "Terac"], [/clickworker/, "Clickworker"], [/paraform/, "Paraform"],
    [/reflik/, "Reflik"], [/ironbase/, "IronBase"], [/manatal/, "Manatal"], [/whatsapp\.com\/channel/, "WhatsApp Channel"],
    [/wa\.me|whatsapp/, "WhatsApp"], [/linkedin|lnkd\.in/, "LinkedIn"], [/adzuna/, "Adzuna"], [/uber/, "Uber"], [/bamboohr/, "BambooHR"],
    [/remofirst/, "RemoFirst"], [/workable/, "Workable"], [/zoho/, "Zoho"],
  ];
  document.addEventListener("click", (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (!href || href === "#" || href.startsWith("javascript:")) return;
    let label = "";
    if (href.startsWith("mailto:")) label = "Email link";
    else if (href.startsWith("tel:")) label = "Phone link";
    else {
      let u; try { u = new URL(a.href, location.href); } catch (e) { return; }
      const file = (u.pathname.split("/").pop() || "").toLowerCase();
      if (a.hasAttribute("download") || /\.(pdf|docx?|pptx?|xlsx?|zip|png|jpe?g)$/.test(file)) label = "Download: " + (a.getAttribute("download") || file || "file");
      else if (u.protocol === "blob:" || u.protocol === "data:") label = "Download: " + (a.getAttribute("download") || "file");
      else if (!own(u.hostname)) { const h = host(u.hostname); label = named2(h + u.pathname) || h; }
      else if (/post-a-job/.test(u.pathname)) label = "Post a Job";
      else if (a.closest("#visa-strip")) label = "Visa strip: " + a.textContent.replace(/\s+/g, " ").trim();
      else if (a.closest(".vj-cs")) label = "Visa next step: " + a.textContent.replace(/\s+/g, " ").trim();
      // The Experts section (/experts-stats): the buttons that show interest from clients and from experts.
      else if ((/ask-someone-living-there/.test(u.pathname) && u.hash === "#join") || (/\/experts(\.html)?$/.test(u.pathname) && u.hash === "#local")) label = "XP Become a Local Expert";
      else if (/get-immigration-clients/.test(u.pathname)) label = "XP Get listed (consultants)";
      else if ((/immigration-experts/.test(u.pathname) && u.hash === "#join") || (/\/experts(\.html)?$/.test(u.pathname) && u.hash === "#consultant")) label = "XP Get listed (consultants)";
      else if (/talk-to-someone-living-in-/.test(u.pathname)) label = "XP See locals for a country";
      else if (/immigration-(consultants|lawyers|solicitors)-/.test(u.pathname)) label = "XP See consultants for a country";
      // The paid Excel lists (/excel-stats): which button led to the Excel page, and the download after payment.
      else if (/\/(uk-visa-sponsors|canada-lmia-employers|us-h1b-sponsors|australia-labour-agreements)-excel(\.html)?$/.test(u.pathname)) label = "XL " + (a.dataset.xl === "badge" ? "Badge" : a.dataset.xl === "more" ? "Show more" : a.closest(".sp-paid") ? "Search page bar" : a.closest(".xl-bar") ? "List page bar" : "Other link") + " (" + (/canada/.test(u.pathname) ? "Canada" : /us-h1b/.test(u.pathname) ? "US" : /australia/.test(u.pathname) ? "Australia" : "UK") + ")";
      else if (u.pathname === "/api/excel/file") label = "XL Download the file";
      else return;
    }
    if (a.classList.contains("xp-book")) label = "XP Book a session with an expert";
    if (a.classList.contains("apply-btn")) label = "Apply → " + label;
    send({ e: "clk", p: page, k: label.slice(0, 80) });
  }, true);
  // "Pay and download" on a paid Excel list page (a form button, not a link).
  document.addEventListener("submit", (ev) => {
    const f = ev.target;
    if (!f || !f.getAttribute || f.getAttribute("action") !== "/api/excel/buy") return;
    const p = (f.querySelector('[name="p"]') || {}).value;
    send({ e: "clk", p: page, k: "XL Pay and download (" + ({ uk: "UK", ca: "Canada", us: "US", au: "Australia" }[p] || "UK") + ")" });
  }, true);
  // Starting to fill in the join form of the Experts section.
  document.addEventListener("focusin", (ev) => {
    const f = ev.target && ev.target.closest ? ev.target.closest("#xp-form, form.xp-form, #join form") : null;
    if (!f || f.dataset.xpStarted) return;
    f.dataset.xpStarted = "1";
    send({ e: "clk", p: page, k: "XP Started the join form" });
  });
  function named2(t) { for (const [re, n] of BRANDS) if (re.test(t)) return n; return ""; }

  // Time on the page: only while the page is in front of the visitor.
  let shown = document.visibilityState === "visible" ? Date.now() : 0, kept = 0, first = true;
  const flush = () => {
    if (shown) { kept += Date.now() - shown; shown = 0; }
    const s = Math.round(kept / 1000);
    if (s >= 1) { send({ e: "tm", p: page, s: Math.min(s, 1800), first }); first = false; kept = 0; }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
    else shown = Date.now();
  });
  window.addEventListener("pagehide", flush);
})();
