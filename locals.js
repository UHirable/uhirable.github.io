// "Talk to a licensed immigration consultant" box, under the live jobs on pages that fix a country (<section id="cv-jobs" data-cc="ca">).
// Loaded by cvjobs.js. Shown only for the 7 countries U Hirable lists consultants for; it links to that country's page.
// (Until 5 Dec 2026 this box asked for "someone who lives there"; people living abroad are no longer listed.)
(() => {
  const box = document.getElementById("cv-jobs");
  if (!box || !box.dataset.cc || document.getElementById("lx")) return;
  const cc = box.dataset.cc;
  // Country pages for consultants (tools/build_expert_country_pages.py).
  const CONS = {
    ca: ["immigration-consultants-canada", "Canada", "consultant", "RCIC, licensed by the CICC"],
    uk: ["immigration-consultants-uk", "the UK", "adviser", "registered with the IAA"],
    us: ["immigration-consultants-usa", "the USA", "attorney", "licensed attorney or DOJ accredited"],
    au: ["immigration-consultants-australia", "Australia", "migration agent", "registered with OMARA (MARA)"],
    nz: ["immigration-consultants-new-zealand", "New Zealand", "adviser", "licensed by the IAA"],
    de: ["immigration-lawyers-germany", "Germany", "lawyer", "admitted Rechtsanwalt"],
    ie: ["immigration-solicitors-ireland", "Ireland", "solicitor", "with a Law Society practising certificate"],
  };
  const c = CONS[cc]; if (!c) return;
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };

  if (!document.getElementById("lx-css")) {
    const st = document.createElement("style"); st.id = "lx-css";
    st.textContent = `.lx{margin:28px auto 8px;max-width:1100px;border-radius:18px;padding:22px 24px;background:linear-gradient(135deg,#0112ff,#3b6bff);color:#fff;box-shadow:0 10px 28px rgba(1,18,255,.10);display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.lx h3{margin:0 0 6px;font-size:1.18rem;line-height:1.3;color:#fff}.lx p{margin:0;line-height:1.55;color:#e6ebff;max-width:640px}
.lx .tag{display:inline-block;font-size:.78rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px;opacity:.9}
.lx .gold{display:inline-block;background:#ffd34d;color:#0b1240;border-radius:11px;padding:12px 18px;font-weight:800;text-decoration:none;white-space:nowrap}
@media (max-width:760px){.lx{margin:22px 14px 6px}}`;
    document.head.appendChild(st);
  }
  const wrap = document.createElement("section");
  wrap.className = "lx"; wrap.id = "lx"; wrap.setAttribute("aria-label", "Talk to a licensed immigration " + c[2]);
  wrap.innerHTML = `<div><span class="tag">Visa questions for ${c[1]}?</span><h3>Book a session with a licensed immigration ${c[2]}</h3>
    <p>Every ${c[2]} on U Hirable is ${c[3]}, checked on the official register. You book and pay them directly on their own booking page.</p></div>
    <a class="gold" id="lx-go" href="${c[0]}.html">See licensed ${c[2]}s</a>`;
  box.after(wrap);
  wrap.querySelector("#lx-go").addEventListener("click", () => count("consultant-box/" + cc, "Consultant box click: " + cc));
})();
