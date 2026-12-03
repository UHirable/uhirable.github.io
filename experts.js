// U Hirable Experts page: draws the verified expert cards, runs the join form and the status check.
// The data lives in the D1 database behind /api/experts (worker/experts.js). No client pays U Hirable here:
// booking links go to the expert's own calendar; the subscribe link (for experts) comes from the status check.
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const SITE_KEY = "0x4AAAAAAGIpG5SuSLHIIrse"; // Turnstile site key (public)

  // ---- country select ----
  const sel = $("#xp-country");
  if (sel && window.OW_COUNTRIES) sel.innerHTML = '<option value="">Choose…</option>' + OW_COUNTRIES.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("");

  // ---- kind toggle ----
  const form = $("#xp-form");
  const kind = () => (form.querySelector('[name="kind"]:checked') || {}).value || "consultant";
  const applyKind = () => {
    const k = kind();
    form.querySelectorAll("[data-kind]").forEach((el) => { el.hidden = el.dataset.kind !== k; });
    $("#xp-l-countries").firstChild.textContent = k === "consultant" ? "Countries you advise on" : "Your city and country";
    form.countries.placeholder = k === "consultant" ? "Canada, UK" : "Toronto, Canada";
    $("#xp-l-years").textContent = k === "consultant" ? "Years of experience" : "Years living there";
  };
  form.querySelectorAll('[name="kind"]').forEach((r) => r.addEventListener("change", applyKind));
  applyKind();

  // ---- bio counter ----
  const bio = $("#xp-bio");
  bio.addEventListener("input", () => { $("#xp-count").textContent = bio.value.length + " / 700"; });

  // ---- expert cards ----
  const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w.match(/[\p{L}\p{N}]/u) || [""])[0].toUpperCase()).join("");
  const flag = (cc) => { try { return cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : ""; } catch (e) { return ""; } };
  const cardHtml = (x) => `<article class="xp-card ${x.kind === "local" ? "loc" : ""}" data-id="${esc(x.id)}">
    <div class="xp-head"><div class="xp-av" aria-hidden="true">${esc(initials(x.name))}</div><div><p class="xp-name">${esc(x.name)}</p><p class="xp-role">${esc(x.kind === "consultant" ? (x.license || "Licensed consultant") : x.role)}</p></div></div>
    <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>${x.kind === "consultant" ? "License checked on the official register" : "Verified: lives and works there"}</span>
    <div class="xp-chips"><span class="xp-chip c">${esc(flag(x.cc))} ${esc(x.countries)}</span><span class="xp-chip">${x.years} ${x.years === 1 ? "year" : "years"}${x.kind === "local" ? " there" : ""}</span>${x.languages ? `<span class="xp-chip">${esc(x.languages)}</span>` : ""}</div>
    <p class="xp-bio">${esc(x.bio)}</p>
    <p class="xp-price">$${x.price} <small>per session · paid to the expert directly</small></p>
    <a class="xp-book" href="${esc(x.booking)}" target="_blank" rel="noopener nofollow" data-k="${esc(x.kind)}" data-n="${esc(x.name)}">Book a session</a></article>`;

  fetch("/api/experts").then((r) => r.json()).then((d) => {
    const cons = (d.experts || []).filter((x) => x.kind === "consultant");
    const loc = (d.experts || []).filter((x) => x.kind === "local");
    if (cons.length) { $("#xp-cons").innerHTML = cons.map(cardHtml).join(""); $("#xp-cons-empty").hidden = true; }
    if (loc.length) { $("#xp-local").innerHTML = loc.map(cardHtml).join(""); $("#xp-local-empty").hidden = true; }
    const slots = d.slots || 5, used = d.founding || {};
    const badge = (id, left, price) => { const el = $(id); if (left > 0) { el.textContent = `Founding price: $${price}/month locked for good — ${left} of ${slots} spots left`; el.hidden = false; } };
    badge("#xp-f-cons", slots - (used.consultant || 0), (d.prices && d.prices.consultant.f) || 19);
    badge("#xp-f-local", slots - (used.local || 0), (d.prices && d.prices.local.f) || 7);
  }).catch(() => {});

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a.xp-book"); if (a) count("expert-book/" + a.dataset.k, "Expert booking click: " + a.dataset.n);
    const s = e.target.closest("#xp-st-sub"); if (s) count("expert-subscribe", "Expert subscribe click");
  });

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
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = { kind: kind(), name: form.name.value, email: form.email.value, countries: form.countries.value, cc: form.cc.value,
      role: form.role.value, licenseNo: form.licenseNo.value, licenseBody: form.licenseBody.value, linkedin: form.linkedin.value,
      years: form.years.value, languages: form.languages.value, price: form.price.value, booking: form.booking.value,
      bio: form.bio.value, website: form.website.value, consent: form.consent.checked,
      token: window.turnstile && widget !== null ? turnstile.getResponse(widget) : "" };
    const btn = $("#xp-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch("/api/experts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) { form.reset(); applyKind(); say("Thank you! Your application was sent. We verify every profile (for consultants: the license on the official register) within a day or two — then check your status below with your email to start your subscription and go live.", true); count("expert-apply/" + b.kind, "Expert application"); }
      else { say(d.error || "Couldn't send the application. Please try again."); if (window.turnstile && widget !== null) turnstile.reset(widget); }
    } catch (x) { say("Couldn't send the application. Please check your connection and try again."); }
    btn.disabled = false; btn.textContent = "Apply to get listed";
  });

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
      if (d.status === "live") return stSay("Your profile is live on this page. Thank you!", true);
      if (d.status === "approved") {
        stSay("You are verified and approved!" + (d.founding ? " You got a founding spot: $" + d.price + "/month locked for good." : " Your plan is $" + d.price + "/month.") + " Start your subscription below — your profile goes live right after.", true);
        if (d.subscribe) { stSub.href = d.subscribe; stSub.hidden = false; }
        else stSay("You are verified and approved! The subscription link is being set up — check back here within a day.", true);
      }
    } catch (x) { stSay("Couldn't check right now. Please try again."); }
  });
})();
