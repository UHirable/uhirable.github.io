const UA_BASE = (() => { try { const p = location.pathname.replace(/^\/jobs\//, "/"); const n = p.split("/").filter(Boolean).length; return n > 1 ? "../".repeat(n - 1) : ""; } catch (e) { return ""; } })();
// ---------- Footer year (all pages) ----------
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---------- 3D tilt effect (cards follow the mouse) ----------
const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function bindTilt(root = document) {
  if (!canHover || reduceMotion) return;
  root.querySelectorAll("[data-tilt]").forEach((el) => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = "1";
    const max = parseFloat(el.dataset.tiltMax || 12);

    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.transition = "transform .08s linear";
      el.style.transform =
        `perspective(1000px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateY(-6px)`;
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
    });
    el.addEventListener("mouseleave", () => {
      el.style.transition = "transform .5s ease";
      el.style.transform = "";
    });
  });
}
bindTilt();

// ---------- Hero typing bubble ----------
const typedEl = window.__cloud ? null : document.getElementById("typed");
if (typedEl) {
  const lines = [
    "Hi, I'm Amel 👋",
    "I've always believed the right job changes more than a career…",
    "…it can change the life of an entire family.",
    "As a Global Talent Acquisition Partner, I see it every day.",
    "That's why I built U Hirable…",
    "…to help job seekers get hired, companies hire great talent, and everyone grow their careers."
  ];
  if (reduceMotion) {
    typedEl.textContent = lines.join(" ");
  } else {
    let li = 0, ci = 0, deleting = false;
    const tick = () => {
      const full = lines[li];
      const chars = Array.from(full);
      ci += deleting ? -1 : 1;
      typedEl.textContent = chars.slice(0, ci).join("");
      let wait = deleting ? 28 : 55;
      if (!deleting && ci === chars.length) { deleting = true; wait = 1700; }
      else if (deleting && ci === 0) { deleting = false; li = (li + 1) % lines.length; wait = 350; }
      setTimeout(tick, wait);
    };
    typedEl.textContent = "";
    setTimeout(tick, 500);
  }
}

// ---------- Reveal on scroll ----------
const io = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 })
  : null;
document.querySelectorAll(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

// ---------- Employer form (employer.html) ----------
const form = document.getElementById("employer-form");
if (form) {
  const status = document.getElementById("form-status");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (form.action.includes("YOUR_FORM_ID")) {
      status.textContent = "Form isn't connected yet — add your Formspree ID in employer.html.";
      status.className = "form-status error";
      return;
    }

    const button = form.querySelector("button");
    button.disabled = true;
    button.textContent = "Sending...";

    try {
      const res = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      });
      if (!res.ok) throw new Error();
      form.reset();
      status.textContent = "Thank you! We received your request and will contact you soon.";
      status.className = "form-status success";
    } catch {
      status.textContent = "Something went wrong. Please try again.";
      status.className = "form-status error";
    } finally {
      button.disabled = false;
      button.textContent = "Send request";
    }
  });
}

// ---------- Shared job helpers ----------
const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const escapeHTML = (s = "") =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const WORLDWIDE = "Worldwide";
const jobCountries = (j) => arr(j.countries || j.locations || j.country).map((c) => (c === "UAE" ? "United Arab Emirates" : c));
const jobId = (j) => j.id || String(j.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const jobPage = (j) => UA_BASE + (j.page || `/job?id=${encodeURIComponent(jobId(j))}`);
const jobApply = (j) => {
  const link = j.applyLink || (typeof APPLY_FORM !== "undefined" ? APPLY_FORM : "");
  // Tally forms: pass the job name into the hidden "job" field
  if (/^https:\/\/tally\.so\//.test(link)) {
    return link + (link.includes("?") ? "&" : "?") + "job=" + encodeURIComponent(`${j.title} – ${j.company}`);
  }
  return link;
};
// Daily counts for employer job posts: one "view" when a job post page opens, one "apply" when its Apply button is pressed.
// Sent to worker/jobpost.js (/api/jobpost/hit), which keeps only the day, the job, the kind and the visitor's country (no IP, no personal data).
// The owner's own visits are not counted: the review pages mark this browser as the owner's (localStorage "uh_owner").
const pjData = (j) => (j && j.posted ? ` data-pj="${escapeHTML(j.id)}"` : "");
const pjTrack = (id, kind) => {
  try {
    if (!id || localStorage.getItem("uh_owner") === "1") return;
  } catch (e) {}
  try {
    const body = JSON.stringify({ id, kind });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/jobpost/hit", body)))
      fetch("/api/jobpost/hit", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch (e) {}
};
document.addEventListener("click", (e) => {
  const a = e.target.closest(".apply-btn[data-pj]");
  if (a && a.getAttribute("href") && a.getAttribute("href") !== "#") pjTrack(a.dataset.pj, "apply");
});
// A free job post sent by an employer (worker/jobpost.js), in the same shape as the jobs in jobs.js.
// "Website Checked" beside the company on an employer's post: shown only when the website was opened and ticked on the review page.
const WC_ICON = '<svg viewBox="0 0 28 28" width="24" height="24" role="img" aria-label="Website Checked" style="flex:none;vertical-align:-6px"><title>Website Checked</title><circle cx="13" cy="14" r="10.5" fill="none" stroke="#0c8f4d" stroke-width="2.6"/><ellipse cx="13" cy="14" rx="4.4" ry="10.5" fill="none" stroke="#0c8f4d" stroke-width="2.2"/><path d="M2.5 14h21.0" stroke="#0c8f4d" stroke-width="2.2"/><circle cx="21" cy="21" r="6.8" fill="#ffc93c" stroke="#fff" stroke-width="1.600"/><path d="m18.0 21.0 2.2 2.2 3.8-4.0" fill="none" stroke="#050b3f" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>'; // a green globe with a tick in a yellow circle
const WC_TIP = "Company website checked by U Hirable before this job was listed. This is not a guarantee about the employer or the job.";
// The company website as a green link: globe with a tick, the site's name and an arrow. Hover or focus shows what the mark means.
const wcHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
const websiteCheckedBadge = (j) => {
  if (!document.getElementById("wc-css")) document.head.insertAdjacentHTML("beforeend", '<style id="wc-css">.wcl{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:3px 9px 3px 5px;border-radius:999px;background:#fff;border:1.5px solid #9fdcbb;color:#0c8f4d!important;font-weight:800;font-size:.8rem;line-height:1.3;text-decoration:none!important;vertical-align:middle;white-space:nowrap;max-width:100%}.wcl span{overflow:hidden;text-overflow:ellipsis}.wcl b{font-size:.9rem}.wcl:hover{background:#effaf4}.wc-tip{display:none;max-width:420px;margin:10px auto 2px;background:#0d1240;color:#fff;font-weight:600;font-size:.84rem;line-height:1.5;padding:10px 14px;border-radius:12px;text-align:left;border:1px solid rgba(255,255,255,.25)}.wcl:hover+.wc-tip,.wcl:focus+.wc-tip{display:block}</style>');
  const host = wcHost(j.website);
  if (!host) return "";
  return ` <a class="wcl" href="${escapeHTML(j.website)}" target="_blank" rel="nofollow noopener" title="${WC_TIP}" aria-label="Company website ${escapeHTML(host)}. ${WC_TIP}">${WC_ICON.replace('width="24" height="24"', 'width="20" height="20"')}<b>↗</b></a>`;
};
// The country an employer typed on a free job post, as clean country names: "United State of America" -> United States,
// "Australia, United Kingdom, United States," -> three countries, "United States preferred; overseas considered" -> United States.
const POST_COUNTRY_ALIASES = [
  ["Worldwide", /worldwide|anywhere|global/i],
  ["Latin America", /latin america|\blatam\b/i],
  ["South America", /south america/i],
  ["Central America", /central america/i],
  ["North America", /north america/i],
  ["United States", /united states?( of america)?|\bu\.?s\.?a?\.?\b|(?<!(latin|south|central|north) )america/i],
  ["United Kingdom", /united kingdom|\bu\.?k\.?\b|england|scotland|wales|britain/i],
  ["United Arab Emirates", /united arab emirates|\buae\b|dubai|abu dhabi/i]
];
const postCountries = (raw) => {
  const t = String(raw || ""), out = [];
  POST_COUNTRY_ALIASES.forEach(([name, re]) => { if (re.test(t)) out.push(name); });
  let rest = t;
  POST_COUNTRY_ALIASES.forEach(([, re]) => { rest = rest.replace(new RegExp(re.source, "gi"), ","); });
  rest.split(/[,;\/]|\band\b|\bor\b/i).map((x) => x.replace(/preferred|considered|overseas|only|remote/gi, "").replace(/^[\s-]+|[\s-]+$/g, "").trim()).filter((x) => /^[A-Za-z][A-Za-z .'-]{2,}$/.test(x))
    .forEach((x) => { x = x.replace(/\b\w/g, (c) => c.toUpperCase()); if (!out.includes(x)) out.push(x); });
  return out.length ? out : [t.trim()].filter(Boolean);
};
const postedJob = (p, note) => {
  const flat = String(p.description || "").replace(/\s+/g, " ").trim();
  return { id: p.id, page: "job-post-" + p.id, posted: true, websiteChecked: !!(p.websiteChecked && p.website), website: p.website || "", title: p.title, company: p.company, countries: postCountries(p.country),
    location: p.workplace === "Remote" ? "" : [p.city, postCountries(p.country).join(", ")].filter(Boolean).join(", "), tags: [p.workplace, p.type].filter(Boolean),
    brief: flat.slice(0, 170) + (flat.length > 170 ? "…" : ""), overview: p.description, overviewHtml: p.overviewHtml || "", compensation: p.compensation || p.salary || "", eligibility: note || "",
    applyLink: p.applyUrl || ("mailto:" + p.applyEmail + "?subject=" + encodeURIComponent("Application: " + p.title) +
      "&body=" + encodeURIComponent("Hi,\n\nI would like to apply for the " + p.title + " role at " + p.company + ", which I found on U Hirable.\nMy CV is attached.\n\nBest regards,")) };
};
// Apply buttons that open an email (employers who take applications by email) use the Gmail / mail app / copy box in mailbox.js.
(function () {
  if (window.UHMailbox || document.querySelector('script[src^="mailbox.js"]')) return;
  const s = document.createElement("script"); s.src = "mailbox.js?v=2"; s.defer = true; document.head.appendChild(s);
})();
const FLAG_CODES = {
  "United States": "us", "Canada": "ca", "United Kingdom": "gb", "Germany": "de", "Egypt": "eg",
  "Saudi Arabia": "sa", "UAE": "ae", "United Arab Emirates": "ae", "Jordan": "jo", "Lebanon": "lb",
  "Qatar": "qa", "Kuwait": "kw", "Bahrain": "bh", "Oman": "om", "France": "fr", "Netherlands": "nl",
  "Spain": "es", "Portugal": "pt", "Poland": "pl", "Ireland": "ie", "India": "in", "Singapore": "sg", "Australia": "au", "Brazil": "br", "Mexico": "mx"
};
// real flag images (emoji flags don't render on Windows)
const flagOf = (c) =>
  c === WORLDWIDE ? "🌍"
  : FLAG_CODES[c] ? `<img class="flag" src="https://flagcdn.com/w40/${FLAG_CODES[c]}.png" alt="${escapeHTML(c)}" width="20" height="15" loading="lazy">`
  : "📍";
const ELIG_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 16.5v.5"/></svg>';
const eligHTML = (j) => j.eligibility ? `<p class="elig">${ELIG_ICON}<span>${escapeHTML(j.eligibility)}</span></p>` : "";
const MATCH_NOTE = "Apply through U Hirable and get matched with this role and 1,000+ top companies.";
const jobChips = (j) =>
  [
    j.location
      ? `<span class="chip gold">📍 ${escapeHTML(j.location)}</span>`
      : "",
    ...arr(j.tags).map((t) => `<span class="chip">${escapeHTML(t)}</span>`),
    ...(j.location ? [] : jobCountries(j).map((c) => `<span class="chip gold">${c === WORLDWIDE ? "🌍" : "📍"} ${escapeHTML(c)}</span>`))
  ].join("");

document.addEventListener("click", (e) => {
  const a = e.target.closest(".apply-btn");
  if (a && (!a.getAttribute("href") || a.getAttribute("href") === "#")) {
    e.preventDefault();
    alert("Applications open soon — please check back!");
  }
});

// Job icons: AI engineer → computer + AI, software/tech engineer → laptop, everything else → briefcase
const ICON_SVG = (p) => `<svg class="ji" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const JOB_ICONS = {
  ai: ICON_SVG('<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 16.5v4"/><path d="M7.6 13l1.9-6 1.9 6M8.2 11.2h2.6M14.6 7v6" stroke-width="1.8"/>'),
  tech: ICON_SVG('<rect x="4" y="4.5" width="16" height="11" rx="1.6"/><path d="M2 19.5h20"/><path d="M10 9l-2 1.5 2 1.5M14 9l2 1.5-2 1.5" stroke-width="1.7"/>'),
  job: ICON_SVG('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18M12 12v2"/>')
};
const jobIcon = (j) => {
  const t = j.title || "";
  if (/tooling engineer/i.test(t)) return JOB_ICONS.job;
  if (/\b(AI|ML)\b|machine learning/i.test(t) && /engineer|research|technical staff|scientist/i.test(t)) return JOB_ICONS.ai;
  if (/engineer|developer|software|technical staff|programmer/i.test(t)) return JOB_ICONS.tech;
  return JOB_ICONS.job;
};

const REMOTIVE_LINK = "https://remotive.com/join?via=uhirable";
// Remotive public API (their terms: link back to the job on Remotive and credit Remotive). Fetched once per visit, cached 6h.
const RM_CACHE_KEY = "rm-jobs-v1";
function rmCard(j) {
  const loc = j.candidate_required_location || "Worldwide";
  const sal = j.salary ? `<span class="chip gold">${escapeHTML(j.salary)}</span>` : "";
  const logo = j.company_logo ? `<img src="${escapeHTML(j.company_logo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : "";
  return `<a class="rm-card" href="${escapeHTML(j.url)}" target="_blank" rel="noopener nofollow">
    <div class="rm-top">${logo}<div><b>${escapeHTML(j.title)}</b><span>${escapeHTML(j.company_name || "")}</span></div></div>
    <div class="chips"><span class="chip">${escapeHTML(j.category || "Remote")}</span><span class="chip gold">🌍 ${escapeHTML(loc)}</span>${sal}</div>
    <em>View on Remotive →</em></a>`;
}
function fillRemotive() {
  const row = document.getElementById("rm-row");
  if (!row) return;
  // On the Remote Jobs page (data-worldwide-first) the jobs open to any country come first, then the rest.
  const ww = row.hasAttribute("data-worldwide-first"), key = RM_CACHE_KEY + (ww ? "-ww" : "");
  const isWW = (j) => (/^\s*worldwide\s*$/i.test(j.candidate_required_location || "") ? 1 : 0);
  const paint = (jobs) => {
    // Employers we could not vouch for are left out of the strip.
    const skip = /^\s*iapwe\s*$/i;
    const seen = new Set(), one = jobs.filter((j) => !skip.test(j.company_name || "") && !seen.has(j.id) && seen.add(j.id));
    row.innerHTML = (ww ? one.filter(isWW).concat(one.filter((j) => !isWW(j))) : one).slice(0, 12).map(rmCard).join("");
  };
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c && Date.now() - c.t < 6 * 3600e3 && c.jobs.length) { paint(c.jobs); return; }
  } catch {}
  fetch("https://remotive.com/api/remote-jobs?limit=" + (ww ? 50 : 12)).then((r) => r.json()).then((d) => {
    const jobs = (d && d.jobs) || [];
    if (!jobs.length) throw new Error("empty");
    paint(jobs);
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), jobs: jobs.map((j) => ({ ...j, description: "" })) })); } catch {}
  }).catch(() => {
    row.innerHTML = `<p class="rm-loading">Hand-picked remote jobs at tech companies, updated every day. Work from anywhere.</p>`;
  });
}
document.addEventListener("DOMContentLoaded", fillRemotive);

