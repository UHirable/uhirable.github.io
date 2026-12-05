// Pages for clients looking for a licensed immigration consultant: immigration-experts.html (every country, with a filter)
// and immigration-consultants-*.html (one country). Lists the live consultants from /api/experts.
// Clients book and pay the consultant directly on the consultant's own booking page; U Hirable holds no money.
// "Book a session" first asks for the client's first name, last name and email (all required): two days later they get one review link (review.html).
(() => {
  const box = document.getElementById("xpc"); if (!box) return;
  const kind = box.dataset.kind || "consultant", cc = box.dataset.cc || "", xcc = box.dataset.xcc || cc;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const card = (x) => `<article class="xp-card" data-cc="${esc(String(x.cc || "").toLowerCase())}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p><p class="xp-role">${esc(x.license || "Licensed consultant")}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Licence Checked</span>
    <div class="xp-chips"><span class="xp-chip c">${esc(x.countries)}</span>${x.years ? `<span class="xp-chip">${x.years} ${x.years === 1 ? "year" : "years"}</span>` : ""}${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    ${x.rating ? `<p class="xp-stars" aria-label="Rated ${x.rating.avg} out of 5">${"★".repeat(Math.round(x.rating.avg))}${"☆".repeat(5 - Math.round(x.rating.avg))} <small>${x.rating.avg} · ${x.rating.n} ${x.rating.n === 1 ? "review" : "reviews"}</small></p>` : ""}
    ${x.bio ? `<p class="xp-bio">${esc(x.bio)}</p>` : ""}
    <p class="xp-price">${x.price ? "$" + x.price + " <small>per session · paid to them on their booking page</small>" : "Free first session <small>· booked on their page</small>"}</p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-n="${esc(x.name)}" data-id="${esc(x.id)}">Book a session</a></article>`;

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

  // ---- "Book a session": ask for an email first (optional), then open the consultant's own booking page ----
  const st = document.createElement("style");
  st.textContent = `.xp-stars{color:#f5a400;font-size:1.05rem;letter-spacing:1px;margin:0 0 10px}.xp-stars small{color:#5b6290;font-size:.82rem;font-weight:700;letter-spacing:0}
.xpm{position:fixed;inset:0;z-index:9999;background:rgba(5,11,63,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.xpm[hidden]{display:none}.xpm-b{background:#fff;border-radius:18px;max-width:440px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.3);color:#0d1240}
.xpm-b h3{margin:0 0 6px;font-size:1.15rem}.xpm-b p{margin:0 0 14px;color:#4a4f80;line-height:1.55;font-size:.93rem}
.xpm-b input{display:block;width:100%;box-sizing:border-box;height:44px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;font:inherit;margin:0 0 12px}
.xpm-b .go{display:block;width:100%;height:46px;border:0;border-radius:11px;background:#0112ff;color:#fff;font:inherit;font-weight:800;cursor:pointer}
.xpm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.xpm-b .skip{display:block;margin:10px auto 0;background:none;border:0;color:#5b6290;font:inherit;font-weight:700;cursor:pointer;text-decoration:underline}
.xpm-b .warn{background:#fdecec;color:#8f1414;border-radius:10px;padding:9px 12px;font-size:.84rem;margin:0 0 14px}.xpm-err{color:#a11919;font-size:.85rem;margin:-6px 0 10px}`;
  document.head.appendChild(st);
  const m = document.createElement("div"); m.className = "xpm"; m.hidden = true;
  m.innerHTML = `<div class="xpm-b" role="dialog" aria-modal="true" aria-labelledby="xpm-h"><h3 id="xpm-h">Before you book</h3>
    <p>Enter your details to continue to <b id="xpm-n"></b>'s booking page. After your session we send you one short link to rate it.</p>
    <p class="warn"><b>Pay only on the consultant's booking page.</b> Never send money any other way.</p>
    <div class="xpm-two"><input type="text" id="xpm-f" placeholder="First name" autocomplete="given-name" aria-label="First name" maxlength="40"><input type="text" id="xpm-l" placeholder="Last name" autocomplete="family-name" aria-label="Last name" maxlength="40"></div>
    <input type="email" id="xpm-e" placeholder="Email" autocomplete="email" aria-label="Email" maxlength="120"><input type="text" id="xpm-w" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
    <p class="xpm-err" id="xpm-err" hidden></p>
    <button type="button" class="go" id="xpm-go">Continue to booking</button></div>`;
  document.body.appendChild(m);
  let target = null;
  const go = (url) => { m.hidden = true; window.open(url, "_blank", "noopener"); };
  m.addEventListener("click", (e) => { if (e.target === m) m.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") m.hidden = true; });
  document.getElementById("xpm-go").addEventListener("click", async () => {
    const v = (id) => document.getElementById(id).value.trim(), err = document.getElementById("xpm-err");
    const first = v("xpm-f"), last = v("xpm-l"), email = v("xpm-e");
    const bad = (t) => { err.hidden = false; err.textContent = t; };
    if (first.length < 2) return bad("Enter your first name.");
    if (last.length < 2) return bad("Enter your last name.");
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
