// U Hirable "Weekly jobs in your inbox": one sign-up form per page (loaded by track.js).
//  - /jobs: a card under the jobs ("No new jobs for you today?")
//  - visa-sponsorship pages: a card before the questions, with the page's country chosen
//  - every other page: a slim band above the footer ("Weekly jobs in your inbox.")
// Not on forms, the owner's pages or the thank-you page. Sends to /api/subscribe (worker/subscribe.js), which emails a confirm link.
(() => {
  const path = location.pathname.toLowerCase().replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  // 20 Dec 2026 (Amel): the sign-up is on the home page only.
  if (path !== "/" && path !== "/index") return;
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
.uhs-f input[type=email]{height:42px;border-radius:12px;border:1.5px solid #cfd6ff;padding:0 12px;font-size:.92rem;color:#0d1240;background:#fff;min-width:0}
.uhs-f input:focus,.uhs-mb:focus{outline:none;border-color:#0112ff}
.uhs-f input[type=email]{flex:2 1 180px}
.uhs-ms{position:relative;flex:1 1 150px;min-width:0}
.uhs-mb{width:100%;height:42px;border-radius:12px;border:1.5px solid #cfd6ff;background:#fff;color:#5b6290;font-size:.92rem;font-weight:600;padding:0 30px 0 12px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}
.uhs-mb::after{content:"";position:absolute;right:12px;top:50%;width:7px;height:7px;border-right:2px solid #0d1240;border-bottom:2px solid #0d1240;transform:translateY(-70%) rotate(45deg)}
.uhs-mb.on{color:#0d1240}
.uhs-mp{position:absolute;left:auto;right:0;width:max(100%,240px);max-width:calc(100vw - 32px);top:calc(100% + 6px);z-index:50;background:#fff;border:1.5px solid #cfd6ff;border-radius:12px;box-shadow:0 14px 34px rgba(13,18,64,.18);max-height:260px;overflow:auto;padding:6px;min-width:220px}
.uhs.slim .uhs-mp{top:auto;bottom:calc(100% + 6px)}
.uhs .uhs-mp .uhs-o{display:flex!important;flex-direction:row;align-items:center;justify-content:flex-start;text-align:left;gap:9px;padding:8px 9px;margin:0;border-radius:8px;font-size:.9rem;color:#0d1240;cursor:pointer;font-weight:600;width:auto}
.uhs .uhs-mp .uhs-o:hover{background:#f4f6ff}
.uhs .uhs-mp .uhs-o input{display:inline-block!important;width:16px!important;height:16px!important;min-width:0;accent-color:#0112ff;margin:0!important;padding:0;flex:none;border:0}
.uhs-f .uhs-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.uhs-f .uhs-go{height:42px;border:0;border-radius:12px;background:#0112ff;color:#fff;font-weight:800;font-size:.95rem;padding:0 18px;cursor:pointer;flex:0 0 auto}
.uhs-f .uhs-go[disabled]{opacity:.65;cursor:wait}
.uhs-m{flex:1 1 100%;margin:0;font-size:.85rem;font-weight:700;color:#a32d2d}
.uhs-ok{flex:1 1 100%;margin:0;font-weight:800;color:#0f6e56}
.uhs.slim{margin:0;max-width:none;padding:0;background:#0d1240}
.uhs.slim .uhs-in{max-width:1100px;margin:0 auto;background:transparent;border:0;border-radius:0;padding:16px}
.uhs.slim .uhs-t b{color:#fff;font-size:.98rem;display:inline}
.uhs.slim .uhs-m{color:#ffb4b4}.uhs.slim .uhs-ok{color:#8ff0c6}
@media(max-width:560px){.uhs-f .uhs-go{flex:1 1 100%}}`;

  let kind = "slim", title = "Weekly jobs in your inbox.", sub = "", country = "", where = null, pos = "beforebegin";
  const visa = /visa|sponsor|lmia|h1b|work-permit|blue-card|opportunity-card|labour-agreement|shortage|relocat/.test(path);
  if (path === "/jobs") {
    kind = "card"; title = "Get the newest jobs in your country by email, once a week."; sub = "";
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
  const picks = COUNTRIES.map((c) => `<label class="uhs-o"><input type="checkbox" value="${c}"${c === country ? " checked" : ""}> ${c}</label>`).join("");
  where.insertAdjacentHTML(pos, `<section class="uhs${kind === "slim" ? " slim" : ""}" id="subscribe" aria-label="Weekly jobs by email"><div class="uhs-in">
    <div class="uhs-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ""}</div>
    <form class="uhs-f" novalidate>
      <input type="email" name="email" placeholder="Your email" autocomplete="email" aria-label="Your email" required>
      <div class="uhs-ms"><button type="button" class="uhs-mb" aria-haspopup="true" aria-expanded="false">Countries</button><div class="uhs-mp" hidden>${picks}</div></div>
      <input class="uhs-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="uhs-go">Subscribe</button>
      <p class="uhs-m" hidden></p>
    </form></div></section>`);
  const box = document.getElementById("subscribe"), f = box.querySelector("form"), msg = f.querySelector(".uhs-m"), btn = f.querySelector(".uhs-go");
  const mb = f.querySelector(".uhs-mb"), mp = f.querySelector(".uhs-mp");
  const chosen = () => [...mp.querySelectorAll("input:checked")].map((i) => i.value);
  const label = () => { const c = chosen(); mb.textContent = !c.length ? "Countries" : c.length <= 2 ? c.map((x) => ABBR[x] || x).join(", ") : c.length + " countries"; mb.classList.toggle("on", !!c.length); };
  const openMenu = (o) => { mp.hidden = !o; mb.setAttribute("aria-expanded", o ? "true" : "false"); };
  mb.addEventListener("click", () => openMenu(mp.hidden));
  mp.addEventListener("change", (e) => {
    if (chosen().length > 5) { e.target.checked = false; err("Choose up to 5 countries."); }
    label();
  });
  document.addEventListener("click", (e) => { if (!mp.hidden && !e.target.closest(".uhs-ms")) openMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") openMenu(false); });
  label();
  const err = (t) => { msg.textContent = t; msg.hidden = false; };
  f.addEventListener("input", () => { msg.hidden = true; });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = f.email.value.trim(), c = chosen();
    if (!/^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,24}$/i.test(email)) { err("Check your email address."); f.email.focus(); return; }
    if (!c.length) { err("Choose at least one country."); openMenu(true); return; }
    btn.disabled = true;
    try {
      const r = await fetch("/api/subscribe", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, countries: c, page: location.pathname, hp: f.website.value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { err(d.error || "Something went wrong. Please try again."); btn.disabled = false; return; }
      f.innerHTML = `<p class="uhs-ok">${d.already ? "You're already subscribed. We updated your countries." : "Almost done. Check your inbox and press the confirm link."}</p>`;
    } catch (x) { err("Something went wrong. Please try again."); btn.disabled = false; }
  });
})();
