// Pages for clients looking for a licensed immigration consultant: immigration-experts.html (every country, with a filter)
// and immigration-consultants-*.html (one country). Lists the live consultants from /api/experts.
// Clients book and pay the consultant directly on the consultant's own booking page; U Hirable holds no money.
(() => {
  const box = document.getElementById("xpc"); if (!box) return;
  const kind = box.dataset.kind || "consultant", cc = box.dataset.cc || "", xcc = box.dataset.xcc || cc;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const card = (x) => `<article class="xp-card" data-cc="${esc(String(x.cc || "").toLowerCase())}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p><p class="xp-role">${esc(x.license || "Licensed consultant")}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Licence checked on the official register</span>
    <div class="xp-chips"><span class="xp-chip c">${esc(x.countries)}</span>${x.years ? `<span class="xp-chip">${x.years} ${x.years === 1 ? "year" : "years"}</span>` : ""}${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    ${x.bio ? `<p class="xp-bio">${esc(x.bio)}</p>` : ""}
    <p class="xp-price">${x.price ? "$" + x.price + " <small>per session · paid to them on their booking page</small>" : "Free first session <small>· booked on their page</small>"}</p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-n="${esc(x.name)}">Book a session</a></article>`;

  const list = document.getElementById("xpc-list"), empty = document.getElementById("xpc-empty");
  let all = [];
  const show = (want) => {
    const mine = all.filter((x) => !want.length || want.includes(String(x.cc || "").toLowerCase()));
    list.innerHTML = mine.map(card).join("");
    if (empty) empty.hidden = mine.length > 0;
    return mine;
  };

  fetch("/api/experts").then((r) => r.json()).then((d) => {
    all = (d.experts || []).filter((x) => x.kind === kind);
    const mine = show(cc ? [cc, xcc] : []);
    if (!mine.length) return;
    // Tell search engines who is listed here.
    const ld = document.createElement("script"); ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: document.title, itemListElement: mine.map((x, i) => ({ "@type": "ListItem", position: i + 1,
      item: { "@type": "Person", name: x.name, jobTitle: "Licensed immigration consultant", knowsLanguage: x.languages } })) });
    document.head.appendChild(ld);
  }).catch(() => {});

  // The directory: filter by country.
  document.querySelectorAll(".xpd-chip").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".xpd-chip").forEach((x) => x.classList.toggle("on", x === b));
    show(b.dataset.cc ? [b.dataset.cc] : []);
    count("expert-filter/" + (b.dataset.cc || "all"), "Consultants filter: " + b.textContent);
  }));

  box.addEventListener("click", (e) => { const a = e.target.closest("a.xp-book"); if (a) count("expert-book/consultant/" + (cc || "all"), "Expert booking click: " + a.dataset.n); });
})();
