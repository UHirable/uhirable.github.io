// Country pages of the Experts section (talk-to-someone-living-in-*.html, immigration-consultants-*.html):
// lists the live experts for this page's kind and country, and on the locals pages the cities visitors asked for this week.
// Data: /api/experts and /api/site/demand. Clients pay the expert directly; U Hirable holds no money.
(() => {
  const box = document.getElementById("xpc"); if (!box) return;
  const kind = box.dataset.kind, cc = box.dataset.cc, xcc = box.dataset.xcc || cc, name = box.dataset.name || "";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const card = (x) => `<article class="xp-card ${x.kind === "local" ? "loc" : ""}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p><p class="xp-role">${esc(x.kind === "consultant" ? (x.license || "Licensed consultant") : x.role)}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>${x.kind === "consultant" ? "License checked on the official register" : "Verified: lives and works there"}</span>
    <div class="xp-chips"><span class="xp-chip c">${esc(x.countries)}</span><span class="xp-chip">${x.years} ${x.years === 1 ? "year" : "years"}${x.kind === "local" ? " there" : ""}</span>${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    <p class="xp-bio">${esc(x.bio)}</p>
    <p class="xp-price">$${x.price} <small>per session · paid to them directly</small></p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-n="${esc(x.name)}">Book a session</a></article>`;

  fetch("/api/experts").then((r) => r.json()).then((d) => {
    const mine = (d.experts || []).filter((x) => x.kind === kind && [cc, xcc].includes(String(x.cc || "").toLowerCase()));
    if (!mine.length) return;
    document.getElementById("xpc-list").innerHTML = mine.map(card).join("");
    const e = document.getElementById("xpc-empty"); if (e) e.hidden = true;
    // Tell search engines who is listed here.
    const ld = document.createElement("script"); ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: document.title, itemListElement: mine.map((x, i) => ({ "@type": "ListItem", position: i + 1,
      item: { "@type": "Person", name: x.name, jobTitle: x.kind === "consultant" ? "Licensed immigration consultant" : x.role, knowsLanguage: x.languages, description: x.bio } })) });
    document.head.appendChild(ld);
  }).catch(() => {});

  box.addEventListener("click", (e) => { const a = e.target.closest("a.xp-book"); if (a) count("expert-book/" + kind + "/" + cc, "Expert booking click: " + a.dataset.n); });

  const dem = document.getElementById("xpc-dem");
  if (dem) fetch("/api/site/demand", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.json()).then((d) => {
    const c = (d.cities || []).filter((x) => x.cc === cc);
    if (!c.length) return;
    dem.hidden = false;
    dem.textContent = "Asked for this week in " + name + ": " + c.map((x) => x.city + " (" + x.n + ")").join(", ") + ".";
  }).catch(() => {});
})();
