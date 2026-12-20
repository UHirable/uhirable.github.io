// U Hirable: partner cards that float at the side of the page (19 Dec 2026). They lie on top of each other like a deck:
// the front card is shown in full, the others peek out behind it, and the small arrows bring the next one to the front.
// Desktop: on the right, staying in view while the visitor scrolls. Phone: a slim bar at the bottom.
//
// Which cards (Amel's rules, 19 Dec 2026):
// • Translation (Translayte): on the visa sponsor pages (visajobs.js sets window.UH_SIDE_TR before loading this file).
// • A tech job typed in a job search (software, developer, full stack, back end, front end, DevOps, data…):
//     visitor in India, the US or the UK -> hackajob for that country only; anywhere else -> VanHack.
// • "remote" typed in a job search, or Remote picked under Workplace Type on /jobs -> Remotive and paid AI training work.
// The visitor's country comes from the browser's time zone, as in techstrip.js: nothing is sent anywhere.
// Searches read: /jobs (#search-box, and Workplace Type) and the "Live jobs" box on sponsor pages (#cvj-q).
(() => {
  if (window.UHSide) return;
  const HJ_LINK = "https://refer.hackajob.com/r/amel-54a2";
  const TECH = /software|developer|\bdev\b|engineer(ing)?\b.*\b(software|web|data|cloud|devops|backend|frontend|full)|full ?stack|back[ -]?end|front[ -]?end|devops|data (scientist|engineer|analyst)|programmer|web dev|\bsre\b|machine learning|\bml\b|\bqa engineer|mobile (developer|engineer)|android|ios developer|python|javascript|react|java\b|\.net|cloud engineer/i;
  const US = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Adak|Menominee|Metlakatla|Yakutat|Indiana\/|Kentucky\/|North_Dakota\/)|Pacific\/Honolulu|US\/)/;
  let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  const where = /^Asia\/(Kolkata|Calcutta)$/.test(tz) ? "in" : /^Europe\/(London|Belfast)$/.test(tz) ? "uk" : US.test(tz) ? "us" : "";
  const HJ_NAME = { in: "India", us: "the US", uk: "the UK" };
  const HJ_REWARD = { in: "Get ₹25,000 from hackajob when you're hired.", us: "Get $500 from hackajob when you're hired.", uk: "Get £500 from hackajob when you're hired." };
  const count = (p, t) => { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: p, title: t, event: true }); } catch (e) {} };
  const closed = (k) => { try { return !!sessionStorage.getItem("uhside-x-" + k); } catch (e) { return false; } };

  const CARDS = {
    tr: { tag: "Before you apply", title: "Get your documents translated for the visa", text: "Visa offices ask for a certified translation of your degree, transcripts, birth and police certificates.",
      btn: "Order a translation", href: "https://translayte.com/certified-translations?ref=293028", ext: true, more: ["What it must include", "/certified-translation-for-visa"], theme: "w", stat: "translation-float/translayte.com" },
    hj: () => ({ tag: "hackajob · " + HJ_NAME[where], title: "Tech jobs in " + HJ_NAME[where] + ": companies apply to you", text: "Make one profile and top tech companies send you interview requests, with the salary shown upfront. " + HJ_REWARD[where],
      btn: "Join hackajob", href: HJ_LINK, ext: true, theme: "hj", stat: "side-card/hackajob-" + where }),
    vh: { tag: "VanHack", title: "Tech jobs abroad, with visa and relocation", text: "Engineering roles at North American companies, remote or with relocation, and the Move to Canada program for developers.",
      btn: "See VanHack jobs", href: "/vanhack", theme: "vh", stat: "side-card/vanhack" },
    rm: { tag: "Remote jobs", title: "Hand-picked remote tech jobs", text: "Remotive lists remote jobs at tech companies, many of them open to people in any country.",
      btn: "Browse Remotive", href: "https://remotive.com/join?via=uhirable", ext: true, theme: "rm", stat: "side-card/remotive" },
    ai: { tag: "Paid by the hour", title: "Your experience can pay by the hour", text: "Remote expert and AI training work, paid in US dollars. Begun, Mercor and micro1 match experienced people to paid projects.",
      btn: "See who it is open to", href: "/get-paid-to-train-ai", theme: "ai", stat: "side-card/train-ai" }
  };

  const css = document.createElement("style");
  css.textContent = `.sdc,.sdc *{box-sizing:border-box}.sdc a{text-decoration:none}
.sdc-c{border-radius:20px;display:flex;flex-direction:column;gap:12px;position:relative}
.sdc-c small{font-weight:800;font-size:.76rem;letter-spacing:.13em;text-transform:uppercase}
.sdc-go{border-radius:999px;text-align:center;font-weight:800}.sdc-more{font-weight:700;font-size:.92rem;text-align:center;padding:4px}
.sdc-x{position:absolute;top:8px;right:10px;border:0;background:none;font-size:1.35rem;line-height:1;cursor:pointer;color:inherit;opacity:.6;padding:4px;z-index:2}.sdc-x:hover{opacity:1}
.sdc-c.w{background:#fff;color:#050b3f;border:1.5px solid #c9d3ff}.sdc-c.w small,.sdc-c.w .sdc-more{color:#0112ff}.sdc-c.w .sdc-go{background:#ffcc33;color:#050b3f}
.sdc-c.hj{background:#0b1430;color:#fff;border:1.5px solid #1ef398}.sdc-c.hj small{color:#1ef398}.sdc-c.hj .sdc-go{background:#1ef398;color:#05201a}
.sdc-c.vh{background:linear-gradient(135deg,#e63426,#b3161b);color:#fff;border:2px solid #ffc93c}.sdc-c.vh small{color:#ffd76a}.sdc-c.vh .sdc-go{background:#ffc93c;color:#3a0a06}
.sdc-c.rm{background:#fff;color:#062b22;border:1.5px solid #7fd6b8}.sdc-c.rm small{color:#0f6e56}.sdc-c.rm .sdc-go{background:#0f6e56;color:#fff}
.sdc-c.ai{background:linear-gradient(135deg,#050b6e,#0112ff 70%,#2a7bff);color:#fff;border:0}.sdc-c.ai small{color:#ffcc33}.sdc-c.ai .sdc-go{background:#ffcc33;color:#050b3f}
.sdc-nav[hidden]{display:none!important}.sdc-nav{display:flex;align-items:center;justify-content:center;gap:10px;font-size:.82rem;font-weight:700;color:#050b3f}
.sdc-nav span{background:#fff;border-radius:999px;padding:3px 10px}.sdc-nav button{border:1.5px solid #c9d3ff;background:#fff;color:#0112ff;border-radius:999px;width:32px;height:32px;cursor:pointer;font-size:1rem;line-height:1}
@media (min-width:1100px){
body.has-sdc .page-body .container,body.has-sdc main>.container{max-width:min(1160px,calc(100vw - 440px));margin-left:max(24px,calc((100vw - 1160px - 390px) / 2));margin-right:auto}
.sdc{position:fixed;right:24px;top:110px;width:336px;z-index:40}
.sdc-deck{display:grid}.sdc-deck>.sdc-c{grid-area:1/1;padding:28px 24px 22px;box-shadow:0 26px 46px -24px rgba(1,18,255,.6);transition:transform .25s,opacity .25s}
.sdc-c b{font-size:1.32rem;line-height:1.28;padding-right:14px}.sdc-c p{margin:0;font-size:.98rem;line-height:1.55;opacity:.9}.sdc-go{padding:15px 16px;font-size:1rem;margin-top:6px}
.sdc-deck>.sdc-c.d1{transform:translate(-10px,12px) scale(.97);opacity:.95;pointer-events:none}.sdc-deck>.sdc-c.d2{transform:translate(-20px,24px) scale(.94);opacity:.9;pointer-events:none}
.sdc-deck>.sdc-c.d1 *,.sdc-deck>.sdc-c.d2 *{visibility:hidden}.sdc-nav{margin-top:34px}}
@media (max-width:1099px){
.sdc{position:fixed;left:10px;right:10px;bottom:10px;z-index:45;transform:translateY(160%);transition:transform .3s}.sdc.on{transform:none}
.sdc-deck>.sdc-c{display:none;flex-direction:row;align-items:center;gap:10px;padding:14px 42px 14px 16px;border-radius:18px;box-shadow:0 12px 30px rgba(5,11,63,.4)}
.sdc-deck>.sdc-c.d0{display:flex}.sdc-c small,.sdc-c p,.sdc-more{display:none}.sdc-c b{font-size:.95rem;line-height:1.3;flex:1}
.sdc-go{padding:11px 16px;font-size:.88rem;white-space:nowrap}.sdc-x{top:50%;transform:translateY(-50%)}
.sdc-nav{position:absolute;top:-30px;right:6px;gap:6px}.sdc-nav button{width:26px;height:26px;font-size:.85rem}.sdc-nav span{padding:2px 8px}}`;
  document.head.appendChild(css);

  const root = document.createElement("aside"); root.className = "sdc"; root.setAttribute("aria-label", "Suggested for you");
  root.innerHTML = '<div class="sdc-deck"></div><div class="sdc-nav" hidden><button type="button" data-d="-1" aria-label="Previous card">&lsaquo;</button><span></span><button type="button" data-d="1" aria-label="Next card">&rsaquo;</button></div>';
  const deck = root.querySelector(".sdc-deck"), nav = root.querySelector(".sdc-nav");
  let keys = null, front = 0, searchKeys = [];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cardHtml = (k) => { const c = typeof CARDS[k] === "function" ? CARDS[k]() : CARDS[k];
    return `<div class="sdc-c ${c.theme}" data-k="${k}"><button class="sdc-x" type="button" aria-label="Close">&times;</button><small>${esc(c.tag)}</small><b>${esc(c.title)}</b><p>${esc(c.text)}</p>` +
      `<a class="sdc-go" href="${c.href}"${c.ext ? ' target="_blank" rel="sponsored noopener noreferrer"' : ""} data-stat="${c.stat}">${esc(c.btn)} &rarr;</a>` +
      (c.more ? `<a class="sdc-more" href="${c.more[1]}">${esc(c.more[0])}</a>` : "") + "</div>"; };
  const layout = () => {
    const els = [...deck.children];
    els.forEach((el, i) => { const d = (i - front + els.length) % els.length; el.className = el.className.replace(/\s?d\d/g, "") + " d" + Math.min(d, 2); el.style.zIndex = 10 - d; });
    nav.hidden = els.length < 2; nav.querySelector("span").textContent = (front + 1) + " / " + els.length;
  };
  const render = () => {
    const want = [...searchKeys, ...(window.UH_SIDE_TR ? ["tr"] : [])].filter((k) => !closed(k));
    if (keys && want.join() === keys.join()) return;
    keys = want; front = 0; deck.innerHTML = keys.map(cardHtml).join("");
    if (!keys.length) { if (root.isConnected) root.remove(); document.body.classList.remove("has-sdc"); return; }
    if (!root.isConnected) { document.body.appendChild(root); document.body.classList.add("has-sdc"); }
    layout();
  };
  nav.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || !keys || !keys.length) return; front = (front + +b.dataset.d + keys.length) % keys.length; layout(); });
  deck.addEventListener("click", (e) => {
    const x = e.target.closest(".sdc-x"); if (x) { const k = x.parentElement.dataset.k; try { sessionStorage.setItem("uhside-x-" + k, "1"); } catch (er) {} searchKeys = searchKeys.filter((y) => y !== k); keys = null; render(); return; }
    const a = e.target.closest("a[data-stat]"); if (a) count(a.dataset.stat, "Side card: " + a.textContent.replace(/\s*→$/, ""));
    else if (e.target.closest(".sdc-more")) count("side-card/translation-guide", "Side card: translation guide");
  });
  const show = () => { if (window.scrollY > 450) { root.classList.add("on"); removeEventListener("scroll", show); } };
  addEventListener("scroll", show, { passive: true });

  // The search rules.
  const decide = () => {
    const q = ((document.getElementById("search-box") || {}).value || (document.getElementById("cvj-q") || {}).value || "").trim();
    const remote = /\bremote\b/i.test(q) || !!(window.UHJF && UHJF.w && UHJF.w.includes("Remote"));
    const next = remote ? ["rm", "ai"] : TECH.test(q) ? [where ? "hj" : "vh"] : [];
    if (next.join() !== searchKeys.join()) { searchKeys = next; render(); if (next.length) root.classList.add("on"); }
  };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(decide, 350); };
  document.addEventListener("input", (e) => { if (e.target && (e.target.id === "search-box" || e.target.id === "cvj-q")) later(); });
  document.addEventListener("uh-jobs-filter", later);
  document.addEventListener("submit", later, true);

  window.UHSide = { refresh: decide };
  render(); show(); setTimeout(decide, 800);
})();
