// U Hirable: a floating card for certified translations (Translayte) on the visa sponsor pages (19 Dec 2026).
// Loaded by visajobs.js (not on the UAE pages). Desktop: a card on the right that stays in view while the visitor
// scrolls. Phone: a small bar at the bottom that appears after some scrolling. Both can be closed for the session.
(() => {
  if (document.querySelector(".trf")) return;
  try { if (sessionStorage.getItem("trf-closed")) return; } catch (e) {}
  const LINK = "https://translayte.com/certified-translations?ref=293028";
  const count = (p, t) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: p, title: t, event: true }); } catch (e) {} };
  const css = document.createElement("style");
  css.textContent = `.trf{box-sizing:border-box;font-family:inherit}.trf a{text-decoration:none}
.trf-x{position:absolute;top:8px;right:10px;border:0;background:none;font-size:1.35rem;line-height:1;cursor:pointer;color:inherit;opacity:.6;padding:4px}
.trf-x:hover{opacity:1}.trf-go{background:#ffcc33;color:#050b3f!important;font-weight:800;border-radius:999px;text-align:center}
@media (min-width:1100px){
body.has-trf .page-body .container{max-width:min(1160px,calc(100vw - 440px));margin-left:max(24px,calc((100vw - 1160px - 390px) / 2));margin-right:auto}
.trf{position:fixed;right:24px;top:110px;width:336px;z-index:40;background:#fff;color:#050b3f;border:1.5px solid #c9d3ff;border-radius:20px;padding:28px 24px 22px;box-shadow:0 26px 46px -24px rgba(1,18,255,.6);display:flex;flex-direction:column;gap:12px}
.trf small{font-weight:800;font-size:.76rem;letter-spacing:.13em;text-transform:uppercase;color:#0112ff}
.trf b{font-size:1.32rem;line-height:1.28;padding-right:14px}.trf p{margin:0;font-size:.98rem;line-height:1.55;opacity:.85}
.trf-go{padding:15px 16px;font-size:1rem;margin-top:6px}.trf-more{color:#0112ff!important;font-weight:700;font-size:.92rem;text-align:center;padding:4px}}
@media (max-width:1099px){
.trf{position:fixed;left:10px;right:10px;bottom:10px;z-index:45;background:#050b3f;color:#fff;border-radius:18px;padding:14px 42px 14px 16px;display:flex;align-items:center;gap:10px;box-shadow:0 12px 30px rgba(5,11,63,.4);transform:translateY(150%);transition:transform .3s}
.trf.on{transform:none}.trf small,.trf p,.trf-more{display:none}.trf b{font-size:.95rem;line-height:1.3;flex:1}
.trf-go{padding:11px 16px;font-size:.88rem;white-space:nowrap}.trf-x{top:50%;transform:translateY(-50%);color:#fff}}`;
  document.head.appendChild(css);
  const el = document.createElement("aside");
  el.className = "trf"; el.setAttribute("aria-label", "Certified translations for your visa");
  el.innerHTML = `<button class="trf-x" type="button" aria-label="Close">&times;</button><small>Before you apply</small>
<b>Get your documents translated for the visa</b>
<p>Visa offices ask for a certified translation of your degree, transcripts, birth and police certificates.</p>
<a class="trf-go" href="${LINK}" target="_blank" rel="sponsored noopener noreferrer">Order a translation &rarr;</a>
<a class="trf-more" href="/certified-translation-for-visa">What it must include</a>`;
  document.body.appendChild(el); document.body.classList.add("has-trf");
  const show = () => { if (window.scrollY > 450) { el.classList.add("on"); removeEventListener("scroll", show); } };
  addEventListener("scroll", show, { passive: true }); show();
  el.querySelector(".trf-x").addEventListener("click", () => {
    el.remove(); document.body.classList.remove("has-trf");
    try { sessionStorage.setItem("trf-closed", "1"); } catch (e) {}
  });
  el.querySelector(".trf-go").addEventListener("click", () => count("translation-float/translayte.com", "Floating card: order a certified translation"));
  el.querySelector(".trf-more").addEventListener("click", () => count("translation-float/guide", "Floating card: translation guide"));
})();
