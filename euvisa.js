// U Hirable: "Jobs with visa sponsorship in Germany and Europe" (20 Dec 2026, Amel's go).
// Live jobs whose employer offers visa sponsorship, from Arbeitnow's free public API through /api/visa-jobs-eu
// (worker/euvisa.js). Shown on /visa-sponsorship-jobs and the Germany, Netherlands, Denmark and Finland pages.
// Every card opens the job on arbeitnow.com, and the box credits Arbeitnow (its API asks for attribution).
// Under the cards: more job boards with visa sponsorship: Make it in Germany (official) and Relocate.me (tech), plus Tarve (UK)
// on /visa-sponsorship-jobs only (UK sponsor pages keep their WhatJobs live jobs box, which pays).
(() => {
  if (document.getElementById("euvj")) return;
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SHOW = 9;
  const css = document.createElement("style");
  css.textContent = `#euvj{margin:30px 0;padding:24px 22px 20px;border-radius:22px;background:linear-gradient(160deg,#f4f6ff,#eef2ff);border:1.5px solid #d6ddff}
#euvj .eh{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 14px;margin:0 0 6px}
#euvj h2{margin:0;font-size:1.35rem;color:#050b3f}#euvj .es{margin:0 0 16px;color:#3b4270;font-size:.93rem}
#euvj .ebadge{font-size:.78rem;font-weight:800;color:#0f6e56;background:#e1f5ee;border-radius:999px;padding:4px 11px;white-space:nowrap}
#euvj .eg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#euvj .ec{display:flex;flex-direction:column;gap:6px;background:#fff;border:1.5px solid #e1e6ff;border-radius:16px;padding:14px 15px;text-decoration:none;color:#050b3f;transition:border-color .15s,transform .15s}
#euvj .ec:hover{border-color:#0112ff;transform:translateY(-2px)}
#euvj .ec b{font-size:.98rem;line-height:1.3}#euvj .ec span{font-size:.85rem;color:#4a5178}
#euvj .ec em{font-style:normal;font-size:.74rem;font-weight:800;color:#0f6e56;background:#e1f5ee;border-radius:999px;padding:2px 9px;align-self:flex-start}
#euvj .ef{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:16px 0 0;font-size:.86rem;color:#3b4270}
#euvj .ef a{font-weight:800;color:#0112ff;text-decoration:none;background:#fff;border:1.5px solid #d6ddff;border-radius:999px;padding:6px 13px}
#euvj .ef a.m{background:#0112ff;color:#fff;border-color:#0112ff}
#euvj .ecr{margin:10px 0 0;font-size:.78rem;color:#6b7194}
@media (max-width:860px){#euvj .eg{grid-template-columns:1fr 1fr}}@media (max-width:560px){#euvj{padding:20px 15px 16px}#euvj .eg{grid-template-columns:1fr}#euvj .ec:nth-child(n+5){display:none}}`;
  document.head.appendChild(css);

  const box = document.createElement("section");
  box.id = "euvj"; box.setAttribute("aria-label", "Jobs with visa sponsorship in Germany and Europe");
  box.innerHTML = `<div class="eh"><h2>Jobs with visa sponsorship in Germany and Europe</h2></div>
<p class="es">Live jobs where the employer offers visa sponsorship, most of them in Germany and in English. Updated every hour.</p>
<div class="eg"><span class="ec"><b>Loading jobs…</b></span></div>
<p class="ef"><span>More job boards for visa sponsorship:</span><a href="https://www.make-it-in-germany.com/en/working-in-germany/job-listings" target="_blank" rel="noopener">Make it in Germany (official)</a>${location.pathname.startsWith("/visa-sponsorship-jobs") ? '<a href="https://tarve.co.uk/jobs" target="_blank" rel="noopener">Tarve (UK)</a>' : ""}<a href="https://relocate.me/international-jobs" target="_blank" rel="noopener">Relocate.me (tech)</a></p>
<p class="ecr">Jobs from <a href="https://www.arbeitnow.com/visa-sponsorship-jobs" target="_blank" rel="noopener">Arbeitnow</a>.</p>`;

  // Where it goes: on /visa-sponsorship-jobs right under the job list; elsewhere above the live jobs box, or at the
  // end of the page's main text.
  const list = document.getElementById("jobs-list");
  const live = document.getElementById("cv-jobs");
  const main = document.querySelector(".page-body .container .gd") || document.querySelector(".page-body .container");
  if (list && list.parentNode) { const after = list.nextElementSibling && list.nextElementSibling.querySelector && list.nextElementSibling.querySelector('a[href="/jobs"]') ? list.nextElementSibling : list; after.after(box); }
  else if (live) live.before(box);
  else if (main) main.append(box);
  else return;

  const grid = box.querySelector(".eg");
  fetch("/api/visa-jobs-eu").then((r) => r.json()).then((d) => {
    const jobs = (d && d.jobs) || [];
    if (!jobs.length) { box.remove(); return; }
    grid.innerHTML = jobs.slice(0, SHOW).map((j) => `<a class="ec" href="${esc(j.u)}" target="_blank" rel="noopener" data-eu="1"><em>Visa sponsorship</em><b>${esc(j.t)}</b><span>${esc(j.c)}${j.l ? " · " + esc(j.l) : ""}${j.r ? " · Remote" : ""}</span></a>`).join("");
    const more = document.createElement("a"); more.className = "m"; more.href = "https://www.arbeitnow.com/visa-sponsorship-jobs"; more.target = "_blank"; more.rel = "noopener";
    more.textContent = "See all " + jobs.length + "+ jobs →";
    box.querySelector(".ef").prepend(more);
  }).catch(() => box.remove());
})();