// ---------- Jobs list + country filter (/jobs) ----------
const list = document.getElementById("jobs-list");
if (list && typeof JOBS !== "undefined") {
  const countrySelect = document.getElementById("country-filter");
  const searchBox = document.getElementById("search-box");
  const countEl = document.getElementById("jobs-count");

  const all = JOBS.flatMap(jobCountries);
  const opts = [...new Set(all.filter((c) => c !== WORLDWIDE))].sort();
  if (all.includes(WORLDWIDE)) opts.unshift(WORLDWIDE);
  opts.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c === WORLDWIDE ? "🌍 Worldwide (remote, any country)" : c;
    countrySelect.appendChild(opt);
  });

  function render() {
    const country = countrySelect.value;
    const q = searchBox.value.trim().toLowerCase();

    const topic = window.JOB_FILTER;
    const topicOk = (j) => !topic || (topic === "visa" ? arr(j.tags).some((t) => /^(visa (sponsorship|transfer)|relocation)/i.test(t)) : arr(j.tags).some((t) => /^(fully )?remote$/i.test(t)));
    const filtered = JOBS.filter((j) => {
      if (!topicOk(j)) return false;
      // jobs.html: one or more countries and work types picked in the checkbox dropdowns (window.UHJF); other pages: the country select.
      const picks = window.UHJF ? UHJF.c : (country === "all" ? [] : [country]);
      const matchCountry = !picks.length || picks.some((c) => jobCountries(j).includes(c)) || jobCountries(j).includes(WORLDWIDE);
      const work = window.UHJF ? UHJF.w : [];
      const WRE = { "Remote": /remote/i, "Hybrid": /hybrid/i, "On-site": /on-?site|in office/i };
      const matchWork = !work.length || work.some((w) => arr(j.tags).some((t) => WRE[w] && WRE[w].test(t)));
      const text = [j.title, j.company, j.industry, j.brief, ...arr(j.tags), ...jobCountries(j)].join(" ").toLowerCase();
      return matchCountry && matchWork && (!q || text.includes(q));
    });

    countEl.textContent = filtered.length ? `${filtered.length} open position${filtered.length === 1 ? "" : "s"}` : "";

    if (filtered.length === 0) {
      // 20 Dec 2026 (Amel): no "No jobs match your filters" box; the list is simply hidden when it is empty.
      list.innerHTML = ""; list.style.display = "none";
      return;
    }

    list.style.display = "";
    list.innerHTML = filtered
      .map((j, i) => `
        <article class="job-card">
          <div class="job-head">
            ${j.logo ? `<div class="icon3d co-logo"><img src="${escapeHTML(j.logo)}" width="64" height="64" alt="${escapeHTML(j.company || "")} logo" loading="lazy"></div>` : `<div class="icon3d ${i % 2 ? "gold" : ""}">${jobIcon(j)}</div>`}
            <div>
              <h3>${escapeHTML(j.title)}</h3>
              <p class="meta">${escapeHTML(j.company || "")}${j.industry ? " · " + escapeHTML(j.industry) : ""}${j.websiteChecked ? websiteCheckedBadge(j) : ""}</p>
            </div>
          </div>
          <div class="chips">${jobChips(j)}</div>${eligHTML(j)}
          <p class="desc">${escapeHTML(j.brief || "")}</p>
          <div class="job-actions">
            <a class="btn btn-primary btn-sm apply-btn"${pjData(j)} href="${escapeHTML(jobApply(j))}" target="_blank" rel="noopener">Apply →</a>
            <a class="btn btn-sm btn-soft" href="${jobPage(j)}">More details</a>
          </div>
        </article>`)
      .join("");
  }

  countrySelect.addEventListener("change", render);
  searchBox.addEventListener("input", render);
  document.addEventListener("uh-jobs-filter", render);
  render();

  // Free job posts sent by employers and approved by U Hirable: added to the same list, after our own jobs.
  fetch("/api/jobpost").then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !Array.isArray(d.jobs) || !d.jobs.length) return;
    d.jobs.forEach((p) => {
      if (JOBS.some((j) => j.id === p.id)) return;
      JOBS.push(postedJob(p, d.note));
      postCountries(p.country).forEach((c) => { if (c !== WORLDWIDE && ![...countrySelect.options].some((o) => o.value === c)) { const o = document.createElement("option"); o.value = o.textContent = c; countrySelect.appendChild(o); } });
    });
    render();
  }).catch(() => {});
}

