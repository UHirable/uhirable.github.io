// "Talk to someone who lives there" block, under the live jobs on pages that fix a country (<section id="cv-jobs" data-cc="ca">).
// Loaded by cvjobs.js. Two parts:
//   - for people planning to move: type a city and ask for a local there. Only the city is sent (/api/site/want), counted once per visitor per day.
//   - for people already living there: become a Local Expert on ask-someone-living-there.html (first month free).
// On guide pages for people already in the country (students, graduates, working holiday...) the "become a local" part comes first.
(() => {
  const box = document.getElementById("cv-jobs");
  if (!box || !box.dataset.cc || document.getElementById("lx")) return;
  const NAMES = { ca: "Canada", uk: "the UK", us: "the US", nz: "New Zealand", nl: "the Netherlands", au: "Australia", ie: "Ireland", de: "Germany",
    ae: "the UAE", za: "South Africa", ng: "Nigeria", in: "India", es: "Spain", eg: "Egypt", kw: "Kuwait", bh: "Bahrain", sa: "Saudi Arabia", qa: "Qatar",
    fr: "France", pt: "Portugal", be: "Belgium" };
  const CITIES = {
    ca: ["Toronto", "Vancouver", "Montreal", "Calgary", "Ottawa", "Edmonton", "Winnipeg", "Halifax"],
    uk: ["London", "Manchester", "Birmingham", "Leeds", "Glasgow", "Edinburgh", "Bristol", "Liverpool"],
    us: ["New York", "Houston", "Dallas", "Chicago", "Los Angeles", "Atlanta", "Seattle", "San Francisco"],
    au: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Canberra"],
    nz: ["Auckland", "Wellington", "Christchurch", "Hamilton"],
    ie: ["Dublin", "Cork", "Galway", "Limerick"],
    nl: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven"],
    de: ["Berlin", "Munich", "Frankfurt", "Hamburg", "Cologne", "Stuttgart"],
    ae: ["Dubai", "Abu Dhabi", "Sharjah"],
    za: ["Johannesburg", "Cape Town", "Durban", "Pretoria"],
    ng: ["Lagos", "Abuja", "Port Harcourt", "Ibadan"],
    in: ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"],
    es: ["Madrid", "Barcelona", "Valencia", "Malaga", "Seville"],
    eg: ["Cairo", "Alexandria", "Giza"],
    kw: ["Kuwait City"], bh: ["Manama"], sa: ["Riyadh", "Jeddah", "Dammam"], qa: ["Doha"],
  };
  // Guide pages read by people who already live in the country.
  const INSIDE = ["jobs-for-international-students-australia", "jobs-for-international-students-canada", "jobs-for-international-students-germany",
    "jobs-for-international-students-spain", "jobs-for-international-students-uk", "jobs-for-international-students-usa", "pgwp-jobs-canada",
    "graduate-visa-jobs-uk", "working-holiday-visa-jobs-australia", "uae-jobseeker-visa-jobs", "fresh-graduate-jobs-uae", "jobs-after-graduation-germany",
    "jobs-after-graduation-spain", "jobs-after-nysc-nigeria", "graduate-jobs-south-africa", "learnerships-south-africa", "fresher-jobs-india",
    "apprenticeships-india", "fresh-graduate-jobs-in-egypt"];
  const cc = box.dataset.cc, place = NAMES[cc] || "there", cities = CITIES[cc] || [];
  const slug = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  const inside = INSIDE.includes(slug);
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const count = (path, title) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); } catch (e) {} };
  const join = "ask-someone-living-there.html#join";
  // Country pages of the Experts section (tools/build_expert_country_pages.py).
  const LOCALS = { ca: "canada", uk: "uk", us: "usa", au: "australia", de: "germany", ae: "uae", nz: "new-zealand", nl: "netherlands" };
  const CONS = { ca: "immigration-consultants-canada", uk: "immigration-consultants-uk", us: "immigration-consultants-usa", au: "immigration-consultants-australia", nz: "immigration-consultants-new-zealand", de: "immigration-lawyers-germany", ie: "immigration-solicitors-ireland" };
  const more = (LOCALS[cc] ? `<a href="talk-to-someone-living-in-${LOCALS[cc]}.html">See locals in ${esc(place)} →</a>` : "") +
    (CONS[cc] ? `<a href="${CONS[cc]}.html">Visa questions? Licensed ${cc === "de" ? "lawyers" : cc === "ie" ? "solicitors" : "consultants"} →</a>` : "");

  if (!document.getElementById("lx-css")) {
    const st = document.createElement("style"); st.id = "lx-css";
    st.textContent = `.lx{margin:28px auto 8px;max-width:1100px;display:grid;gap:16px;grid-template-columns:1fr 1fr}
.lx>div{border-radius:18px;padding:22px 22px 20px;box-shadow:0 10px 28px rgba(1,18,255,.10)}
.lx h3{margin:0 0 6px;font-size:1.18rem;line-height:1.3}.lx p{margin:0 0 14px;line-height:1.55}
.lx .ask{background:#fff;border:1.5px solid #cfd6ff;color:#0b1240}
.lx .be{background:linear-gradient(135deg,#0112ff,#3b6bff);color:#fff}.lx .be h3{color:#fff}.lx .be p{color:#e6ebff}
.lx ul{margin:0 0 16px;padding:0;list-style:none}.lx li{padding-left:18px;position:relative;margin:4px 0;color:#e6ebff}.lx li:before{content:"";position:absolute;left:2px;top:.6em;width:7px;height:7px;border-radius:50%;background:#ffd34d}
.lx form{display:flex;gap:8px;flex-wrap:wrap}.lx input{flex:1 1 180px;min-width:0;padding:11px 13px;border:1.5px solid #cfd6ff;border-radius:11px;font:inherit}
.lx .go{background:#0112ff;color:#fff;border:0;border-radius:11px;padding:11px 18px;font-weight:700;cursor:pointer;font:inherit;font-weight:700}
.lx .gold{display:inline-block;background:#ffd34d;color:#0b1240;border-radius:11px;padding:11px 18px;font-weight:800;text-decoration:none}
.lx .ok{margin:12px 0 0;font-weight:600;color:#0a7a3d}.lx .ok a{color:#0112ff}
.lx .more{margin:14px 0 0;display:flex;gap:16px;flex-wrap:wrap;font-size:.92rem}.lx .more a{color:#0112ff;font-weight:700;text-decoration:none}
.lx .tag{display:inline-block;font-size:.78rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px;opacity:.85}
@media (max-width:760px){.lx{grid-template-columns:1fr;margin:22px 14px 6px}}`;
    document.head.appendChild(st);
  }

  const ask = `<div class="ask"><span class="tag">Before you move</span><h3>Want to talk to someone who lives in ${esc(place)}?</h3>
    <p>Ask about rent, salaries, neighbourhoods and daily life, from someone who lives there now. Tell us the city and we will bring locals there.</p>
    <form id="lx-form"><input id="lx-city" list="lx-cities" maxlength="40" placeholder="City in ${esc(place)}" aria-label="City" autocomplete="off" required>
    <datalist id="lx-cities">${cities.map((c) => `<option value="${esc(c)}">`).join("")}</datalist><button class="go" type="submit">Ask for a local</button></form>
    <p class="ok" id="lx-ok" hidden></p>${more ? `<p class="more">${more}</p>` : ""}</div>`;
  const be = `<div class="be"><span class="tag">Living in ${esc(place)}?</span><h3>Earn from what you already know</h3>
    <p>People planning to move to ${esc(place)} will pay for a short call with someone who lives there.</p>
    <ul><li>You set your own price and your own hours</li><li>Clients pay you directly</li><li>First month free to try</li></ul>
    <a class="gold" id="lx-be" href="${join}">Become a Local Expert</a></div>`;
  const wrap = document.createElement("section");
  wrap.className = "lx"; wrap.id = "lx"; wrap.setAttribute("aria-label", "Talk to someone who lives there");
  wrap.innerHTML = inside ? be + ask : ask + be;
  box.after(wrap);

  const form = wrap.querySelector("#lx-form"), ok = wrap.querySelector("#lx-ok"), input = wrap.querySelector("#lx-city");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const city = input.value.trim(); if (city.length < 2) return;
    fetch("/api/site/want", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cc, city }) }).catch(() => {});
    count("local-want/" + cc, "Asked for a local: " + cc);
    form.style.display = "none"; ok.hidden = false;
    ok.innerHTML = `Thanks. We are bringing locals in ${esc(city)}. <a href="ask-someone-living-there.html">See who is already listed →</a>`;
  });
  wrap.querySelector("#lx-be").addEventListener("click", () => count("local-become/" + cc + (inside ? "/inside" : ""), "Become a Local Expert click: " + cc));
})();
