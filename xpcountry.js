// Pages for clients looking for a licensed immigration consultant: /immigration-experts (every country, with a filter)
// and immigration-consultants-*.html (one country). Lists the live consultants from /api/experts.
// The listing is free for consultants. Clients contact and pay the consultant directly on the consultant's own website; U Hirable holds no money.
// The contact button first asks for the client's first name, last name and email (all required): two days later they get one review link (/review).
(() => {
  const box = document.getElementById("xpc"); if (!box) return;
  const kind = box.dataset.kind || "consultant", cc = box.dataset.cc || "", xcc = box.dataset.xcc || cc;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  // How each visa is shown on the cards (title case, 17 Dec 2026). The stored values stay as they are.
  const VT = {"Work visa with employer sponsorship": "Work Visa with Employer Sponsorship", "Skilled migration": "Skilled Migration", "Study visa": "Study Visa", "Family and partner visa": "Family and Partner Visa", "Permanent residence": "Permanent Residence", "Visa refusals and appeals": "Visa Refusals and Appeals"};
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const card = (x) => `<article class="xp-card" data-cc="${esc(String(x.cc || "").toLowerCase())}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p>${x.company ? `<p class="xp-firm">${esc(x.company)}</p>` : ""}<p class="xp-role">${esc(x.licenseBody || "Licensed consultant")}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Licence Checked</span>
    ${x.licenseNo ? `<p class="xp-lic">Licence no. ${esc(x.licenseNo)}</p>` : ""}
    <div class="xp-chips"><span class="xp-chip c">${esc(x.countries)}</span>${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    ${x.visas && x.visas.length ? `<p class="xp-sub">Helps with</p><div class="xp-chips xp-vis">${x.visas.map((v) => `<span class="xp-chip v">${esc(VT[v] || v)}</span>`).join("")}</div>` : ""}
    ${x.offshore === true ? `<p class="xp-off y">• Takes clients who are still outside ${esc(x.countries)}</p>` : x.offshore === false ? `<p class="xp-off">Only clients already in ${esc(x.countries)}</p>` : ""}
    ${x.rating ? `<p class="xp-stars" aria-label="Rated ${x.rating.avg} out of 5">${"★".repeat(Math.round(x.rating.avg))}${"☆".repeat(5 - Math.round(x.rating.avg))} <small>${x.rating.avg} · ${x.rating.n} ${x.rating.n === 1 ? "review" : "reviews"}</small></p>` : ""}
    <p class="xp-price">${x.firstFree ? "Free first consultation" + (x.priceText ? ` <small>· then ${esc(x.priceText)} per session</small>` : " <small>· on their own website</small>") : (x.priceText ? esc(x.priceText) + " <small>per session · paid to them directly</small>" : "Paid consultation <small>· price on their website</small>")}</p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-n="${esc(x.name)}" data-id="${esc(x.id)}">${x.firstFree ? "Book a free consultation" : "Book a consultation"}</a></article>`; // licence register links are for the owner's check on /experts-admin only (17 Dec 2026)

  const list = document.getElementById("xpc-list"), empty = document.getElementById("xpc-empty");
  let all = [], want = cc ? [cc, xcc] : [];
  // Filters above the cards (17 Dec 2026): language, free first consultation, and the kind of visa help.
  const F = { lang: "", free: false, help: "" };
  const langsOf = (x) => String(x.languages || "").split(/\s*,\s*/).map((l) => l.trim()).filter(Boolean);
  const bar = document.createElement("div"); bar.className = "xpf"; bar.hidden = true;
  const none = document.createElement("p"); none.className = "xpc-none"; none.hidden = true;
  none.innerHTML = 'No consultant matches these filters. <button type="button" data-xpf-clear>Clear the filters</button>';
  list.parentNode.insertBefore(bar, list); list.parentNode.insertBefore(none, list.nextSibling);
  const base = () => all.filter((x) => !want.length || want.includes(String(x.cc || "").toLowerCase()));
  const show = () => {
    const mine = base();
    const hit = mine.filter((x) => (!F.lang || langsOf(x).some((l) => l.toLowerCase() === F.lang.toLowerCase())) && (!F.free || x.firstFree) && (!F.help || (x.visas || []).includes(F.help)));
    list.innerHTML = hit.map(card).join("");
    if (empty) empty.hidden = mine.length > 0;
    none.hidden = !mine.length || hit.length > 0;
    return mine;
  };
  const drawBar = (mine) => {
    const langs = [...new Set(mine.flatMap(langsOf).map((l) => l.charAt(0).toUpperCase() + l.slice(1)))].sort();
    const helps = Object.keys(VT).filter((v) => mine.some((x) => (x.visas || []).includes(v)));
    bar.innerHTML = `<label class="xpf-f"><span>Language</span><select data-xpf="lang"><option value="">Any language</option>${langs.map((l) => `<option>${esc(l)}</option>`).join("")}</select></label>
      <label class="xpf-f"><span>Type of help</span><select data-xpf="help"><option value="">Any visa</option>${helps.map((v) => `<option value="${esc(v)}">${esc(VT[v])}</option>`).join("")}</select></label>
      <label class="xpf-c"><input type="checkbox" data-xpf="free"><span>Free first consultation</span></label>`;
    bar.hidden = !mine.length;
  };
  bar.addEventListener("change", (e) => { const k = e.target.dataset.xpf; if (!k) return; F[k] = k === "free" ? e.target.checked : e.target.value; show(); count("experts-filter/" + k, "Experts: filter used"); });
  none.addEventListener("click", (e) => { if (!e.target.closest("[data-xpf-clear]")) return; F.lang = ""; F.free = false; F.help = ""; bar.querySelectorAll("select").forEach((s) => { s.value = ""; }); bar.querySelector("input").checked = false; show(); });

  fetch("/api/experts").then((r) => r.json()).then((d) => {
    all = (d.experts || []).filter((x) => x.kind === kind);
    const mine = show(); drawBar(mine);
    if (!mine.length) return;
    // Tell search engines who is listed here.
    const ld = document.createElement("script"); ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: document.title, itemListElement: mine.map((x, i) => ({ "@type": "ListItem", position: i + 1,
      item: { "@type": "Person", name: x.name, jobTitle: "Licensed immigration consultant", knowsLanguage: x.languages, ...(x.company ? { worksFor: { "@type": "Organization", name: x.company } } : {}) } })) });
    document.head.appendChild(ld);
  }).catch(() => {});

  // ---- the contact button: ask for the name and email first, then open the consultant's own page ----
  const st = document.createElement("style");
  st.textContent = `.xp-lic{margin:8px 0 0;font-size:.88rem;color:#4a5060;line-height:1.5}.xp-lic a{color:#0112ff;font-weight:700}.xp-sub{margin:12px 0 6px;font-size:.85rem;font-weight:800;color:#111318}.xp-vis{margin-top:0}.xp-chip.v{background:#eef1ff;color:#0112ff;border-color:#cfd6ff}.xp-off{margin:12px 0 0;font-size:.92rem;font-weight:700;color:#111318;line-height:1.45}.xp-off.y{color:#0b7a43}
.xp-stars{color:#f5a400;font-size:1.05rem;letter-spacing:1px;margin:0 0 10px}.xp-stars small{color:#5b6290;font-size:.82rem;font-weight:700;letter-spacing:0}
.xpm{position:fixed;inset:0;z-index:9999;background:rgba(5,11,63,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.xpm[hidden]{display:none}.xpm-b{background:#fff;border-radius:18px;max-width:440px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.3);color:#0d1240}
.xpm-b h3{margin:0 0 6px;font-size:1.15rem}.xpm-b p{margin:0 0 14px;color:#4a4f80;line-height:1.55;font-size:.93rem}
.xpm-b input{display:block;width:100%;box-sizing:border-box;height:44px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;font:inherit;margin:0 0 12px}
.xpm-b .go{display:block;width:100%;height:46px;border:0;border-radius:11px;background:#0112ff;color:#fff;font:inherit;font-weight:800;cursor:pointer}
.xpm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.xpm-b .skip{display:block;margin:10px auto 0;background:none;border:0;color:#5b6290;font:inherit;font-weight:700;cursor:pointer;text-decoration:underline}
.xpf{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;background:#fff;border:1.5px solid #dde1ff;border-radius:16px;padding:14px 16px;margin:0 0 16px}.xpf[hidden]{display:none}
.xpf-f{display:flex;flex-direction:column;gap:4px;font-size:.82rem;font-weight:800;color:#111318;flex:1 1 200px}.xpf-f select{height:42px;border:1.5px solid #cfd4e2;border-radius:10px;padding:0 10px;font:inherit;font-weight:600;color:#0d1240;background:#fff}
.xpf .xpf-c{display:flex!important;flex-direction:row!important;gap:8px;align-items:center;height:42px;font-weight:700;font-size:.92rem;color:#0d1240;cursor:pointer}.xpf .xpf-c input{width:18px!important;height:18px!important;margin:0!important;flex:none;accent-color:#0112ff}
.xpc-none{margin:6px 0 0;color:#4a4f80;font-weight:600}.xpc-none[hidden]{display:none}.xpc-none button{border:0;background:none;color:#0112ff;font:inherit;font-weight:800;cursor:pointer;text-decoration:underline;padding:0}
.xpm-b .warn{background:#fdecec;color:#8f1414;border-radius:10px;padding:9px 12px;font-size:.84rem;margin:0 0 14px}.xpm-err{color:#a11919;font-size:.85rem;margin:-6px 0 10px}`;
  document.head.appendChild(st);
  const m = document.createElement("div"); m.className = "xpm"; m.hidden = true;
  m.innerHTML = `<div class="xpm-b" role="dialog" aria-modal="true" aria-labelledby="xpm-h"><h3 id="xpm-h">Before you continue</h3>
    <p>Enter your details to continue to <b id="xpm-n"></b>'s own page. We ask for these for quality purposes, and we may email you once to ask how it went.</p>
    <p class="warn"><b>You pay for advice only, directly to the consultant.</b> Never pay anyone for a job or a visa.</p>
    <input type="text" id="xpm-f" placeholder="Your first and last name" autocomplete="name" aria-label="Your first and last name" maxlength="80">
    <input type="email" id="xpm-e" placeholder="Email" autocomplete="email" aria-label="Email" maxlength="120"><input type="text" id="xpm-w" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
    <p class="xpm-err" id="xpm-err" hidden></p>
    <button type="button" class="go" id="xpm-go">Continue</button></div>`;
  document.body.appendChild(m);
  let target = null;
  const go = (url) => { m.hidden = true; window.open(url, "_blank", "noopener"); };
  m.addEventListener("click", (e) => { if (e.target === m) m.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") m.hidden = true; });
  document.getElementById("xpm-go").addEventListener("click", async () => {
    const v = (id) => document.getElementById(id).value.trim(), err = document.getElementById("xpm-err");
    const full = v("xpm-f").replace(/\s+/g, " "), email = v("xpm-e");
    const first = full.split(" ")[0], last = full.split(" ").slice(1).join(" ");
    const bad = (t) => { err.hidden = false; err.textContent = t; };
    if (full.length < 2) return bad("Enter your first and last name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad("Enter your email.");
    go(target.href);
    fetch("/api/experts/reviewreq", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: target.dataset.id, first, last, email, website: document.getElementById("xpm-w").value }) }).catch(() => {});
    count("expert-book-email", "Left an email for a review");
  });

  box.addEventListener("click", (e) => {
    const a = e.target.closest("a.xp-book"); if (!a) return;
    e.preventDefault(); target = a;
    count("expert-book/consultant/" + (cc || "all"), "Expert booking click: " + a.dataset.n);
    document.getElementById("xpm-n").textContent = a.dataset.n; document.getElementById("xpm-err").hidden = true;
    m.hidden = false; document.getElementById("xpm-f").focus();
  });
})();
