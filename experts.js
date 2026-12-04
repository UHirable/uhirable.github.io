// U Hirable Experts pages (immigration-experts.html, ask-someone-living-there.html): draws the verified
// cards for this page's kind (body data-xp), runs the join form and the status check.
// Data: /api/experts (worker/experts.js). Clients pay the expert directly; U Hirable holds no money.
(() => {
  const $ = (s) => document.querySelector(s);
  const PK = document.body.dataset.xp || "";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const SITE_KEY = "0x4AAAAAAGIpG5SuSLHIIrse"; // Turnstile site key (public)

  const sel = $("#xp-country");
  if (sel && window.OW_COUNTRIES) sel.innerHTML = '<option value="">Choose…</option>' + OW_COUNTRIES.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("");

  // ---- expert cards ----
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const flag = (cc) => { try { return cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : ""; } catch (e) { return ""; } };
  const cardHtml = (x) => `<article class="xp-card ${x.kind === "local" ? "loc" : ""}" data-id="${esc(x.id)}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p><p class="xp-role">${esc(x.kind === "consultant" ? (x.license || "Licensed consultant") : x.role)}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>${x.kind === "consultant" ? "License checked on the official register" : "Verified: lives and works there"}</span>
    <div class="xp-chips"><span class="xp-chip c">${esc(flag(x.cc))} ${esc(x.countries)}</span><span class="xp-chip">${x.years} ${x.years === 1 ? "year" : "years"}${x.kind === "local" ? " there" : ""}</span>${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    <p class="xp-bio">${esc(x.bio)}</p>
    <p class="xp-price">$${x.price} <small>per session · paid to them directly</small></p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-k="${esc(x.kind)}" data-n="${esc(x.name)}">Book a session</a></article>`;

  const grid = $("#xp-grid");
  if (grid && PK) fetch("/api/experts").then((r) => r.json()).then((d) => {
    const mine = (d.experts || []).filter((x) => x.kind === PK);
    if (mine.length) { grid.innerHTML = mine.map(cardHtml).join(""); const e = $("#xp-empty"); if (e) e.hidden = true;
      const ld = document.createElement("script"); ld.type = "application/ld+json";
      ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: document.title, itemListElement: mine.map((x, i) => ({ "@type": "ListItem", position: i + 1,
        item: { "@type": "Person", name: x.name, jobTitle: x.kind === "consultant" ? "Licensed immigration consultant" : x.role, knowsLanguage: x.languages, description: x.bio } })) });
      document.head.appendChild(ld); }
    const slots = d.slots || 5, left = slots - ((d.founding || {})[PK] || 0);
    const price = d.prices && d.prices[PK] ? d.prices[PK].f : 0;
    const b = $("#xp-found");
    if (b && left > 0 && price) { b.textContent = `Founding offer for the first 5 to apply: first month free, then $${price}/month locked for good — ${left} of ${slots} spots left`; b.hidden = false; }
  }).catch(() => {});

  // Locals page: the cities visitors asked for in the last 7 days (locals.js -> /api/site/want), so a local can see the demand.
  if (PK === "local" && grid) {
    const dm = document.createElement("section");
    dm.className = "xp-demand"; dm.setAttribute("aria-label", "Most requested cities this week");
    dm.innerHTML = `<style>.xp-demand{margin:26px 0 6px;padding:20px 22px;border-radius:16px;background:#fff;border:1.5px solid #cfd6ff}
.xp-demand h2{margin:0 0 4px;font-size:1.2rem}.xp-demand p{margin:0 0 12px;color:#3a4270}.xp-demand table{width:100%;border-collapse:collapse}
.xp-demand td,.xp-demand th{padding:9px 6px;border-bottom:1px solid #e6e9ff;text-align:left}.xp-demand th{font-size:.82rem;text-transform:uppercase;letter-spacing:.04em;color:#5a6290}
.xp-demand td.n{text-align:right;font-weight:800;color:#0112ff}.xp-demand a{font-weight:700;color:#0112ff}</style>
      <h2>Most requested cities this week</h2><p id="xp-dm-sub">Loading…</p><div id="xp-dm"></div>`;
    (grid.nextElementSibling && grid.nextElementSibling.classList.contains("xp-empty") ? grid.nextElementSibling : grid).after(dm);
    const ccName = (c) => { if (c === "uk") return "United Kingdom"; const r = (window.OW_COUNTRIES || []).find((x) => x[0] === c); return r ? r[1] : c.toUpperCase(); };
    fetch("/api/site/demand", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.json()).then((d) => {
      const c = d.cities || [];
      if (c.length) {
        dm.querySelector("#xp-dm-sub").textContent = "People planning to move asked to talk to someone living in these cities in the last 7 days.";
        dm.querySelector("#xp-dm").innerHTML = `<table><thead><tr><th>City</th><th>Country</th><th style="text-align:right">Requests</th></tr></thead><tbody>${
          c.map((x) => `<tr><td>${esc(x.city)}</td><td>${esc(ccName(x.cc))}</td><td class="n">${x.n}</td></tr>`).join("")}</tbody></table>`;
      } else {
        dm.querySelector("#xp-dm-sub").innerHTML = `Visitors are starting to ask for locals in cities around the world. Be one of the first locals listed in yours: <a href="#join">get listed</a>.`;
      }
    }).catch(() => { dm.hidden = true; });
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a.xp-book"); if (a) count("expert-book/" + a.dataset.k, "Expert booking click: " + a.dataset.n);
    const s = e.target.closest("#xp-st-sub"); if (s) count("expert-subscribe/" + PK, "Expert subscribe click");
  });

  const form = $("#xp-form");
  if (!form) return; // the chooser page stops here

  const bio = $("#xp-bio");
  bio.addEventListener("input", () => { $("#xp-count").textContent = bio.value.length + " / 700"; });

  // ---- Turnstile ----
  let widget = null;
  const loadCheck = () => { if (window.turnstile || document.getElementById("xp-ts-js")) return;
    window.xpTsReady = () => { widget = turnstile.render("#xp-ts", { sitekey: SITE_KEY }); };
    const s = document.createElement("script"); s.id = "xp-ts-js"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=xpTsReady"; s.async = true; document.head.appendChild(s); };
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { loadCheck(); io.disconnect(); } }) : null;
  if (io) io.observe($("#join")); else loadCheck();

  // ---- join form ----
  const msg = $("#xp-msg");
  const say = (t, ok) => { msg.hidden = false; msg.className = "xp-msg " + (ok ? "ok" : "bad"); msg.textContent = t; msg.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const val = (n) => (form[n] ? form[n].value : "");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = { kind: PK, name: val("name"), email: val("email"), countries: val("countries"), cc: val("cc"),
      role: val("role"), licenseNo: val("licenseNo"), licenseBody: val("licenseBody"), linkedin: val("linkedin"),
      years: val("years"), languages: val("languages"), price: val("price"), booking: val("booking"),
      bio: val("bio"), website: val("website"), consent: form.consent.checked,
      token: window.turnstile && widget !== null ? turnstile.getResponse(widget) : "" };
    const btn = $("#xp-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch("/api/experts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) { form.reset(); say("Thank you! Your application was sent. We verify every profile within a day or two — then check your status below with your email to start your subscription and go live.", true); count("expert-apply/" + PK, "Expert application"); }
      else { say(d.error || "Couldn't send the application. Please try again."); if (window.turnstile && widget !== null) turnstile.reset(widget); }
    } catch (x) { say("Couldn't send the application. Please check your connection and try again."); }
    btn.disabled = false; btn.textContent = "Apply to get listed";
  });

  // Back from PayPal after subscribing.
  if (/[?&]subscribed=1/.test(location.search)) { const m = $("#xp-st-msg"); if (m) { m.hidden = false; m.className = "xp-msg ok"; m.textContent = "Thank you! Your subscription has started and your profile goes live within a minute. Refresh this page to see it."; } count("expert-subscribed/" + PK, "Expert subscribed"); }

  // ---- status check ----
  const stMsg = $("#xp-st-msg"), stSub = $("#xp-st-sub");
  const stSay = (t, ok) => { stMsg.hidden = false; stMsg.className = "xp-msg " + (ok ? "ok" : "bad"); stMsg.textContent = t; };
  $("#xp-st-go").addEventListener("click", async () => {
    stSub.hidden = true;
    const email = $("#xp-st-email").value.trim();
    if (!email) return stSay("Enter the email you applied with.");
    try {
      const r = await fetch("/api/experts/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await r.json().catch(() => ({}));
      if (d.error) return stSay(d.error);
      if (d.status === "none") return stSay("No application found with this email.");
      if (d.status === "pending") return stSay("Your application is being verified. This usually takes a day or two.", true);
      if (d.status === "rejected") return stSay("Your application was not approved. If you think this is a mistake, email hello@uhirable.com.");
      if (d.status === "live") return stSay("Your profile is live. Thank you!", true);
      if (d.status === "approved") {
        if (d.subscribe) {
          stSay("You are verified and approved!" + (d.founding ? " You got a founding spot: first month free, then $" + d.price + "/month locked for good." : " Your plan: first month free, then $" + d.price + "/month.") + " Start your subscription below — you won't be charged during the free month — and your profile goes live right after.", true);
          stSub.href = d.subscribe; stSub.hidden = false;
        } else stSay("You are verified and approved! The subscription link is being set up — check back here within a day.", true);
      }
    } catch (x) { stSay("Couldn't check right now. Please try again."); }
  });
})();
