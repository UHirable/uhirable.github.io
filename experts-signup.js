// U Hirable, experts.html: the sign-up for licensed immigration consultants (one form: licence, price, booking link,
// languages) and the status check. After the licence is checked, the approval email link goes straight to PayPal.
// Data: /api/experts (worker/experts.js). Clients book and pay the consultant directly; U Hirable holds no money.
(() => {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const SITE_KEY = "0x4AAAAAAGIpG5SuSLHIIrse"; // Turnstile site key (public)
  const post = async (path, body) => { const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { ok: r.ok, d: await r.json().catch(() => ({})) }; };
  const say = (el, t, ok) => { el.hidden = false; el.className = "xs-msg " + (ok ? "ok" : "bad"); el.textContent = t; el.scrollIntoView({ block: "nearest", behavior: "smooth" }); };

  // The price shown is the one the next consultant really gets: the founding price while founding places are left.
  fetch("/api/experts").then((r) => r.json()).then((d) => {
    const left = (d.slots || 5) - ((d.founding || {}).consultant || 0), p = (d.prices || {}).consultant; if (!p) return;
    const el = $('[data-price="consultant"]'); if (el) el.textContent = left > 0
      ? `First month free. Then $${p.f} a month for the first 5 consultants (${left} ${left === 1 ? "place" : "places"} left), $${p.r} a month after`
      : `First month free, then $${p.r} a month`;
  }).catch(() => {});

  const form = $("form.xp-form"); if (!form) return;
  const msg = $(".xs-msg", form), btn = $("button[type=submit]", form);
  const val = (n) => (form[n] ? String(form[n].value).trim() : "");

  // ---- one "Licensing" list: each option is a country and its licensing (data-lic is the licensing the Worker expects) ----
  const cc = form.cc;
  const licOf = () => { const o = cc.selectedOptions[0]; return (o && o.dataset.lic) || ""; };
  const countryOf = () => { const o = cc.selectedOptions[0]; return o && o.value ? o.textContent.replace(/\s*\(.*\)\s*$/, "") : ""; };

  // ---- languages: type to search, pick several ----
  const ALL = window.XS_LANGS || [];
  const lgIn = $("#xs-lg-in"), lgList = $("#xs-lg-list"), lgBox = $(".xs-lg-box"), hidden = form.languages;
  let picked = [], hits = [], at = 0;
  const sync = () => { hidden.value = picked.join(", "); };
  const drawChips = () => {
    lgBox.querySelectorAll(".xs-lg-chip").forEach((c) => c.remove());
    picked.forEach((l) => { const c = document.createElement("span"); c.className = "xs-lg-chip"; c.innerHTML = `${esc(l)}<button type="button" aria-label="Remove ${esc(l)}">×</button>`;
      c.querySelector("button").addEventListener("click", () => { picked = picked.filter((x) => x !== l); drawChips(); sync(); lgIn.focus(); }); lgBox.insertBefore(c, lgIn); });
    lgIn.placeholder = picked.length ? "Add another language" : "Type to search, pick as many as you speak";
  };
  const close = () => { lgList.hidden = true; lgIn.setAttribute("aria-expanded", "false"); };
  const open = () => {
    const q = lgIn.value.trim().toLowerCase();
    hits = ALL.filter((l) => !picked.includes(l) && (!q || l.toLowerCase().includes(q)))
      .sort((a, b) => (q ? (b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)) : 0)).slice(0, 50);
    at = 0;
    lgList.innerHTML = hits.length ? hits.map((l, i) => `<li role="option" data-i="${i}"${i === 0 ? ' class="on"' : ""}>${esc(l)}</li>`).join("") : '<li aria-disabled="true">No language found</li>';
    lgList.hidden = false; lgIn.setAttribute("aria-expanded", "true");
  };
  const pick = (l) => { if (!l || picked.includes(l)) return; picked.push(l); lgIn.value = ""; drawChips(); sync(); open(); };
  lgBox.addEventListener("click", () => lgIn.focus());
  lgIn.addEventListener("focus", open);
  lgIn.addEventListener("input", open);
  lgIn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!hits.length) return; at = (at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
      lgList.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i === at)); const on = lgList.querySelector("li.on"); if (on) on.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); if (!lgList.hidden && hits[at]) pick(hits[at]); }
    else if (e.key === "Backspace" && !lgIn.value && picked.length) { picked.pop(); drawChips(); sync(); }
    else if (e.key === "Escape") close();
  });
  lgList.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(hits[+li.dataset.i]); } });
  document.addEventListener("click", (e) => { if (!e.target.closest("#xs-lg")) close(); });

  // ---- the robot check, loaded when the visitor first touches the form ----
  let widget;
  const ready = new Promise((ok) => { window.xsTsReady = ok; });
  form.addEventListener("focusin", () => {
    if (!document.getElementById("xs-ts-js")) { const s = document.createElement("script"); s.id = "xs-ts-js"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=xsTsReady"; s.async = true; document.head.appendChild(s); }
    ready.then(() => { if (widget === undefined) widget = turnstile.render($(".xs-ts", form), { sitekey: SITE_KEY }); });
  }, { once: true });

  const BOOKING = /^https:\/\/([a-z0-9-]+\.)*(cal\.com|cal\.eu|calendly\.com)\/\S+$/i;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (val("name").length < 2) return say(msg, "Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("email"))) return say(msg, "Enter your email address.");
    if (!val("cc")) return say(msg, "Choose your licensing.");
    if (val("licenseNo").length < 3) return say(msg, "Enter your licence or registration number.");
    if (val("price") === "" || !/^\d{1,4}$/.test(val("price"))) return say(msg, "Enter your price per session in US dollars (0 if the first session is free).");
    if (!BOOKING.test(val("booking"))) return say(msg, "Enter your booking link from Cal.com or Calendly, like https://cal.com/your-name.");
    if (!picked.length) return say(msg, "Choose the languages you speak.");
    if (!form.consent.checked) return say(msg, "Tick the box to agree before you sign up.");
    const b = { kind: "consultant", name: val("name"), email: val("email"), cc: val("cc"), countries: countryOf(),
      licenseBody: licOf(), licenseNo: val("licenseNo"), price: val("price"), booking: val("booking"), languages: val("languages"),
      website: val("website"), consent: true, token: window.turnstile && widget !== undefined ? turnstile.getResponse(widget) : "" };
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      const { ok, d } = await post("/api/experts", b);
      if (ok && d.ok) { form.reset(); picked = []; drawChips(); sync();
        say(msg, "Thank you! We check your licence within a day or two. You then get one email with one link to start your free month.", true); count("expert-apply/consultant", "Consultant application"); }
      else { say(msg, d.error || "Couldn't send it. Please try again."); if (window.turnstile && widget !== undefined) turnstile.reset(widget); }
    } catch (x) { say(msg, "Couldn't send it. Please check your connection and try again."); }
    btn.disabled = false; btn.textContent = "Sign up";
  });

  // ---- status check ----
  const st = $("#status"), stMsg = $("#xs-st-msg"), stNext = $("#xs-st-next");
  if (/[?&]subscribed=1/.test(location.search)) { st.open = true; say(stMsg, "Thank you! Your subscription has started and your profile goes live within a minute.", true); count("expert-subscribed", "Expert subscribed"); }
  if (location.hash === "#status") st.open = true;
  $("#xs-st-go").addEventListener("click", async () => {
    stNext.hidden = true;
    const email = $("#xs-st-email").value.trim();
    if (!email) return say(stMsg, "Enter the email you signed up with.");
    try {
      const { d } = await post("/api/experts/status", { email });
      if (d.error) return say(stMsg, d.error);
      if (d.status === "none") return say(stMsg, "No application found with this email.");
      if (d.status === "pending") return say(stMsg, "Your licence is being checked. This usually takes a day or two.", true);
      if (d.status === "rejected") return say(stMsg, "Your application was not approved. If you think this is a mistake, email hello@uhirable.com.");
      if (d.status === "live") return say(stMsg, "Your profile is live. Thank you!", true);
      if (d.subscribe) { say(stMsg, "You are approved! Your first month is free, then $" + d.price + " a month. Press the button to start.", true); stNext.href = d.subscribe; stNext.hidden = false; }
      else say(stMsg, "You are approved! The subscription link is being set up. Check back here within a day.", true);
    } catch (x) { say(stMsg, "Couldn't check right now. Please try again."); }
  });
})();
