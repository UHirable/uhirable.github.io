// U Hirable, experts.html: the short sign-up for the two kinds of expert (licensed immigration consultants and
// people living abroad), the status check, and the second step after approval (?finish=<id>: price, booking link, bio).
// Data: /api/experts (worker/experts.js). Clients pay the expert directly; U Hirable holds no money.
(() => {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const SITE_KEY = "0x4AAAAAAGIpG5SuSLHIIrse"; // Turnstile site key (public)
  const post = async (path, body) => { const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); return { ok: r.ok, d: await r.json().catch(() => ({})) }; };
  const say = (el, t, ok) => { el.hidden = false; el.className = "xs-msg " + (ok ? "ok" : "bad"); el.textContent = t; el.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const countries = window.OW_COUNTRIES || [];
  const cname = (c) => (countries.find((x) => x[0] === c) || [])[1] || "";
  document.querySelectorAll("select[name=cc]").forEach((s) => { s.innerHTML = '<option value="">Choose…</option>' + countries.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join(""); });

  // The price shown is the one the next expert really gets: the founding price while founding places are left.
  fetch("/api/experts").then((r) => r.json()).then((d) => {
    const slots = d.slots || 5;
    ["consultant", "local"].forEach((k) => {
      const left = slots - ((d.founding || {})[k] || 0), p = (d.prices || {})[k]; if (!p) return;
      const el = $(`[data-price="${k}"]`); if (!el) return;
      el.textContent = `First month free, then $${left > 0 ? p.f : p.r} a month`;
    });
  }).catch(() => {});

  // ---- the robot check: one per form, loaded when the visitor first touches a form ----
  const widgets = {};
  const ready = new Promise((ok) => { window.xsTsReady = ok; });
  const loadCheck = () => { if (document.getElementById("xs-ts-js")) return; const s = document.createElement("script"); s.id = "xs-ts-js"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=xsTsReady"; s.async = true; document.head.appendChild(s); };

  // The optional video link stays folded away until someone asks for it.
  document.querySelectorAll(".xs-vid").forEach((t) => t.addEventListener("click", () => { const f = document.getElementById(t.getAttribute("aria-controls")); f.hidden = !f.hidden; t.setAttribute("aria-expanded", String(!f.hidden)); if (!f.hidden) f.querySelector("input").focus(); }));

  document.querySelectorAll("form.xp-form").forEach((form) => {
    const kind = form.dataset.kind, msg = $(".xs-msg", form), btn = $("button[type=submit]", form);
    form.addEventListener("focusin", () => { loadCheck(); ready.then(() => { if (widgets[kind] === undefined) widgets[kind] = turnstile.render($(".xs-ts", form), { sitekey: SITE_KEY }); }); }, { once: true });
    const val = (n) => (form[n] ? form[n].value.trim() : "");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cc = val("cc"), city = val("city");
      const b = { short: true, kind, name: val("name"), email: val("email"), cc, countries: (city ? city + ", " : "") + cname(cc),
        licenseBody: val("licenseBody"), licenseNo: val("licenseNo"), linkedin: val("linkedin"), website: val("website"), consent: form.consent.checked,
        token: window.turnstile && widgets[kind] !== undefined ? turnstile.getResponse(widgets[kind]) : "" };
      if (kind === "local" && city.length < 2) return say(msg, "Enter the city you live in.");
      // Someone living there attaches a CV (PDF). It is passed on to the review team by email and is not kept on the site.
      let fd = null;
      if (kind === "local") {
        const cv = form.cv && form.cv.files[0], video = val("video");
        if (!cv) return say(msg, "Attach your CV as a PDF.");
        if (!/\.pdf$/i.test(cv.name) && cv.type !== "application/pdf") return say(msg, "The CV must be a PDF file.");
        if (cv.size > 3 * 1024 * 1024) return say(msg, "The CV is too large. Attach a PDF under 3 MB.");
        if (video && !/^https:\/\/\S{6,}$/i.test(video)) return say(msg, "The video link must start with https://. It is optional: leave it empty if you have none.");
        fd = new FormData();
        Object.entries({ ...b, video }).forEach(([k, v]) => fd.append(k, String(v)));
        fd.append("cv", cv, "cv.pdf");
      }
      btn.disabled = true; btn.textContent = "Sending…";
      try {
        const { ok, d } = fd ? await fetch("/api/experts", { method: "POST", body: fd }).then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) })) : await post("/api/experts", b);
        if (ok && d.ok) { form.reset(); const vf = form.querySelector("#xs-vidf"); if (vf) vf.hidden = true; say(msg, "Thank you! We check every application within a day or two. You then get an email with one link to finish your profile and start your free month.", true); count("expert-apply/" + kind, "Expert application"); }
        else { say(msg, d.error || "Couldn't send it. Please try again."); if (window.turnstile && widgets[kind] !== undefined) turnstile.reset(widgets[kind]); }
      } catch (x) { say(msg, "Couldn't send it. Please check your connection and try again."); }
      btn.disabled = false; btn.textContent = "Sign up";
    });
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
      if (d.status === "pending") return say(stMsg, "Your application is being checked. This usually takes a day or two.", true);
      if (d.status === "rejected") return say(stMsg, "Your application was not approved. If you think this is a mistake, email hello@uhirable.com.");
      if (d.status === "live") return say(stMsg, "Your profile is live. Thank you!", true);
      if (d.subscribe) { say(stMsg, "You are approved! Your first month is free, then $" + d.price + " a month. Press the button to finish your profile and start.", true); stNext.href = d.subscribe; stNext.hidden = false; }
      else say(stMsg, "You are approved! The subscription link is being set up. Check back here within a day.", true);
    } catch (x) { say(stMsg, "Couldn't check right now. Please try again."); }
  });

  // ---- second step after approval: the details clients see on the card ----
  const id = (/[?&]finish=([0-9a-f-]{36})/i.exec(location.search) || [])[1];
  const fin = $("#finish");
  if (id && fin) (async () => {
    const fMsg = $("#xs-fin-msg"), form = $("#xs-fin-form");
    fin.hidden = false; $("#xs-halves").hidden = true; fin.scrollIntoView();
    const { ok, d } = await post("/api/experts/profile", { id }).catch(() => ({ ok: false, d: {} }));
    if (!ok) { form.hidden = true; return say(fMsg, d.error || "Couldn't open this link. Please try again, or email hello@uhirable.com."); }
    if (d.complete && d.next) { location.replace(d.next); return; }
    $("#xs-fin-h").textContent = "One last step" + (d.first ? ", " + d.first : "");
    $("#xs-fin-role").hidden = d.kind !== "local";
    const bio = form.bio; bio.addEventListener("input", () => { $("#xs-fin-count").textContent = bio.value.length + " / 700"; });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (n) => form[n].value.trim(), btn = $("button[type=submit]", form);
      btn.disabled = true;
      try {
        const r = await post("/api/experts/profile", { id, save: true, role: v("role"), years: v("years"), languages: v("languages"), price: v("price"), booking: v("booking"), bio: v("bio") });
        if (r.ok && r.d.ok) { count("expert-profile-done", "Expert finished the profile");
          if (r.d.next) { say(fMsg, "Saved. Taking you to PayPal to start your free month…", true); location.href = r.d.next; }
          else { form.hidden = true; say(fMsg, "Saved. Thank you! We will email you as soon as your application is approved.", true); } }
        else say(fMsg, r.d.error || "Couldn't save. Please try again.");
      } catch (x) { say(fMsg, "Couldn't save. Please check your connection and try again."); }
      btn.disabled = false;
    });
  })();
})();
