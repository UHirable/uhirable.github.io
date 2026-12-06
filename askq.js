// U Hirable "Found what you need?" card: one short question with buttons, shown to a visitor who is about to leave
// (the mouse heads for the tabs or the close button on a computer) or who has been on the site for a while (phones).
// Once it has appeared it stays on every page of that visit until the visitor answers. Closing it with X hides it
// for the rest of the visit only; it comes back on a later visit (at most 3 times) until they answer.
// Answers go to worker/sitestats.js (/api/site/q) with the visitor's country and page; the owner reads them on ask-stats.html.
// Loaded by track.js. Not shown on forms (apply, post a job, add your profile) or on the owner's pages.
// Add ?askq=1 to any page address to see the card straight away (for checking it).
(() => {
  const FORCE = /[?&]askq=1/.test(location.search);
  const page = location.pathname.toLowerCase();
  if (!FORCE && /(^\/apply|post-a-job|open-to-work|admin|stats|backup|cv-builder)/.test(page)) return;
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const sess = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();
  const get = (st, k) => { try { return st ? st.getItem(k) : null; } catch (e) { return null; } };
  const set = (st, k, v) => { try { if (st) st.setItem(k, v); } catch (e) {} };
  if (!FORCE && (get(store, "uh_askq_done") || get(sess, "uh_askq_x") || Number(get(store, "uh_askq_x") || 0) >= 3)) return;
  const done = () => { if (!FORCE) { set(store, "uh_askq_done", "1"); set(sess, "uh_askq_on", ""); } };

  const NEEDS = ["Jobs in my country", "Remote jobs", "Visa sponsorship", "CV help"]; // a written answer is saved as "Other"
  const send = (data) => fetch("/api/site/q", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data), keepalive: true })
    .then((r) => r.json()).catch(() => ({}));

  let shown = false, box = null, rowP = Promise.resolve("");
  const css = `
.uhq{position:fixed;right:18px;bottom:18px;z-index:2147483000;width:320px;max-width:calc(100vw - 24px);box-sizing:border-box;background:#fff;color:#0d1240;
 border:1px solid #dde1ff;border-radius:18px;padding:16px 16px 14px;box-shadow:0 18px 48px rgba(1,18,255,.18),0 4px 12px rgba(13,18,64,.12);
 font-family:inherit;animation:uhqIn .28s ease-out}
@keyframes uhqIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.uhq *{box-sizing:border-box;font-family:inherit}
.uhq-x{position:absolute;right:8px;top:8px;width:30px;height:30px;border:0;background:transparent;color:#8a90b8;font-size:20px;line-height:1;cursor:pointer;border-radius:50%}
.uhq-x:hover{background:#f4f6ff;color:#0d1240}
.uhq-t{font-weight:800;font-size:1.02rem;margin:0 28px 12px 0;line-height:1.3}
.uhq-row{display:flex;gap:8px}
.uhq-b{flex:1;height:40px;border-radius:12px;border:1.5px solid #cfd6ff;background:#fff;color:#0112ff;font-weight:800;font-size:.95rem;cursor:pointer}
.uhq-b:hover{border-color:#0112ff}
.uhq-b.p{background:#0112ff;border-color:#0112ff;color:#fff}
.uhq-chips{display:flex;flex-wrap:wrap;gap:6px}
.uhq-c{height:36px;padding:0 12px;border-radius:999px;border:1.5px solid #cfd6ff;background:#fff;color:#0d1240;font-weight:700;font-size:.86rem;cursor:pointer}
.uhq-c:hover,.uhq-c.on{border-color:#0112ff;color:#0112ff;background:#f4f6ff}
.uhq-in{width:100%;margin-top:8px;height:40px;border-radius:12px;border:1.5px solid #cfd6ff;padding:0 12px;font-size:.92rem;color:#0d1240}
.uhq-in:focus{outline:none;border-color:#0112ff}
.uhq-in::placeholder{color:#8a90b8}
.uhq-txt{margin-top:10px}
.uhq-lb{display:block;margin:10px 0 0;font-size:.8rem;font-weight:600;color:#4a5080;line-height:1.35}
.uhq-mail{margin-top:5px}
.uhq-send{width:100%;margin-top:8px}
.uhq-err{color:#a32d2d;font-size:.8rem;margin:6px 0 0}
.uhq-ok{font-weight:800;margin:4px 28px 2px 0}
@media (max-width:560px){.uhq{left:12px;right:12px;bottom:12px;width:auto}.uhq-in{font-size:16px}}`;

  const close = () => { if (box) { box.remove(); box = null; } };
  // X before answering: gone for this visit, back on a later one.
  const dismiss = () => {
    if (!FORCE && !answered) { set(sess, "uh_askq_x", "1"); set(sess, "uh_askq_on", ""); set(store, "uh_askq_x", String(Number(get(store, "uh_askq_x") || 0) + 1)); }
    close();
  };
  let answered = false;
  const thanks = () => {
    box.innerHTML = `<button class="uhq-x" aria-label="Close">&times;</button><p class="uhq-ok">Thanks, that helps us.</p>`;
    box.querySelector(".uhq-x").onclick = close;
    setTimeout(close, 2200);
  };
  // After "No": four needs to tap (each sends at once), or a few words of their own with an optional email for a reply.
  const step2 = () => {
    box.innerHTML = `<button class="uhq-x" aria-label="Close">&times;</button><p class="uhq-t">What were you looking for?</p>
      <div class="uhq-chips">${NEEDS.map((n) => `<button class="uhq-c" data-n="${n}">${n}</button>`).join("")}</div>
      <input class="uhq-in uhq-txt" maxlength="300" placeholder="Or tell us what you're looking for" aria-label="Or tell us what you're looking for">
      <p class="uhq-err uhq-e1" hidden>Write a few words first.</p>
      <label class="uhq-lb" for="uhq-mail">Your email, so we can contact you if needed (optional)</label>
      <input class="uhq-in uhq-mail" id="uhq-mail" type="email" maxlength="120" autocomplete="email" placeholder="name@email.com">
      <p class="uhq-err uhq-e2" hidden>Check your email, or leave it empty.</p>
      <button class="uhq-b p uhq-send">Send</button>`;
    box.querySelector(".uhq-x").onclick = close;
    box.querySelectorAll(".uhq-c").forEach((b) => b.onclick = () => {
      const need = b.dataset.n;
      rowP.then((id) => id && send({ id, need })); thanks();
    });
    const inp = box.querySelector(".uhq-txt"), mail = box.querySelector(".uhq-mail");
    const e1 = box.querySelector(".uhq-e1"), e2 = box.querySelector(".uhq-e2");
    inp.oninput = () => { e1.hidden = true; };
    mail.oninput = () => { e2.hidden = true; };
    const go = () => {
      const t = inp.value.trim(), m = mail.value.trim();
      if (!t) { e1.hidden = false; inp.focus(); return; }
      if (m && !/^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,24}$/i.test(m)) { e2.hidden = false; mail.focus(); return; }
      rowP.then((id) => id && send({ id, need: "Other", other: t, email: m }));
      thanks();
    };
    box.querySelector(".uhq-send").onclick = go;
    inp.onkeydown = mail.onkeydown = (e) => { if (e.key === "Enter") go(); };
  };
  const show = () => {
    if (shown || document.visibilityState !== "visible") return;
    if (document.querySelector("dialog[open]")) return;
    shown = true;
    if (!FORCE) set(sess, "uh_askq_on", "1");
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    box = document.createElement("div");
    box.className = "uhq"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Quick question");
    box.innerHTML = `<button class="uhq-x" aria-label="Close">&times;</button><p class="uhq-t">Found what you need?</p>
      <div class="uhq-row"><button class="uhq-b p" data-a="yes">Yes</button><button class="uhq-b" data-a="no">No</button></div>`;
    document.body.appendChild(box);
    box.querySelector(".uhq-x").onclick = dismiss;
    box.querySelectorAll(".uhq-b").forEach((b) => b.onclick = () => {
      const a = b.dataset.a;
      answered = true; done();
      const sent = send({ a, p: location.pathname });
      if (a === "yes") { thanks(); return; }
      rowP = sent.then((d) => (d && d.id) || "");
      step2();
    });
  };

  if (FORCE) { setTimeout(show, 500); return; }

  // Already shown on an earlier page of this visit and not answered yet: show it again straight away.
  if (get(sess, "uh_askq_on")) { setTimeout(show, 1200); document.addEventListener("visibilitychange", () => setTimeout(show, 600)); return; }

  // Time on the site, across pages of this visit.
  let t0 = Date.now();
  try { t0 = Number(sess.getItem("uh_t0")) || t0; sess.setItem("uh_t0", String(t0)); } catch (e) {}
  const onPage = Date.now();
  const WAIT = 45000;
  const tick = setInterval(() => { if (Date.now() - t0 >= WAIT && Date.now() - onPage >= 8000) { clearInterval(tick); show(); } }, 2000);

  // Computer: the mouse leaves the page through the top (towards the tabs, the address bar or the close button).
  document.addEventListener("mouseout", (e) => {
    if (e.relatedTarget || e.clientY > 0) return;
    if (Date.now() - onPage < 6000) return;
    show();
  });

  // Phone: a fast scroll back up after a while usually means the visitor is about to go back or leave.
  let lastY = window.scrollY, lastT = Date.now();
  window.addEventListener("scroll", () => {
    const y = window.scrollY, t = Date.now();
    if (lastY - y > 700 && t - lastT < 700 && t - t0 > 20000) show();
    if (t - lastT > 700) { lastY = y; lastT = t; }
  }, { passive: true });
})();