// ---------- "Similar live jobs" block under a job (uses cvjobs.js: WhatJobs, Jooble) ----------
function addSimilarJobs(title, countries) {
  if (document.getElementById("cv-jobs")) return;
  // The block opens on the job's own country (the first one listed), not on the visitor's country.
  const CC = { "United States": "us", "United Kingdom": "uk", "Canada": "ca", "Germany": "de", "UAE": "ae", "United Arab Emirates": "ae", "Saudi Arabia": "sa", "Qatar": "qa", "Kuwait": "kw", "Bahrain": "bh", "Egypt": "eg", "India": "in", "Pakistan": "pk", "South Africa": "za", "Spain": "es", "Philippines": "ph", "Indonesia": "id", "Kenya": "ke", "France": "fr", "Netherlands": "nl", "Belgium": "be", "Portugal": "pt", "Brazil": "br", "Mexico": "mx", "Argentina": "ar", "Oman": "om", "Uganda": "ug", "Greece": "gr", "China": "cn", "Sri Lanka": "lk", "Ireland": "ie", "Singapore": "sg", "Malaysia": "my", "Hong Kong": "hk", "Italy": "it", "Nigeria": "ng", "Morocco": "ma" };
  const first = (countries || []).find((c) => CC[c]), jobCc = first ? CC[first] : "";
  // Job title only: drop "(…)", anything after " – " / " | " / ", ", and a trailing "in <place>" / "at <company>" / "for <…>",
  // then seniority words, keep up to 3 words and start each with a capital (Production Operator in Russia -> Production Operator).
  const kw = String(title || "").replace(/\([^)]*\)/g, " ").split(/\s[–—|-]\s|,\s|\s\/\s/)[0]
    .replace(/\s+(in|at|for|from|with)\s+.*$/i, "")
    .replace(/\b(senior|sr|lead|staff|principal|junior|jr|associate|head of)\b\.?/gi, " ")
    .replace(/[^\p{L}\p{N}+# ]+/gu, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 3)
    .filter((w, i, a) => !(i === a.length - 1 && /^(and|of|the|to)$/i.test(w)))
    .map((w) => (w.length > 2 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  const host = document.getElementById("job-body");
  const sec = document.createElement("section");
  sec.className = "page-body";
  sec.style.paddingTop = "0";
  sec.innerHTML = '<div class="container"><section id="cv-jobs" aria-label="Similar jobs" data-page="job" data-title="Similar jobs" data-sub=""' + (jobCc ? ' data-cc="' + jobCc + '"' : "") + ' data-q="' + kw.replace(/"/g, "") + '"></section></div>';
  (host && host.closest("section") ? host.closest("section") : document.body).insertAdjacentElement("afterend", sec);
  const load = (src) => new Promise((ok) => { const e = document.createElement("script"); e.src = src; e.onload = e.onerror = ok; document.body.appendChild(e); });
  (async () => {
    if (!window.UHVisitor) await load("next-step.js?v=13");
    await load("wjfeed.js?v=10");
    await load("cvjobs.js?v=24");
  })();
}

// ---------- Single job page (/job) ----------
const jobContent = document.getElementById("job-content");
// On an employer's job post (/job-post-<id>.html) the job comes from the page itself (window.POSTED_JOB), not from jobs.js.
const POSTED = window.POSTED_JOB ? postedJob(window.POSTED_JOB, window.POSTED_NOTE) : null;
if (jobContent && (POSTED || typeof JOBS !== "undefined")) {
  const id = window.JOB_ID || new URLSearchParams(location.search).get("id");
  const j = POSTED || JOBS.find((x) => jobId(x) === id);

  if (!j) {
    document.getElementById("job-title").textContent = "This position has been filled";
    document.getElementById("job-meta").textContent = "Thanks for your interest! Browse our other open roles.";
    document.getElementById("job-body").innerHTML =
      `<div class="panel" style="text-align:center"><a class="btn btn-primary" href="/jobs">See all open jobs</a></div>`;
    addSimilarJobs("");
  } else {
    if (!window.JOB_ID && !POSTED) document.title = `${j.title} – U Hirable`;
    document.getElementById("job-title").textContent = j.title;
    document.getElementById("job-meta").textContent = [j.company, j.industry].filter(Boolean).join(" · ");
    if (j.websiteChecked) document.getElementById("job-meta").insertAdjacentHTML("beforeend", websiteCheckedBadge(j) + `<span class="wc-tip">${WC_TIP}</span>`);
    document.getElementById("job-chips").innerHTML = jobChips(j);
    document.getElementById("job-apply").href = jobApply(j) || "#";
    if (POSTED) { document.getElementById("job-apply").dataset.pj = j.id; pjTrack(j.id, "view"); }

    const list = (title, items) =>
      arr(items).length ? `<h2>${title}</h2><ul>${arr(items).map((t) => `<li>${escapeHTML(t)}</li>`).join("")}</ul>` : "";
    // Share buttons
    const url = new URL(jobPage(j), location.href).href;
    const msg = `${j.title} – we're hiring! Apply here:`;
    document.getElementById("share-li").href = "https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url);
    document.getElementById("share-wa").href = "https://wa.me/?text=" + encodeURIComponent(msg + " " + url);
    document.getElementById("share-copy").addEventListener("click", async () => {
      const status = document.getElementById("copy-status");
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        const t = document.createElement("textarea");
        t.value = url; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
      }
      status.textContent = "Link copied ✓";
      setTimeout(() => (status.textContent = ""), 2500);
    });

    jobContent.innerHTML =
      eligHTML(j) + `<h2>Role overview</h2>` + (j.overviewHtml ? j.overviewHtml.replace(/<p>/g, '<p style="margin:0 0 14px">') /* made by the server from escaped text, with the owner's bold, italic and size marks */
        : `<p${j.posted ? ' style="white-space:pre-line"' : ""}>${escapeHTML(j.overview || j.brief || "")}</p>`) +
      (j.compensation ? `<h2>Compensation</h2><p style="white-space:pre-line">${escapeHTML(j.compensation)}</p>` : "") +
      list("Key responsibilities", j.responsibilities) +
      (arr(j.responsibilityGroups).length
        ? `<h2>Key responsibilities</h2>` + j.responsibilityGroups.map(([g, items]) =>
            `<h3>${escapeHTML(g)}</h3><ul>${arr(items).map((t) => `<li>${escapeHTML(t)}</li>`).join("")}</ul>`).join("")
        : "") +
      list("Requirements", j.requirements) +
      list("Nice to have", j.preferred) +
      list("What to submit", j.submissions) +
      (j.matchNote ? `<p class="match-note big">✨ ${MATCH_NOTE}</p>` : "") +
      `<div class="detail-apply"><a class="btn btn-primary apply-btn"${pjData(j)} href="${escapeHTML(jobApply(j) || "#")}" target="_blank" rel="noopener">Apply →</a></div>`;
    if (j.matchNote) {
      const p = document.querySelector(".apply-card > p");
      if (p) p.textContent = MATCH_NOTE;
    }
    if (j.posted) {
      const p = document.querySelector(".apply-card > p");
      if (p) p.textContent = "Apply directly with the employer. U Hirable does not take part in the hiring.";
    }
    addSimilarJobs(j.title, j.countries);
  }
}

// Nav dropdown (For Job Seekers): click to open on touch screens
document.querySelectorAll(".dd-t").forEach((b) => {
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    const d = b.parentElement;
    document.querySelectorAll(".dd.open").forEach((x) => { if (x !== d) x.classList.remove("open"); });
    d.classList.toggle("open");
    b.setAttribute("aria-expanded", d.classList.contains("open"));
  });
});
document.addEventListener("click", () => document.querySelectorAll(".dd.open").forEach((d) => d.classList.remove("open")));

// ---------- Header search: rotating placeholder ----------
(function(){
  const q=document.getElementById("hs-q");
  if(!q)return;
  const items=["Search career guides","Search CV tools","Search walk-in interviews","Search remote jobs","Search visa sponsors","Search job sites","Search CV templates","Search hiring events","Search hiring partners","Search immigration experts"];
  let i=0;
  setInterval(()=>{if(document.activeElement===q||q.value)return;i=(i+1)%items.length;q.placeholder=items[i];},2200);
})();

// ---------- Site search (header) ----------
(function(){
  const q=document.getElementById("hs-q"),res=document.getElementById("hs-res");
  if(!q)return;
  let loading=null;
  const load=()=>loading||(loading=new Promise(r=>{if(window.SEARCH_INDEX)return r();const s=document.createElement("script");s.src=UA_BASE+"search-index.js?v=66";s.onload=r;s.onerror=r;document.head.appendChild(s);}));
  const esc=(s="")=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const norm=s=>String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"");
  const ORDER={"Page":0,"Job":1,"CV Tool":2,"Career Tool":3,"Hiring Partner":4,"Job Site":5,"Event":6};
  function run(){
    const v=norm(q.value.trim());
    if(v.length<2||!window.SEARCH_INDEX){res.hidden=true;return;}
    const words=v.split(/\s+/);
    const hits=window.SEARCH_INDEX.map(e=>{const t=norm(e.t),all=t+" "+norm(e.d)+" "+norm(e.k);
      if(!words.every(w=>all.includes(w)))return null;
      let s=0;if(t.startsWith(v))s+=6;if(t.includes(v))s+=3;words.forEach(w=>{if(t.includes(w))s+=2;});
      return {e,s};}).filter(Boolean).sort((a,b)=>b.s-a.s||ORDER[a.e.k]-ORDER[b.e.k]).slice(0,8);
    // last row: every job with this word, from our own cards and the live job feeds (the Search Jobs page)
    const all=`<a class="hs-all" href="/jobs?q=${encodeURIComponent(q.value.trim())}"><span class="hs-k k-job">Search</span><span class="hs-t"><b>Search all jobs for “${esc(q.value.trim())}”</b><small>Our jobs and live jobs from job sites, all countries</small></span><i>→</i></a>`;
    res.innerHTML=(hits.length?hits.map(({e})=>`<a href="${esc(e.u)}"${e.x?' target="_blank" rel="noopener"':""}><span class="hs-k k-${esc(e.k.replace(/\s+/g,"-").toLowerCase())}">${esc(e.k)}</span><span class="hs-t"><b>${esc(e.t)}</b><small>${esc(e.d)}</small></span>${e.x?"<i>↗</i>":""}</a>`).join("")
      :"")+all;
    res.hidden=false;
  }
  q.addEventListener("focus",()=>load().then(run));
  q.addEventListener("input",()=>load().then(run));
  q.addEventListener("keydown",e=>{
    const links=[...res.querySelectorAll("a")];const i=links.indexOf(document.activeElement);
    if(e.key==="Enter"&&links[0]){e.preventDefault();(res.querySelector("a.hs-all")||links[0]).click();}
    if(e.key==="ArrowDown"&&links[0]){e.preventDefault();links[0].focus();}
    if(e.key==="Escape"){res.hidden=true;q.blur();}
  });
  res.addEventListener("keydown",e=>{const links=[...res.querySelectorAll("a")];const i=links.indexOf(document.activeElement);
    if(e.key==="ArrowDown"){e.preventDefault();(links[i+1]||links[i]).focus();}
    if(e.key==="ArrowUp"){e.preventDefault();i>0?links[i-1].focus():q.focus();}});
  document.addEventListener("click",e=>{if(!e.target.closest(".hsearch"))res.hidden=true;});
})();

