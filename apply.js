// Application form for roles where the employer is confidential. The role comes from ?job=… and its questions from apply-jobs.json.
// The form is sent to /api/apply (worker/apply.js). Nothing is stored in the browser.
(() => {
  const SITE_KEY = "0x4AAAAAAGIpG5SuSLHIIrse"; // Turnstile site key (public), the same widget as the Open to Work form
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const box = $("#ap-box"), jobId = new URLSearchParams(location.search).get("job") || "";
  let widget = null;

  const yn = (name) => `<div class="ap-yn" role="radiogroup"><label><input type="radio" name="${name}" value="yes" required><span>Yes</span></label><label><input type="radio" name="${name}" value="no"><span>No</span></label></div>`;
  const field = (label, inner) => `<div class="ap-f"><label class="ap-l">${label}</label>${inner}</div>`;

  // Recruiting Hub roles ("form": "rh"): the details a recruiting partner's form asks for that a CV often leaves out.
  // The CV is a link only (nothing is uploaded or kept on U Hirable).
  const CC = "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VE VN YE ZM ZW".split(" ");
  const cname = (() => { try { const n = new Intl.DisplayNames(["en"], { type: "region" }); return (c) => n.of(c) || c; } catch (e) { return (c) => c; } })();
  const countries = () => '<option value="">Choose a country</option>' + CC.map((c) => [c, cname(c)]).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => `<option>${esc(n)}</option>`).join("");
  const CUR = ["USD", "GBP", "EUR", "AED", "SAR", "QAR", "KWD", "CAD", "AUD", "INR", "PKR", "NGN", "KES", "ZAR", "EGP", "PHP", "SGD", "MYR"];
  const money = (name) => `<div class="ap-money"><input name="${name}" type="number" min="0" step="any" inputmode="decimal" placeholder="Amount" required>
    <select name="${name}_cur" required>${CUR.map((c) => `<option>${c}</option>`).join("")}</select>
    <select name="${name}_per" required><option>Per year</option><option>Per month</option><option>Per day</option><option>Per hour</option></select></div>`;
  const NOTICE = ["Immediate", "15 days", "1 Month", "2 Months", "3 Months"];
  const rhFields = () => `
        <h2>About you</h2>
        ${field("Full name", '<input name="name" autocomplete="name" maxlength="80" required>')}
        ${field("Email", '<input name="email" type="email" autocomplete="email" maxlength="120" required>')}
        ${field("Phone with country code", '<input name="phone" type="tel" autocomplete="tel" placeholder="+20 100 000 0000" maxlength="30" required>')}
        ${field("Country you live in", `<select name="country" required>${countries()}</select>`)}
        ${field("City", '<input name="location" autocomplete="address-level2" maxlength="80" required>')}
        ${field("Nationality", '<input name="nationality" maxlength="60" required>')}
        ${field("LinkedIn profile link", '<input name="linkedin" type="url" placeholder="https://www.linkedin.com/in/…" maxlength="200" required>')}
        ${field("Link to your CV (PDF)", '<input name="cv" type="url" placeholder="https://drive.google.com/…" maxlength="300" required><small>Put your CV on Google Drive or Dropbox, set it to "Anyone with the link can view", then paste the link here.</small>')}
        <h2>Salary and availability</h2>
        ${field("Current salary", money("cur_sal"))}
        ${field("Expected salary", money("exp_sal"))}
        ${field("How soon can you start?", `<div class="ap-chips">${NOTICE.map((n) => `<label><input type="radio" name="notice" value="${n}" required><span>${n}</span></label>`).join("")}</div>`)}
        ${field("Are you willing to relocate for this job?", yn("relocate"))}`;

  const closed = () => { box.innerHTML = '<p class="ap-note">This role is not open for applications. <a href="jobs.html">See all open jobs</a></p>'; };

  const draw = (role) => {
    document.title = "Apply: " + role.title + " | U Hirable";
    $("#ap-title").textContent = role.title;
    $("#ap-where").textContent = "Confidential employer · " + role.where;
    box.innerHTML = `<p class="ap-note"><b>Before you apply:</b> ${esc(role.note)} <a href="${esc(role.page)}">Read the full role</a></p>
      <form id="ap-form" novalidate>${role.form === "rh" ? rhFields() + (role.questions.length ? "<h2>Questions for this role</h2>" + role.questions.map((q, i) => field(esc(q.q), q.type === "text" ? `<textarea name="q${i}" maxlength="1500" required></textarea>` : q.type === "yn" ? yn("q" + i) : `<input name="q${i}" maxlength="200" required>`)).join("") : "") : `
        <h2>About you</h2>
        ${field("Full name", '<input name="name" autocomplete="name" maxlength="80" required>')}
        ${field("Email", '<input name="email" type="email" autocomplete="email" maxlength="120" required>')}
        ${field("Phone", '<input name="phone" type="tel" autocomplete="tel" maxlength="30" required>')}
        ${field("City and state", '<input name="location" maxlength="80" required>')}
        ${field("LinkedIn profile link", '<input name="linkedin" type="url" placeholder="https://www.linkedin.com/in/…" maxlength="200" required>')}
        ${field("Your CV", '<input name="file" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"><small>PDF or Word, up to 1.5 MB.</small><div class="ap-or">or paste a link instead</div><input name="cv" type="url" placeholder="https://… (Google Drive, Dropbox or similar)" maxlength="300"><small>If you paste a link, make sure anyone with the link can view it.</small>')}
        <h2>Work eligibility</h2>
        ${field("Are you legally authorised to work in the US for any employer?", yn("authorised"))}
        ${field("Will you now or in the future need visa sponsorship to work in the US?", yn("sponsorship"))}
        <h2>Questions for this role</h2>
        ${role.questions.map((q, i) => field(esc(q.q), q.type === "text" ? `<textarea name="q${i}" maxlength="1500" required></textarea>` : q.type === "yn" ? yn("q" + i) : `<input name="q${i}" maxlength="200" required>`)).join("")}
        ${field("Desired total compensation (base salary and commission or bonus)", '<input name="compensation" maxlength="200" required>')}`}
        <input name="website" class="ap-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="ap-ck"><input type="checkbox" name="consent" required><span>I agree that U Hirable may share my application with its recruiting partner and the hiring employer for this role only. I can ask for my data to be deleted at any time at hello@uhirable.com. See the <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>
        <div id="ap-ts"></div>
        <p id="ap-msg" class="ap-msg" role="status" hidden></p>
        <button class="btn btn-gold btn-full" id="ap-send" type="submit">Send application</button>
      </form>`;
    window.apTsReady = () => { widget = turnstile.render("#ap-ts", { sitekey: SITE_KEY }); };
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=apTsReady"; s.async = true; document.head.appendChild(s);

    const form = $("#ap-form"), msg = $("#ap-msg"), btn = $("#ap-send");
    const say = (t) => { msg.hidden = false; msg.textContent = t; msg.scrollIntoView({ block: "center", behavior: "smooth" }); };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = new FormData(form), v = (k) => String(d.get(k) || "").trim();
      const token = window.turnstile && widget !== null ? turnstile.getResponse(widget) : "";
      const answers = role.questions.map((q, i) => v("q" + i));
      const rh = role.form === "rh";
      const body = rh
        ? { job: jobId, name: v("name"), email: v("email"), phone: v("phone"), country: v("country"), location: v("location"), nationality: v("nationality"),
            linkedin: v("linkedin"), cv: v("cv"), cur_sal: v("cur_sal"), cur_sal_cur: v("cur_sal_cur"), cur_sal_per: v("cur_sal_per"),
            exp_sal: v("exp_sal"), exp_sal_cur: v("exp_sal_cur"), exp_sal_per: v("exp_sal_per"), notice: v("notice"), relocate: v("relocate"),
            website: v("website"), answers, consent: form.consent.checked, token }
        : { job: jobId, name: v("name"), email: v("email"), phone: v("phone"), location: v("location"), linkedin: v("linkedin"), cv: v("cv"),
            authorised: v("authorised"), sponsorship: v("sponsorship"), compensation: v("compensation"), website: v("website"),
            answers, consent: form.consent.checked, token };
      if (!form.checkValidity()) return say("Please fill in every field and tick the box to agree.");
      if (rh && !/^https:\/\//i.test(body.cv)) return say("Please paste a link to your CV that starts with https://.");
      const file = rh ? null : form.file.files[0];
      if (!file && !body.cv) return say("Please upload your CV or paste a link to it.");
      if (file) {
        if (file.size > 1500000) return say("The CV file is larger than 1.5 MB. Please upload a smaller file or paste a link instead.");
        const buf = new Uint8Array(await file.arrayBuffer()); let bin = "";
        for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
        body.file = { name: file.name, data: btoa(bin) };
      }
      if (!body.token) return say("Please complete the robot check above the button.");
      btn.disabled = true; btn.textContent = "Sending…";
      try {
        const r = await fetch("/api/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const out = await r.json().catch(() => ({}));
        if (r.ok && out.ok) { box.innerHTML = `<div class="ap-done"><h2>Application received</h2><p>Thank you. If your profile fits the role, we will contact you by email or phone with the next step and the employer's name.</p><p><a class="btn btn-primary" href="jobs.html">See more open jobs</a></p></div>`; box.scrollIntoView({ block: "start" }); return; }
        say(out.error || "Couldn't send the application. Please try again.");
      } catch (x) { say("Couldn't send the application. Please check your connection and try again."); }
      if (window.turnstile && widget !== null) turnstile.reset(widget);
      btn.disabled = false; btn.textContent = "Send application";
    });
  };

  fetch("apply-jobs.json").then((r) => r.json()).then((all) => (all[jobId] ? draw(all[jobId]) : closed())).catch(closed);
})();
