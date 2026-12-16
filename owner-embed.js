// U Hirable owner pages inside the one admin page (/amel/admin, added 16 Dec 2026).
// On each owner page (site stats, job posts review, the click pages, Excel, experts, backup):
// - opened on its own, the page sends the browser to /amel/admin on the same tab;
// - opened inside /amel/admin, it hides its own row of links (the admin page has the links on top), takes the password
//   the owner typed once on the admin page and opens itself, and tells the admin page whether the password worked.
// The password is passed only between the two pages in the same browser tab; it is never saved in the browser.
(() => {
  const TABS = { "/site-stats": "site", "/jobs-admin": "jobs", "/job-stats": "jobclicks", "/whatjobs-stats": "whatjobs", "/referral-stats": "referrals",
    "/excel-stats": "excelstats", "/excel-admin": "excelfiles", "/experts-stats": "expertsstats", "/experts-admin": "expertsreview", "/ask-stats": "found", "/backup": "backup" };
  const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  const tab = TABS[path];
  let inside = false;
  try { inside = window.parent !== window && window.parent.location.pathname.replace(/\/$/, "") === "/amel/admin"; } catch (e) {}
  if (!inside) { if (tab) location.replace("/amel/admin#" + tab + (location.hash ? "-" + location.hash.slice(1) : "")); return; }

  const st = document.createElement("style");
  st.textContent = "p.sub{display:none!important}.wrap{padding-top:14px!important}";
  document.head.appendChild(st);
  const up = (m) => { try { window.parent.postMessage(Object.assign({ uhAdmin: 1, tab: tab || "" }, m), location.origin); } catch (e) {} };
  const $ = (s) => document.querySelector(s);

  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data || !e.data.uhAdminPw) return;
    const pw = $("#pw"), go = $("#go");
    if (!pw || !go) return;
    pw.value = e.data.uhAdminPw;
    if (tab === "backup") { up({ ok: true }); return; } // the backup page downloads a file when its button is pressed, so it waits for the owner
    const err = $("#err"), login = $("#login");
    go.click();
    const t0 = Date.now();
    const watch = setInterval(() => {
      if (login && login.hidden) { clearInterval(watch); up({ ok: true }); }
      else if (err && !err.hidden && err.textContent.trim()) { clearInterval(watch); up({ ok: false, error: err.textContent.trim() }); }
      else if (Date.now() - t0 > 20000) { clearInterval(watch); up({ ok: true }); }
    }, 150);
  });
  up({ ready: true });
})();