// ---------- U Hirable assistant (rule-based, no AI, works offline) ----------
(function () {
  if (document.getElementById("ua-btn")) return;
  const WA = "https://whatsapp.com/channel/0029VbEDfrB7oQhYTHsf582Q", BASE = "";
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>';
  const btn = document.createElement("button"); btn.id = "ua-btn"; btn.className = "ua-btn"; btn.type = "button"; btn.setAttribute("aria-label", "Ask Lilo"); btn.className += " img"; btn.innerHTML = "<span class=\"lilo-av\"><img src=\"" + UA_BASE + "lilo-girl.webp?v=3\" alt=\"\"><svg class=\"lilo-hand\" viewBox=\"0 0 40 44\" aria-hidden=\"true\"><path d=\"M10 24 V12 a3 3 0 0 1 6 0 V8 a3 3 0 0 1 6 0 v2 a3 3 0 0 1 6 0 v4 a3 3 0 0 1 6 0 v12 a12 12 0 0 1 -24 0z\" fill=\"#fff\" stroke=\"#c9cffd\" stroke-width=\"2\"/><circle cx=\"22\" cy=\"30\" r=\"4\" fill=\"#4fb6ff\"/></svg><i class=\"lilo-hi\">Hi!</i></span><span>Ask Lilo</span>";
  const panel = document.createElement("div"); panel.className = "ua-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Lilo, the U Hirable assistant");
  panel.innerHTML = `<div class="ua-head"><span class="ua-face"><img src="${UA_BASE}lilo-girl.webp?v=3" alt="" width="46" height="46"></span><div><b>Lilo</b><small>Your U Hirable guide. Ask about jobs, visas, CV tools or job sites</small></div><button type="button" aria-label="Close">✕</button></div>
    <div class="ua-log" id="ua-log"></div>
    <div class="ua-chips" id="ua-chips"></div>
        <form class="ua-in" id="ua-form"><label class="ua-clip" title="Upload your CV, get matched" aria-label="Upload your CV"><input type="file" id="ua-file" accept=".pdf,.docx,.txt" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1 12.3 20.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.1a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></label><input id="ua-q" type="text" placeholder="Ask Lilo, or 📎 upload your CV" autocomplete="off"><button type="submit">Send</button></form>`;
  // No Lilo button on the pages (floating or footer). It stays in the page, hidden, so links such as "Ask Lilo" on CV Match can still open the panel.
  btn.hidden = true; document.body.appendChild(btn);
  document.body.appendChild(panel);
  const log = panel.querySelector("#ua-log"), chips = panel.querySelector("#ua-chips"), form = panel.querySelector("#ua-form"), q = panel.querySelector("#ua-q");
  const CHIPS = ["Remote Jobs", "Visa Sponsorship", "CV Tools", "Career Boost", "Job Sites", "Events", "Hire Talent", "Post a Job"];
  // The conversation is kept, so leaving the site and coming back shows the same chat.
  const KEEP = "uh-lilo"; let kept = [], restoring = false;
  // Kept on the device for 24 hours (so it is also there when the site is opened from a home-screen shortcut), then removed.
  const DAY = 24 * 60 * 60 * 1000, REOPEN = 2 * 60 * 60 * 1000;
  const persist = () => { try { localStorage.setItem(KEEP, JSON.stringify({ t: Date.now(), open: panel.classList.contains("open"), log: kept.slice(-30), hist: (typeof hist !== "undefined" ? hist : []).slice(-8) })); } catch (e) {} };
  const say = (html, me) => { const d = document.createElement("div"); d.className = "ua-m " + (me ? "me" : "bot"); d.dir = "auto"; if (me) d.textContent = html; else d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; if (!restoring) { kept.push({ me: !!me, html: String(html).slice(0, 6000) }); persist(); } };
  const setChips = (list) => { chips.innerHTML = list.map((c) => `<button type="button">${escapeHTML(c)}</button>`).join(""); };
  chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ask(b.textContent); });
  const L = (t, u) => `<a href="${/^https?:/.test(u) ? u : UA_BASE + u}">${t}</a>`;
  let idx = null, loading = null;
  const loadIdx = () => loading || (loading = new Promise((r) => { if (window.SEARCH_INDEX) { idx = window.SEARCH_INDEX; return r(); } const s = document.createElement("script"); s.src = UA_BASE + "search-index.js?v=66"; s.onload = () => { idx = window.SEARCH_INDEX || []; r(); }; s.onerror = r; document.head.appendChild(s); }));
  const find = (words, kinds, n) => (idx || []).filter((e) => (!kinds || kinds.includes(e.k)) && words.some((w) => (e.t + " " + e.d).toLowerCase().includes(w))).slice(0, n || 5);
  const list = (items) => items.length ? "<ul>" + items.map((e) => `<li>${L(escapeHTML(e.t), e.u)}${e.d ? " <small>· " + escapeHTML(e.d) + "</small>" : ""}</li>`).join("") + "</ul>" : "";
  const COUNTRIES = ["egypt", "uae", "dubai", "saudi", "riyadh", "qatar", "kuwait", "bahrain", "oman", "jordan", "morocco", "tunisia", "nigeria", "kenya", "south africa", "united states", "usa", "us", "canada", "uk", "united kingdom", "london", "ireland", "germany", "france", "netherlands", "spain", "portugal", "poland", "italy", "india", "pakistan", "singapore", "australia", "japan", "korea", "china", "philippines", "thailand", "indonesia", "brazil", "mexico", "europe", "gulf", "africa", "asia", "remote"];
  const ALIAS = { usa: "united states", us: "united states", uk: "united kingdom", dubai: "uae", riyadh: "saudi", london: "united kingdom" };
  const AR_COUNTRIES = { "مصر": "egypt", "الامارات": "uae", "دبي": "uae", "ابوظبي": "uae", "السعوديه": "saudi", "السعودية": "saudi", "الرياض": "saudi", "جده": "saudi", "قطر": "qatar", "الكويت": "kuwait", "البحرين": "bahrain", "عمان": "oman", "الاردن": "jordan", "المغرب": "morocco", "تونس": "tunisia", "نيجيريا": "nigeria", "كينيا": "kenya", "جنوب افريقيا": "south africa", "امريكا": "united states", "الولايات المتحده": "united states", "كندا": "canada", "بريطانيا": "united kingdom", "انجلترا": "united kingdom", "لندن": "united kingdom", "ايرلندا": "ireland", "المانيا": "germany", "فرنسا": "france", "هولندا": "netherlands", "اسبانيا": "spain", "البرتغال": "portugal", "بولندا": "poland", "ايطاليا": "italy", "الهند": "india", "باكستان": "pakistan", "سنغافوره": "singapore", "استراليا": "australia", "اليابان": "japan", "كوريا": "korea", "الصين": "china", "الفلبين": "philippines", "تايلاند": "thailand", "اندونيسيا": "indonesia", "البرازيل": "brazil", "المكسيك": "mexico", "اوروبا": "europe", "الخليج": "gulf", "افريقيا": "africa", "اسيا": "asia" };
  const norm = (x) => x.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[ً-ْـ]/g, "");
  function reply(text) {
    const t = norm(text.toLowerCase().trim()); const ar = /[؀-ۿ]/.test(t);
    const has = (...w) => w.some((x) => t.includes(norm(x)));
    const WAL = L(ar ? "واتساب" : "WhatsApp", WA);
    if ((/(^|[^a-z])(hi|hello|hey)([^a-z]|$)/.test(t) || has("مرحبا", "اهلا", "السلام", "هاي", "ازيك")) && t.length < 25) return (ar ? "أهلاً! أنا Lilo. ارفع السي في وهلاقيلك أقرب وظايف ليك في ثواني، أو اسألني عن وظايف ريموت، أو وظايف فيها فيزا، أو أدوات سي في مجانية، أو مواقع التوظيف في بلدك." : "Hi, I'm Lilo! Upload your CV and I'll find your closest roles in seconds, or ask me about remote jobs, visas, free CV tools and job sites.");
    if (has("visa", "sponsor", "h1b", "h-1b", "relocat", "فيزا", "كفاله", "اقامه", "تأشيره", "تاشيره", "سفر", "هجره")) return (ar ? "دي الوظايف اللي فيها كفالة فيزا أو بتقبل نقل فيزا: " : "These roles sponsor a work visa or accept a visa transfer: ") + L(ar ? "وظايف فيها فيزا" : "Jobs with visa sponsorship", "/visa-sponsorship-jobs") + (ar ? "<br>اقرا سطر \"Who can apply\" في كل وظيفة قبل ما تقدّم." : "<br>Always read the \"Who can apply\" line on each job before applying.");
    if (has("train ai", "ai training", "training ai", "clickworker", "mercor", "terac", "micro task", "microtask", "small task", "side income", "extra income", "survey", "تدريب الذكاء", "مهام صغير", "دخل جانبي", "دخل اضافي", "استبيان")) return (ar ? "في 3 منصات بتدفع على شغل الـ AI من البيت: Mercor و Terac للي عندهم خبرة في مجال، و Clickworker لمهام صغيرة من الموبايل (استبيانات، تسجيل صوت، صور، تجربة تطبيقات). التفاصيل والدول وطرق القبض هنا: " : "Three platforms pay for AI work from home: Mercor and Terac for people with experience in a field, and Clickworker for small tasks from your phone (surveys, voice recordings, photos, app testing). Details, countries and payment methods: ") + L("Get Paid to Train AI", "/get-paid-to-train-ai");
    if (has("remote", "work from home", "wfh", "anywhere", "ريموت", "من البيت", "عن بعد", "اونلاين", "اون لاين", "من المنزل")) return (ar ? "كل الوظايف الريموت هنا، وكل وظيفة مكتوب عليها الدول المسموح تقدّم منها: " : "All fully remote roles are here, each showing the countries you can apply from: ") + L(ar ? "وظايف ريموت" : "Remote jobs", "/remote-jobs") + "<br>" + (ar ? "وكمان مواقع الوظايف الريموت: " : "More remote job sites: ") + L(ar ? "مواقع الوظايف الريموت" : "Job Sites → Remote", "/job-sites");
    if (has("career boost", "boost", "كارير بوست")) return (ar ? "أدوات تساعدك تتوظف أسرع (لينكدإن، تقديم أوتوماتيك، فحص السي في)، وكل أداة مكتوب عليها العرض بتاعها: " : "Tools that help you get hired faster (LinkedIn, auto-apply, resume checks), each with its offer: ") + L("Career Boost", "/career-boost");
    if (has("cv", "resume", "ats", "cover letter", "سي في", "سيره", "سيفي", "cv ", "الcv", "ريزومي")) return (ar ? "أدوات مجانية تبني بيها السي في وتتأكد إنه يعدّي الـ ATS (كل أداة مكتوب عليها إيه المجاني فيها): " : "Free tools to build your CV and check it passes ATS filters (each one shows what's free): ") + L(ar ? "أدوات السي في" : "CV Tools", "/cv-tools") + (ar ? "<br>وعايز تعرف لو السي في مناسب لوظيفة معينة؟ " + L("CV Match Checker", "/cv-match") + " بيقولك في 30 ثانية.<br>أو ارفع السي في هنا من 📎 وهطابقه بالوظايف المفتوحة.<br>نصيحة: خلي أول تلت في السي في مطابق لعنوان الوظيفة وكلماتها." : "<br>Checking your CV against one job ad? Use the " + L("CV Match Checker", "/cv-match") + " (30 seconds).<br>Or upload your CV here with the 📎 clip and I'll match it to open roles.<br>Tip: match the top third of your CV to the job title and keywords.");
    if (has("linkedin", "profile", "لينكد", "بروفايل")) return (ar ? "عشان الريكروترز يلاقوك على لينكدإن: حط عنوان واضح فيه الوظيفة اللي بتدور عليها، وفعّل Open to Work، وانشر مرة في الأسبوع. وتابع " : "To get found by recruiters on LinkedIn: use a clear headline with the role you want, turn on Open to Work, and post once a week. Also follow ") + L(ar ? "U Hirable على لينكدإن" : "U Hirable on LinkedIn", "https://www.linkedin.com/company/uhirable") + (ar ? " عشان الوظايف الأسبوعية." : " for weekly roles.");
    if (has("hire talent", "browse talent", "find talent", "find candidates", "عايز مرشحين", "ادور على مرشحين")) return (ar ? "تقدر تتصفح المرشحين اللي متاحين للشغل دلوقتي: " : "Browse candidates who are open to work right now: ") + L(ar ? "المرشحين المتاحين" : "Browse Talents", "/open-to-work") + (ar ? "، أو انشر وظيفتك مجاناً والمتقدمين يوصلوا ليك مباشرة: " : ", or post your job for free and candidates apply to you directly: ") + L(ar ? "انشر وظيفة" : "Post a Job", "/post-a-job");
    if (has("hire", "recruit", "post a job", "employer", "candidates", "توظيف", "اوظف", "محتاج موظف", "عاوز موظف", "عايز موظف", "مرشحين")) return (ar ? "عايز توظف؟ انشر وظيفتك مجاناً، والمتقدمين يبعتولك مباشرة: " : "Hiring? Post your job for free. Candidates apply to you directly: ") + L(ar ? "انشر وظيفة مجاناً" : "Post a Job", "/post-a-job") + "<br>" + (ar ? "وأدوات التوظيف والرواتب بعروض خاصة: " : "Hiring, payroll and EOR tools with exclusive perks: ") + L(ar ? "شركاء التوظيف" : "Hiring Partners", "/partners");
    if (has("partner", "payroll", "eor", "oyster", "staffing", "ats software", "crm")) return "Hiring tools with exclusive perks (EOR, payroll, staffing, recruiting software): " + L("Hiring Partners", "/partners");
    if (has("event", "conference", "fair", "summit", "معرض", "مؤتمر", "فعاليات", "ايفنت")) return (ar ? "فعاليات التوظيف ومعارض الوظايف ومؤتمرات الـ HR حوالين العالم: " : "Hiring events, career fairs and HR conferences around the world: ") + L(ar ? "الفعاليات" : "Events", "/events");
    if (has("newsletter", "subscribe", "shortlist", "نشره", "نيوزليتر")) return (ar ? "نشرتنا الأسبوعية اسمها The Shortlist على لينكدإن: " : "Our weekly newsletter is The Shortlist, on LinkedIn: ") + L(ar ? "U Hirable على لينكدإن" : "U Hirable on LinkedIn", "https://www.linkedin.com/company/uhirable") + (ar ? ". كل عدد فيه أدوات مجانية ونصايح سي في ومين يقدر يقدّم فعلًا." : ". Each issue: free tools, CV tips and who can actually apply.");
    if (has("contact", "whatsapp", "email", "talk", "human", "تواصل", "واتس", "ايميل", "اكلم حد", "كلمني", "بني ادم")) return (ar ? "تقدر تكلمنا على " : "You can reach us on ") + WAL + (ar ? " أو إيميل " : " or email ") + "<a href=\"mailto:hello@uhirable.com\">hello@uhirable.com</a>.";
    let c = COUNTRIES.filter((x) => new RegExp("(^|[^a-z])" + x + "($|[^a-z])").test(t)).sort((a, b) => b.length - a.length)[0];
    if (!c) { const k = Object.keys(AR_COUNTRIES).find((x) => t.includes(norm(x))); if (k) c = AR_COUNTRIES[k]; }
    // The live job search for the country (and field) named in the message, e.g. "accounting jobs in Egypt" or a salary question about Dubai.
    const JC = { "united states": "United States", egypt: "Egypt", bahrain: "Bahrain", kuwait: "Kuwait", qatar: "Qatar", saudi: "Saudi Arabia", uae: "United Arab Emirates", "united kingdom": "United Kingdom", canada: "Canada", germany: "Germany", india: "India", pakistan: "Pakistan", "south africa": "South Africa", spain: "Spain", philippines: "Philippines", indonesia: "Indonesia", kenya: "Kenya", oman: "Oman", nigeria: "Nigeria", australia: "Australia", france: "France", netherlands: "Netherlands", ireland: "Ireland", singapore: "Singapore", malaysia: "Malaysia", brazil: "Brazil", belgium: "Belgium", portugal: "Portugal", mexico: "Mexico", greece: "Greece" };
    const liveJobs = (() => {
      const name = c && JC[ALIAS[c] || c]; if (!name) return null;
      const F = { "حسابات": "accounting", "محاسب": "accountant", "مدير تسويق": "marketing manager", "تسويق": "marketing", "مدير مبيعات": "sales manager", "مبيعات": "sales", "خدمه عملاء": "customer service", "مهندس": "engineer", "هندسه": "engineering", "تمريض": "nurse", "ممرض": "nurse", "موارد بشريه": "hr", "مبرمج": "developer", "برمجه": "developer", "مدرس": "teacher", "تدريس": "teacher", "سواق": "driver", "سائق": "driver", "دكتور": "doctor", "طبيب": "doctor", "صيدل": "pharmacist", "تصميم": "designer", "مصمم": "designer", "بيانات": "data", "داتا": "data", "اداره": "manager", "مدير": "manager", "سكرتار": "secretary", "استقبال": "receptionist", "شيف": "chef", "امن": "security", "كول سنتر": "call center", "ترجمه": "translator" };
      const SKIP = new Set("job jobs work working role roles vacancy vacancies hiring career careers want need looking find search show give get please for the and any some with from into near about there here open new latest best me my i in at a an to of is are how much what salary salaries pay paid average does do exactly".split(" "));
      const fk = Object.keys(F).sort((a, b) => b.length - a.length).find((k) => t.includes(norm(k)));
      const used = new Set((c + " " + (ALIAS[c] || "") + " " + name.toLowerCase() + " dubai riyadh london").split(" "));
      const field = fk ? F[fk] : (t.match(/[a-z][a-z+#.]{1,}/g) || []).filter((w) => !SKIP.has(w) && !used.has(w)).slice(0, 3).join(" ");
      const label = field ? (ar ? `وظايف ${escapeHTML(field)} في ${escapeHTML(name)}` : `${escapeHTML(field)} jobs in ${escapeHTML(name)}`) : (ar ? `الوظايف المفتوحة في ${escapeHTML(name)}` : `Open jobs in ${escapeHTML(name)}`);
      return { name, field, label, url: "/jobs?country=" + encodeURIComponent(name) + (field ? "&q=" + encodeURIComponent(field) : "") };
    })();
    if (has("salary", "pay", "مرتب", "راتب", "فلوس", "بيدفع", "الاجر")) return (ar ? "كل وظيفة في " : "Every role on ") + (liveJobs ? L(liveJobs.label, liveJobs.url) : L(ar ? "الوظايف المفتوحة" : "Search Jobs", "/jobs")) + (ar ? " مكتوب على الكارت بتاعها نطاق المرتب، فتقدر تفلتر قبل ما تقدّم." : " shows the salary range on its card, so you can filter before you apply.");
    if (has("free", "مجاني", "ببلاش", "مجانا", "بلاش")) return (ar ? "كل حاجة على U Hirable مجانية: الوظايف، وأنا، ومطابقة السي في. وفي أدوات مجانية بالكامل أو ليها خطة مجانية هنا: " : "Everything on U Hirable is free: the jobs, me, and the CV match. Tools that are 100% free or have a free plan are here: ") + L(ar ? "أدوات السي في" : "CV Tools", "/cv-tools") + " · " + L("Career Boost", "/career-boost");
    const wantsSites = has("job site", "job board", "where to search", "sites", "websites", "مواقع", "موقع", "ادور فين", "ابحث فين", "منين");
    // "accounting jobs in Egypt": the live job search for that country and field comes first; job sites only when they ask for sites.
    if (liveJobs && !wantsSites) return (ar ? "دي الوظايف المفتوحة دلوقتي" + (liveJobs.field ? " في مجالك" : "") + ":" : "Here are the live jobs" + (liveJobs.field ? " in your field" : "") + ":") + "<br><b>" + L(liveJobs.label + (ar ? " ←" : " →"), liveJobs.url) + "</b><br><br>" + (ar ? "ولو عايز مواقع توظيف في نفس البلد: " : "Job sites for the same country: ") + L(ar ? "مواقع التوظيف" : "Job sites", "/job-sites");
    if (c || wantsSites) {
      const key = ALIAS[c] || c; const sites = key ? find([key], ["Job Site"], 6) : [], jobs = key ? find([key], ["Job"], 4) : [];
      let out = key ? (ar ? `ده اللي لقيته لـ <b>${escapeHTML(key)}</b>:` : `Here's what I found for <b>${escapeHTML(key)}</b>:`) : (ar ? "مواقع التوظيف حسب المنطقة (100+ موقع): " : "Browse 100+ job sites by region: ") + L(ar ? "مواقع التوظيف" : "Job Sites", "/job-sites");
      if (jobs.length) out += "<br><b>" + (ar ? "وظايف مفتوحة" : "Open roles") + "</b>" + list(jobs);
      if (sites.length) out += "<br><b>" + (ar ? "مواقع توظيف" : "Job sites") + "</b>" + list(sites);
      if (key && !jobs.length && !sites.length) out += (ar ? " مفيش حاجة محددة لسه. جرب " : " nothing specific yet. Try ") + L(ar ? "الوظايف المفتوحة" : "Search Jobs", "/jobs") + (ar ? " أو " : " or ") + L(ar ? "مواقع التوظيف" : "Job Sites", "/job-sites") + ".";
      else if (key) out += "<br>" + L(ar ? "كل مواقع التوظيف ←" : "All job sites →", "/job-sites");
      return out;
    }
    if (has("job", "role", "vacanc", "hiring", "وظيف", "وظايف", "شغل", "شغلانه", "فرص", "عمل", "فرصه", "تقديم", "اقدم", "تدريب", "انترن")) {
      const r = find(t.split(/\s+/).filter((w) => w.length > 3 && !/^(وظيف|وظايف|شغل|عمل|فرص)/.test(w)), ["Job"], 5);
      return r.length ? (ar ? "وظايف قريبة من اللي بتدور عليه:" : "Roles matching your search:") + list(r) + L(ar ? "كل الوظايف المفتوحة ←" : "See all open roles →", "/jobs") : (ar ? "كل الوظايف المفتوحة هنا: " : "Browse all open roles here: ") + L(ar ? "الوظايف المفتوحة" : "Search Jobs", "/jobs") + (ar ? " — فلتر بالدولة أو ابحث بعنوان الوظيفة. أو ارفع السي في وهطابقه ليك." : " — filter by country or search a title. Or upload your CV and I'll match it for you.");
    }
    const r = find(t.split(/\s+/).filter((w) => w.length > 3), null, 5);
    if (r.length) return (ar ? "ده اللي لقيته:" : "Here's what I found:") + list(r);
    return (ar ? "مش فاهم السؤال ده للأسف. جرب: ريموت، فيزا، سي في، مواقع وظايف، أو اسم دولة. أو كلمنا على " : "I didn't catch that. Try: remote, visa, CV, job sites, or a country name. Or message us on ") + WAL + ".";
  }

  // ---- CV match (runs fully in the browser; the file is never uploaded) ----
  const fileIn = panel.querySelector("#ua-file");
  const STOP = new Set("the and for with that this from your you are our will have has not but can all any more than into over per via each new who their they them its was were been being also such as of to in on at by an a or is it be we us i".split(" "));
  const tokens = (t) => (t.toLowerCase().match(/[a-z][a-z0-9+#.\-]{1,}/g) || []).filter((w) => !STOP.has(w));
  const SKILLS = ["python","sql","java","javascript","typescript","react","node","aws","gcp","azure","snowflake","databricks","dbt","airflow","kafka","spark","excel","powerpoint","tableau","power bi","looker","salesforce","hubspot","figma","sketch","product","design","marketing","sales","account executive","sdr","bdr","gtm","partnerships","finance","accounting","controller","cpa","fp&a","quickbooks","netsuite","machine learning","ml","ai","llm","nlp","data engineer","data scientist","analyst","devops","kubernetes","docker","terraform","security","recruiter","talent","hr","operations","project manager","product manager","engineering manager","full stack","backend","frontend","mobile","ios","android","go","rust","c++","c#",".net","php","ruby","scala","r","matlab","statistics","real estate","private equity","investment banking","consulting","law","legal","nurse","teacher","customer support","customer success","supply chain","logistics","edi","fintech","mortgage","healthcare","saas"];
  function matchCV(text) {
    const low = text.toLowerCase(); const cvTok = new Set(tokens(text));
    const mySkills = SKILLS.filter((k) => low.includes(k));
    const years = (low.match(/(\d{1,2})\+?\s*(?:years|yrs)/) || [])[1];
    const ALL = (typeof JOBS !== "undefined" ? JOBS : (window.JOBS || []));
    const scored = ALL.map((j) => {
      const jt = `${j.title} ${j.industry || ""} ${j.brief || ""} ${j.overview || ""} ${(j.requirements || []).join(" ")} ${(j.responsibilities || []).join(" ")}`;
      const jl = jt.toLowerCase(); const jTok = [...new Set(tokens(jt))];
      const jSkills = SKILLS.filter((k) => jl.includes(k));
      const hitSkills = jSkills.filter((k) => low.includes(k));
      const titleHit = tokens(j.title).filter((w) => cvTok.has(w)).length;
      const overlap = jTok.filter((w) => cvTok.has(w)).length;
      const score = hitSkills.length * 12 + titleHit * 15 + Math.min(overlap, 40);
      const pct = Math.min(96, Math.round(score / (jSkills.length * 12 + tokens(j.title).length * 15 + 40) * 100));
      return { j, pct, missing: jSkills.filter((k) => !low.includes(k)).slice(0, 5), hit: hitSkills };
    }).filter((x) => x.pct > 12).sort((a, b) => b.pct - a.pct).slice(0, 3);
    let out = `<b>Your CV:</b> ${mySkills.length ? mySkills.slice(0, 8).map(escapeHTML).join(", ") : "I couldn't find clear skills"}${years ? ` · ${escapeHTML(years)}+ years` : ""}.<br>`;
    if (!scored.length) return out + `No close match in our open roles right now. Try the ${L("Remote jobs", "/remote-jobs")} page, or strengthen your CV with ${L("CV Tools", "/cv-tools")}.`;
    out += `<b>Your top matches:</b><ul>` + scored.map((x) => `<li>${L(escapeHTML(x.j.title + " · " + x.j.company), x.j.page || "/jobs")} <span class="k">${x.pct}% match</span>${x.missing.length ? `<br><small>Missing keywords: ${x.missing.map(escapeHTML).join(", ")}</small>` : ""}</li>`).join("") + "</ul>";
    out += `Add the missing keywords with ${L("SkillSyncer", "/career-boost")} (free), then apply.`;
    return out;
  }
  async function readDocx(f) {
    // .docx is a zip: pull word/document.xml and strip tags (no external library needed)
    const buf = new Uint8Array(await f.arrayBuffer()); const ds = new DecompressionStream("deflate-raw");
    const view = new DataView(buf.buffer); let i = 0, found = null;
    while (i < buf.length - 30) { if (view.getUint32(i, true) !== 0x04034b50) break; const comp = view.getUint16(i + 8, true), csz = view.getUint32(i + 18, true), nl = view.getUint16(i + 26, true), el = view.getUint16(i + 28, true); const name = new TextDecoder().decode(buf.subarray(i + 30, i + 30 + nl)); const data = buf.subarray(i + 30 + nl + el, i + 30 + nl + el + csz); if (name === "word/document.xml") { found = { comp, data }; break; } i += 30 + nl + el + csz; }
    if (!found) throw new Error("nodoc");
    let xml;
    if (found.comp === 0) xml = new TextDecoder().decode(found.data);
    else { const r = new Blob([found.data]).stream().pipeThrough(ds); xml = await new Response(r).text(); }
    const txt = xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, " ");
    try {
      const n = (re) => (xml.match(re) || []).length;
      const fonts = [...new Set([...xml.matchAll(/w:ascii="([^"]+)"/g)].map((m) => m[1]))];
      const words = txt.trim().split(/\s+/).length, breaks = n(/<w:br [^>]*w:type="page"/g);
      window.UA_lastMeta = { docx: true, pages: Math.max(breaks + 1, Math.ceil(words / 550)), images: n(/<w:drawing>|<w:pict>|<w:pict /g), tables: n(/<w:tbl>/g), textBoxes: n(/<w:txbxContent>/g), fonts, chars: txt.length, cols: false, sideDates: false };
    } catch (e) {}
    return txt;
  }
  async function readPdf(f) {
    if (!window.pdfjsLib) { await new Promise((r, j) => { const s = document.createElement("script"); s.type = "module"; s.textContent = 'import * as p from "./lib-pdf.mjs"; window.pdfjsLib = p; window.dispatchEvent(new Event("pdfjs-ready"));'; window.addEventListener("pdfjs-ready", r, { once: true }); s.onerror = j; document.head.appendChild(s); setTimeout(() => j(new Error("timeout")), 15000); }); }
    const pdfjs = window.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = "lib-pdf.worker.mjs";
    const rawBuf = await f.arrayBuffer(); const doc = await pdfjs.getDocument({ data: rawBuf.slice(0) }).promise; let t = "";
    const meta = { pages: doc.numPages, images: 0, fonts: new Set(), cols: false, textItems: 0 };
    for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
      const pg = await doc.getPage(i); const c = await pg.getTextContent(); t += c.items.map((x) => x.str).join(" ") + "\n";
      meta.textItems += c.items.filter((x) => x.str.trim()).length; meta.chars = (meta.chars || 0) + c.items.reduce((a, x) => a + x.str.length, 0);
      try { const vp = pg.getViewport({ scale: 1 }); const items = c.items.filter((x) => x.str.trim().length > 2).map((x) => ({ x0: x.transform[4], x1: x.transform[4] + (x.width || 0), y: Math.round(x.transform[5]), len: x.str.trim().length, s: x.str }));
        if (items.length > 12) { const xs = items.map((i) => i.x0).sort((a, b) => a - b); const margin = xs[Math.floor(xs.length * 0.05)];
          // a gutter: a vertical band with no text crossing it, with many rows having text on both sides
          let best = null; for (let gx = margin + vp.width * 0.12; gx < vp.width * 0.75; gx += vp.width * 0.02) { const L = items.filter((i) => i.x1 <= gx + 2), R = items.filter((i) => i.x0 >= gx - 2); if (L.length + R.length < items.length - 1) continue; if (L.length < 5 || R.length < 5) continue; const rows = L.filter((l) => R.some((r) => Math.abs(r.y - l.y) < 4)).length; if (rows >= 5 && (!best || rows > best.rows)) best = { gx, L, R, rows }; }
          if (best) { const narrow = best.L.reduce((a, i) => a + i.len, 0) / best.L.length <= best.R.reduce((a, i) => a + i.len, 0) / best.R.length ? best.L : best.R; const datey = narrow.filter((i) => /\b(19|20)\d\d\b|present|current/i.test(i.s)).length; if (datey >= narrow.length * 0.5) meta.sideDates = true; else meta.cols = true; } } } catch (e) {}
      try { const ops = await pg.getOperatorList(); const OPS = pdfjs.OPS; meta.images += ops.fnArray.filter((o) => o === OPS.paintImageXObject || o === OPS.paintJpegXObject || o === OPS.paintImageXObjectRepeat || o === OPS.paintInlineImageXObject || o === OPS.paintImageMaskXObject).length; meta.opsOk = true; } catch (e) {}
      try { c.styles && Object.values(c.styles).forEach((st) => st.fontFamily && meta.fonts.add(st.fontFamily)); } catch (e) {}
    }
    if (!meta.opsOk) { try { const raw = new TextDecoder("latin1").decode(rawBuf); meta.images = (raw.match(/\/Subtype\s*\/Image\b/g) || []).length; } catch (e) {} }
    meta.fonts = [...meta.fonts]; window.UA_lastMeta = meta;
    return t;
  }
  async function readFile(f) {
    window.UA_lastMeta = null;
    if (/\.txt$/i.test(f.name)) return f.text();
    if (/\.docx$/i.test(f.name)) return readDocx(f);
    return readPdf(f);
  }
  window.UA_readFile = readFile;
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files[0]; if (!f) return; say("📄 " + f.name, true); say("Reading your CV…");
    try {
      await loadIdx();
      if (typeof JOBS === "undefined" && !window.JOBS) { const r = await fetch(UA_BASE + "jobs.js?v=42").then((x) => x.text()); window.JOBS = new Function(r + ";return JOBS;")(); }
      const text = await Promise.race([readFile(f), new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 20000))]);
      if (!text || text.trim().length < 80) throw new Error("empty");
      say(matchCV(text));
    } catch (e) { say("I couldn't read that file (" + (e && e.message === "timeout" ? "it took too long" : "no readable text") + "). Try a PDF or Word (.docx) with selectable text, or type your main skills here and I'll match them."); }
    fileIn.value = "";
  });
  // Lilo's answers come from the AI (/api/lilo). If it is unavailable, the built-in answers below are used instead.
  const hist = [];
  const mdSafe = (t) => escapeHTML(t)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, a, u) => `<a href="${u}"${/^https?:\/\/(www\.)?uhirable\.com/i.test(u) ? "" : ' target="_blank" rel="sponsored noopener noreferrer"'}>${a}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|\n)\s*[-*•]\s+/g, "$1• ").replace(/\n{2,}/g, "<br><br>").replace(/\n/g, "<br>");
  async function aiReply() {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6500);
    try {
      const r = await fetch("/api/lilo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: hist.slice(-8) }), signal: ctl.signal });
      if (!r.ok) return null;
      const j = await r.json();
      return j && typeof j.reply === "string" && j.reply.trim() ? j.reply.trim() : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }
  let busy = false;
  async function ask(text) {
    if (!text.trim() || busy) return; busy = true;
    say(text, true); q.value = ""; await loadIdx();
    hist.push({ role: "user", content: text });
    const wait = document.createElement("div"); wait.className = "ua-m bot ua-wait"; wait.textContent = "…"; log.appendChild(wait); log.scrollTop = log.scrollHeight;
    const ai = await aiReply();
    wait.remove();
    if (ai) { say(mdSafe(ai)); hist.push({ role: "assistant", content: ai }); }
    else { const out = reply(text); say(out); const d = document.createElement("div"); d.innerHTML = out; hist.push({ role: "assistant", content: d.textContent.slice(0, 600) }); }
    busy = false;
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(q.value); });
  let opened = false;
  const open = (quiet) => { panel.classList.add("open"); btn.setAttribute("aria-expanded", "true"); if (!opened) { opened = true; loadIdx(); say(reply("hi")); setChips(CHIPS); } if (!quiet) q.focus(); persist(); };
  const close = () => { panel.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); persist(); };
  // "Clear chat": removes the conversation from the screen and from the device.
  const clr = document.createElement("button"); clr.type = "button"; clr.className = "ua-clear"; clr.textContent = "Clear chat";
  panel.appendChild(clr);
  clr.addEventListener("click", () => { log.innerHTML = ""; kept = []; hist.length = 0; try { localStorage.removeItem(KEEP); } catch (e) {} say(reply("hi")); setChips(CHIPS); });
  // A round "Ask Lilo" button with Lilo's face, next to the search box at the top of every page.
  const hs = document.querySelector(".topbar .hsearch");
  if (hs && !document.getElementById("lilo-top")) {
    const tb = document.createElement("button"); tb.id = "lilo-top"; tb.className = "lilo-top"; tb.type = "button"; tb.title = "Ask Lilo"; tb.setAttribute("aria-label", "Ask Lilo");
    tb.innerHTML = '<img src="' + UA_BASE + 'lilo-girl.webp?v=3" alt="" width="40" height="40">';
    hs.insertAdjacentElement("afterend", tb);
    tb.addEventListener("click", () => (panel.classList.contains("open") ? close() : open()));
  }
  // Coming back to the site in the same tab: the earlier conversation is shown again, open if it was open.
  try {
    try { sessionStorage.removeItem(KEEP); } catch (e) {}
    let st = JSON.parse(localStorage.getItem(KEEP) || "null");
    if (st && (!st.t || Date.now() - st.t > DAY)) { localStorage.removeItem(KEEP); st = null; }
    if (st && Array.isArray(st.log) && st.log.length) {
      restoring = true; st.log.forEach((m) => say(m.html, m.me)); restoring = false;
      kept = st.log; if (Array.isArray(st.hist)) st.hist.forEach((m) => hist.push(m));
      opened = true; setChips(CHIPS); loadIdx();
      if (st.open && Date.now() - st.t < REOPEN) open(true);
    }
  } catch (e) { restoring = false; }
  btn.addEventListener("click", () => (panel.classList.contains("open") ? close() : open()));
  panel.querySelector(".ua-head button").addEventListener("click", close);
})();

// CV Match popup (loaded once on every page)
if (!window.UHCvPop && !document.querySelector('script[src$="cv-popup.js"]')) { const _cvs = document.createElement("script"); _cvs.src = UA_BASE + "cv-popup.js"; document.head.appendChild(_cvs); }

// WhatsApp channel clicks (home card, events strip, footer icon)
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest('a[href*="whatsapp.com/channel"]'); if (!a) return;
  const where = a.dataset.wa || (a.closest("footer") ? "footer" : "other");
  try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "wa-channel/" + where, title: "WhatsApp channel click: " + where, event: true }); } catch (err) {}
});

// Open to Work invitation: one line above the job list on the search page and on the "X jobs in <place>" pages.
(function () {
  var at = document.getElementById("all-jobs") || document.getElementById("pj-list");
  if (!at || document.getElementById("otw-line")) return;
  var a = document.createElement("a");
  a.id = "otw-line"; a.href = "/open-to-work#join";
  a.style.cssText = "display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;background:#0d1240;color:#fff;border-radius:14px;padding:11px 16px;margin:0 0 16px;font-weight:700;font-size:.92rem;text-decoration:none;text-align:center;line-height:1.4";
  a.innerHTML = '<span>Open to work? Add your free profile and let companies find you.</span><b style="color:#ffc93c;white-space:nowrap">Join as talent \u2192</b>';
  a.addEventListener("click", function () { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "open-to-work/line-click", title: "Open to Work line clicked", event: true }); } catch (e) {} });
  at.parentNode.insertBefore(a, at);
})();

// ---------- Google Analytics 4 ----------
// Loads for every visitor outside Europe. In Europe (EEA, UK, Switzerland) it loads only after the visitor says yes;
// until then nothing is sent to Google and no Analytics cookie is set. The answer is kept in this browser only.
(function () {
  var ID = "G-J5MHBCD21Q", KEY = "uh-ga-consent";
  var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var ask = /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe)|Arctic\/)/.test(tz);
  function load() {
    if (window.__uhGa) return; window.__uhGa = 1;
    window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
    gtag("js", new Date()); gtag("config", ID);
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID; document.head.appendChild(s);
  }
  var c = null; try { c = localStorage.getItem(KEY); } catch (e) {}
  if (!ask || c === "yes") return load();
  if (c === "no") return;
  function bar() {
    var d = document.createElement("div"); d.id = "uh-consent"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Analytics consent");
    d.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9998;max-width:560px;margin:0 auto;background:#0b1170;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 12px 32px rgba(5,11,63,.35);font-size:.88rem;line-height:1.45;display:flex;gap:12px;align-items:center;flex-wrap:wrap";
    d.innerHTML = '<span style="flex:1 1 240px">We use Google Analytics to count visits and see which pages help job seekers. <a href="' + UA_BASE + '/privacy" style="color:#ffc93c">Privacy policy</a></span><span style="display:flex;gap:8px"><button type="button" data-a="no" style="font:inherit;font-weight:700;border:1.5px solid rgba(255,255,255,.5);background:none;color:#fff;border-radius:10px;padding:8px 14px;cursor:pointer">No thanks</button><button type="button" data-a="yes" style="font:inherit;font-weight:800;border:0;background:#ffc93c;color:#0b1170;border-radius:10px;padding:8px 16px;cursor:pointer">OK</button></span>';
    d.addEventListener("click", function (e) { var b = e.target.closest("button[data-a]"); if (!b) return; try { localStorage.setItem(KEY, b.getAttribute("data-a")); } catch (x) {} d.remove(); if (b.getAttribute("data-a") === "yes") load(); });
    document.body.appendChild(d);
  }
  if (document.body) bar(); else document.addEventListener("DOMContentLoaded", bar);
})();

/* Sponsor list pages on phones: long notes above the list show two lines and open on tap, so the list is reached sooner. */
(function () {
  if (!window.matchMedia || !matchMedia("(max-width:720px)").matches) return;
  var notes = document.querySelectorAll(".gd.sp .gd-note");
  for (var i = 0; i < notes.length; i++) (function (n) {
    if (n.textContent.length < 160) return;
    n.classList.add("uh-clip");
    n.addEventListener("click", function (e) { if (n.classList.contains("uh-clip")) { n.classList.remove("uh-clip"); if (e.target.tagName !== "A") e.preventDefault(); } });
  })(notes[i]);
  /* When live jobs sit above the official list, a first link jumps straight to the list. */
  var jobs = document.querySelector("main #cv-jobs"), sw = document.querySelector(".gd.sp .sp-switch");
  if (jobs && sw) {
    var hs = document.querySelectorAll("main h2"), h = null;
    for (var k = 0; k < hs.length; k++) if (jobs.compareDocumentPosition(hs[k]) & 4 && !jobs.contains(hs[k])) { h = hs[k]; break; }
    if (h && !/question|source|how to use|other/i.test(h.textContent)) {
      if (!h.id) h.id = "the-list";
      var a = document.createElement("a"); a.className = "uh-jump"; a.href = "#" + h.id; a.textContent = "Go to the list \u2193"; sw.insertBefore(a, sw.firstChild);
    }
  }
})();

/* "Common questions" opens and closes like a tab (19 Dec 2026): the heading becomes a bar with an arrow, and the
   questions under it show only when the visitor clicks it. The questions stay in the page for search engines. */
(() => {
  // 20 Dec 2026 (Amel): every questions section on the site, not only "Common questions". A heading is turned into a tab
  // only when real questions (h3 or details) follow it, so a "Questions" heading over a single line stays as it is.
  const QH = /^(Common questions|Questions people ask|Questions|Questions consultants ask|Questions and answers|Questions about U Hirable)$/;
  const stop = (n) => n.nodeType === 1 && (n.tagName === "H2" || n.matches("section, details.faq-tab, .xl-bar"));
  const hasQs = (h) => { for (let n = h.nextSibling; n && !stop(n); n = n.nextSibling) if (n.nodeType === 1 && (n.tagName === "H3" || n.tagName === "DETAILS")) return true; return false; };
  const hs = [].filter.call(document.querySelectorAll("h2"), (h) => QH.test(h.textContent.trim()) && !h.className && !h.closest("details") && hasQs(h));
  if (!hs.length) return;
  const css = document.createElement("style");
  css.textContent = `details.faq-tab{margin:26px 0;border:1.5px solid #dde1ff;border-radius:18px;background:#fff;overflow:hidden}
details.faq-tab>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px}
details.faq-tab>summary::-webkit-details-marker{display:none}details.faq-tab>summary h2{margin:0!important}
details.faq-tab>summary::after{content:"";flex:none;width:12px;height:12px;border-right:3px solid #0112ff;border-bottom:3px solid #0112ff;transform:rotate(45deg) translateY(-3px);transition:transform .2s}
details.faq-tab[open]>summary::after{transform:rotate(-135deg) translateY(-3px)}details.faq-tab>div{padding:0 20px 8px}`;
  document.head.appendChild(css);
  hs.forEach((h) => {
    const d = document.createElement("details"); d.className = "faq-tab";
    const s = document.createElement("summary"); const box = document.createElement("div");
    h.parentNode.insertBefore(d, h); s.appendChild(h); d.appendChild(s); d.appendChild(box);
    let n = d.nextSibling;
    while (n && !stop(n)) { const nx = n.nextSibling; box.appendChild(n); n = nx; }
  });
})();

// 20 Dec 2026 (Amel): "Jobs with visa sponsorship in Germany and Europe" (euvisa.js, live jobs from Arbeitnow) on
// /visa-sponsorship-jobs and the Germany, Netherlands, Denmark and Finland pages.
(() => {
  if (!/^\/(visa-sponsorship-jobs|germany-|jobs-in-germany|jobs-for-international-students-germany|netherlands-recognised|denmark-fast-track|finland-certified)/.test(location.pathname)) return;
  const s = document.createElement("script"); s.src = "/euvisa.js?v=1"; s.defer = true; document.body.appendChild(s);
})();

// 20 Dec 2026 (Amel): live AI training jobs from OpenTrain AI (aitrain.js) on /get-paid-to-train-ai.
(() => {
  if (!/^\/get-paid-to-train-ai/.test(location.pathname)) return;
  const s = document.createElement("script"); s.src = "/aitrain.js?v=1"; s.defer = true; document.body.appendChild(s);
})();
