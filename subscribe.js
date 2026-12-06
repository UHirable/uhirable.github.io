// U Hirable "Weekly jobs in your inbox": one sign-up form per page (loaded by track.js).
//  - /jobs: a card under the jobs ("No new jobs for you today?")
//  - visa-sponsorship pages: a card before the questions, with the page's country chosen
//  - every other page: a slim band above the footer ("Weekly jobs in your inbox.")
// Not on forms, the owner's pages or the thank-you page. Sends to /api/subscribe (worker/subscribe.js), which emails a confirm link.
(() => {
  const path = location.pathname.toLowerCase().replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (/^\/(apply|post-a-job|open-to-work|cv-builder|subscribed|backup|review)|admin|stats/.test(path)) return;
  const footer = document.querySelector("footer.footer, footer");
  if (!footer || document.querySelector(".uhs")) return;

  const COUNTRIES = ["United Kingdom", "United States", "Canada", "Australia", "Germany", "Ireland", "Netherlands", "New Zealand", "United Arab Emirates",
    "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman", "Egypt", "India", "Pakistan", "Philippines", "Nigeria", "Kenya", "South Africa", "Morocco",
    "Indonesia", "Malaysia", "Singapore", "Hong Kong", "Japan", "South Korea", "Thailand", "Vietnam", "Italy", "Spain", "France", "Belgium", "Poland",
    "Denmark", "Sweden", "Finland", "Norway", "Brazil", "Argentina", "Mexico", "Other"];
  const GUESS = [[/(^|[\/-])uk([\/-]|$)|united-kingdom|britain|england|scotland|london/, "United Kingdom"], [/(^|[\/-])us([\/-]|$)|h1b|usa|united-states|america/, "United States"],
    [/canada|lmia/, "Canada"], [/australia/, "Australia"], [/germany|blue-card|opportunity-card/, "Germany"], [/ireland/, "Ireland"],
    [/netherlands|dutch/, "Netherlands"], [/new-zealand/, "New Zealand"], [/(^|[\/-])uae([\/-]|$)|dubai|emirates/, "United Arab Emirates"],
    [/saudi/, "Saudi Arabia"], [/qatar/, "Qatar"], [/kuwait/, "Kuwait"], [/bahrain/, "Bahrain"], [/egypt|cairo/, "Egypt"], [/india/, "India"],
    [/denmark/, "Denmark"], [/finland/, "Finland"], [/japan/, "Japan"]];
  const guess = () => { for (const [re, c] of GUESS) if (re.test(path)) return c; return ""; };
  const ABBR = { "United Kingdom": "UK", "United States": "US", "United Arab Emirates": "UAE" };

  const css = `
.uhs{grid-column:1/-1;width:100%;max-width:1100px;margin:28px auto;padding:0 16px;box-sizing:border-box;font-family:inherit}
.uhs *{box-sizing:border-box;font-family:inherit}
.uhs-in{display:flex;align-items:center;gap:18px;flex-wrap:wrap;background:#fff;border:1px solid #dde1ff;border-radius:18px;padding:18px 20px}
.uhs-t{flex:1 1 260px;color:#0d1240}.uhs-t b{display:block;font-size:1.05rem;margin-bottom:3px}.uhs-t span{font-size:.88rem;color:#5b6290}
.uhs-f{display:flex;gap:8px;flex:1 1 360px;flex-wrap:wrap;margin:0}
.uhs-f input,.uhs-f select{height:42px;border-radius:12px;border:1.5px solid #cfd6ff;padding:0 12px;font-size:.92rem;color:#0d1240;background:#fff;min-width:0}
.uhs-f input:focus,.uhs-f select:focus{outline:none;border-color:#0112ff}
.uhs-f input[type=email]{flex:2 1 180px}.uhs-f select{flex:1 1 130px}
.uhs-f .uhs-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.uhs-f button{height:42px;border:0;border-radius:12px;background:#0112ff;color:#fff;font-weight:800;font-size:.95rem;padding:0 18px;cursor:pointer;flex:0 0 auto}
.uhs-f button[disabled]{opacity:.65;cursor:wait}
.uhs-m{flex:1 1 100%;margin:0;font-size:.85rem;font-weight:700;color:#a32d2d}
.uhs-ok{flex:1 1 100%;margin:0;font-weight:800;color:#0f6e56}
.uhs.slim{margin:0;max-width:none;padding:0;background:#0d1240}
.uhs.slim .uhs-in{max-width:1100px;margin:0 auto;background:transparent;border:0;border-radius:0;padding:16px}
.uhs.slim .uhs-t b{color:#fff;font-size:.98rem;display:inline}
.uhs.slim .uhs-m{color:#ffb4b4}.uhs.slim .uhs-ok{color:#8ff0c6}
@media(max-width:560px){.uhs-f button{flex:1 1 100%}}`;

  let kind = "slim", title = "Weekly jobs in your inbox.", sub = "", country = "", where = null, pos = "beforebegin";
  const visa = /visa|sponsor|lmia|h1b|work-permit|blue-card|opportunity-card|labour-agreement|shortage|relocat/.test(path);
  if (path === "/jobs") {
    kind = "card"; title = "No new jobs for you today?"; sub = "Get the newest jobs in your country by email, once a week. Free.";
    where = document.getElementById("live-wrap");
  } else if (visa) {
    country = guess();
    kind = "card"; title = "Get new " + (country && country !== "Other" ? (ABBR[country] || country) + " " : "") + "visa-sponsorship jobs every Monday";
    sub = "One short email a week. Unsubscribe any time.";
    where = document.querySelector(".topic-faq");
  }
  if (!where) { where = footer; pos = "beforebegin"; }
  if (kind === "slim" || !country) country = country || guess();

  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  const opts = '<option value="">Country</option>' + COUNTRIES.map((c) => `<option${c === country ? " selected" : ""}>${c}</option>`).join("");
  where.insertAdjacentHTML(pos, `<section class="uhs${kind === "slim" ? " slim" : ""}" id="subscribe" aria-label="Weekly jobs by email"><div class="uhs-in">
    <div class="uhs-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ""}</div>
    <form class="uhs-f" novalidate>
      <input type="email" name="email" placeholder="Your email" autocomplete="email" aria-label="Your email" required>
      <select name="country" aria-label="Country">${opts}</select>
      <input class="uhs-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit">Subscribe</button>
      <p class="uhs-m" hidden></p>
    </form></div></section>`);
  const box = document.getElementById("subscribe"), f = box.querySelector("form"), msg = f.querySelector(".uhs-m"), btn = f.querySelector("button");
  const err = (t) => { msg.textContent = t; msg.hidden = false; };
  f.addEventListener("input", () => { msg.hidden = true; });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = f.email.value.trim(), c = f.country.value;
    if (!/^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,24}$/i.test(email)) { err("Check your email address."); f.email.focus(); return; }
    if (!c) { err("Choose a country."); f.country.focus(); return; }
    btn.disabled = true;
    try {
      const r = await fetch("/api/subscribe", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, country: c, page: location.pathname, hp: f.website.value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { err(d.error || "Something went wrong. Please try again."); btn.disabled = false; return; }
      f.innerHTML = `<p class="uhs-ok">${d.already ? "You're already subscribed. We updated your country." : "Almost done. Check your inbox and press the confirm link."}</p>`;
    } catch (x) { err("Something went wrong. Please try again."); btn.disabled = false; }
  });
})();
