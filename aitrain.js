// U Hirable: "Live AI training jobs" on /get-paid-to-train-ai (20 Dec 2026, Amel's go).
// Jobs open to the visitor's country from OpenTrain AI's free public jobs API, through /api/ai-train-jobs (worker/aitrain.js).
// Placed under the platform cards (Begun, Mercor, micro1 keep the big spots). 6 cards on desktop, 3 on phones.
(() => {
  if (document.getElementById("aitj")) return;
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const css = document.createElement("style");
  css.textContent = `#aitj{margin:26px 0 30px;padding:24px 22px 20px;border-radius:22px;background:linear-gradient(160deg,#f4f6ff,#eef2ff);border:1.5px solid #d6ddff}
#aitj h2{margin:0 0 6px;font-size:1.35rem;color:#050b3f}#aitj .as{margin:0 0 16px;color:#3b4270;font-size:.93rem}
#aitj .ag{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#aitj .ac{display:flex;flex-direction:column;gap:7px;background:#fff;border:1.5px solid #e1e6ff;border-radius:16px;padding:14px 15px;text-decoration:none;color:#050b3f;transition:border-color .15s,transform .15s}
#aitj .ac:hover{border-color:#0112ff;transform:translateY(-2px)}
#aitj .ac em{font-style:normal;font-size:.8rem;font-weight:800;color:#0f6e56;background:#e1f5ee;border-radius:999px;padding:3px 10px;align-self:flex-start}
#aitj .ac b{font-size:.98rem;line-height:1.3}#aitj .ac span{font-size:.84rem;color:#4a5178}
#aitj .af{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:16px 0 0}
#aitj .af a{font-weight:800;color:#fff;background:#0112ff;text-decoration:none;border-radius:999px;padding:8px 15px;font-size:.88rem}
#aitj .af small{font-size:.78rem;color:#6b7194}
@media (max-width:860px){#aitj .ag{grid-template-columns:1fr 1fr}}
@media (max-width:560px){#aitj{padding:20px 15px 16px}#aitj .ag{grid-template-columns:1fr}#aitj .ac:nth-child(n+4){display:none}}`;
  document.head.appendChild(css);

  const box = document.createElement("section");
  box.id = "aitj"; box.setAttribute("aria-label", "Live AI training jobs");
  box.innerHTML = `<h2>Live AI training jobs open in your country</h2>
<p class="as">Paid remote work reviewing and improving AI, from OpenTrain AI. Free to apply. Updated every hour.</p>
<div class="ag"><span class="ac"><b>Loading jobs…</b></span></div>
<p class="af"><a href="https://www.opentrain.ai/jobs/data-annotation/?ch=public_api&amp;sub=uhirable" target="_blank" rel="noopener">See all AI training jobs &rarr;</a><small>Jobs from OpenTrain AI.</small></p>`;

  const faq = document.querySelector(".tai-faq");
  const partners = document.getElementById("partners");
  if (faq) faq.before(box); else if (partners) (partners.nextElementSibling || partners).after(box); else return;

  const grid = box.querySelector(".ag");
  fetch("/api/ai-train-jobs").then((r) => r.json()).then((d) => {
    const jobs = (d && d.jobs) || [];
    if (!jobs.length) { box.remove(); return; }
    grid.innerHTML = jobs.slice(0, 6).map((j) => `<a class="ac" href="${esc(j.u)}" target="_blank" rel="noopener"><em>${esc(j.p)}</em><b>${esc(j.t)}</b><span>Remote${j.pt ? " · Part-time" : ""}${j.ar ? " · Arabic" : ""}</span></a>`).join("");
  }).catch(() => box.remove());
})();
