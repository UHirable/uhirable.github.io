// Buttons that open an email: instead of relying only on a mail app (which many computers do not have set up),
// a small box offers three ways: Gmail, the mail app, or copy.
// Two kinds of links use it:
//   - "Get your code" partner buttons: mailto: links with data-mail or class pjo-c (copy = the whole message)
//   - "Apply" buttons on jobs where the employer takes applications by email: a.apply-btn with a mailto: link (copy = the email address)
// script.js loads this file on every page; the flag below keeps it from running twice.
(function () {
  if (window.UHMailbox) return;
  window.UHMailbox = true;
  var box, last;
  var TEXT = {
    code: { t: "Get your code", p: "Send us a short email with your company name, your country and the plan you want. We reply with your code and the sign-up link.", copy: "Copy the message", to: "Or write to " },
    apply: { t: "Apply by email", p: "This employer takes applications by email. Attach your CV and write the job title in the subject.", copy: "Copy email", to: "Employer email: " }
  };
  function parse(href) {
    var q = href.replace(/^mailto:/i, ""), i = q.indexOf("?"), to = decodeURIComponent(i < 0 ? q : q.slice(0, i)), p = new URLSearchParams(i < 0 ? "" : q.slice(i + 1));
    return { to: to, subject: p.get("subject") || "", body: p.get("body") || "" };
  }
  function count(path, title) { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: path, title: title, event: true }); } catch (x) {} }
  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80); }
  function close() { if (!box) return; box.hidden = true; document.body.classList.remove("mbx-open"); if (last && last.focus) last.focus(); }
  function copy(text, okMsg) {
    var s = box.querySelector(".mbx-s"), done = function () { s.textContent = okMsg; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { s.textContent = box.dataset.to; });
    else { var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); done(); } catch (x) { s.textContent = box.dataset.to; } t.remove(); }
  }
  function build() {
    box = document.createElement("div");
    box.className = "mbx"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "mbx-t");
    box.innerHTML = '<div class="mbx-box"><button type="button" class="mbx-x" aria-label="Close">&times;</button>' +
      '<h3 id="mbx-t"></h3><p class="mbx-p"></p>' +
      '<a class="mbx-b mbx-g" data-c="gmail" target="_blank" rel="noopener" href="#">Open in Gmail</a>' +
      '<a class="mbx-b" data-c="app" href="#">Open my mail app</a>' +
      '<button type="button" class="mbx-b mbx-c" data-c="copy"></button>' +
      '<small><span class="mbx-tl"></span><b class="mbx-to"></b></small><span class="mbx-s" role="status"></span></div>';
    document.body.appendChild(box);
    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.closest(".mbx-x")) return close();
      var b = e.target.closest("[data-c]"); if (!b) return;
      var apply = box.dataset.kind === "apply";
      count((apply ? "apply-choice/" : "mail-choice/") + b.dataset.c + "/" + slug(box.dataset.n), (apply ? "Apply by email via " : "Code request via ") + b.dataset.c + ": " + box.dataset.n);
      if (b.dataset.c === "copy") {
        if (apply) copy(box.dataset.to, "Email copied. Paste it in a new email and attach your CV.");
        else copy(box.dataset.to + "\n" + box.dataset.subject + "\n\n" + box.dataset.body, "Copied. Paste it in a new email.");
      }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && box && !box.hidden) close(); });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[data-mail], a.pjo-c[href^="mailto:"], a.apply-btn[href^="mailto:"]');
    if (!a) return;
    e.preventDefault();
    var kind = a.classList.contains("apply-btn") ? "apply" : "code", tx = TEXT[kind];
    var m = parse(a.getAttribute("href")), name = a.dataset.mail || a.dataset.n || (kind === "apply" ? m.subject.replace(/^Application:\s*/i, "") : "");
    if (!box) build();
    last = a; box.dataset.kind = kind; box.dataset.to = m.to; box.dataset.subject = m.subject; box.dataset.body = m.body; box.dataset.n = name;
    box.querySelector("#mbx-t").textContent = tx.t;
    box.querySelector(".mbx-p").textContent = tx.p;
    box.querySelector(".mbx-c").textContent = tx.copy;
    box.querySelector(".mbx-tl").textContent = tx.to;
    box.querySelector(".mbx-to").textContent = m.to; box.querySelector(".mbx-s").textContent = "";
    box.querySelector('[data-c="gmail"]').href = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(m.to) + "&su=" + encodeURIComponent(m.subject) + "&body=" + encodeURIComponent(m.body);
    box.querySelector('[data-c="app"]').href = a.getAttribute("href");
    box.hidden = false; document.body.classList.add("mbx-open");
    box.querySelector(".mbx-g").focus();
  });
})();
