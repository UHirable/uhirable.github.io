// A dropdown with checkboxes (pick one or more). Used by the job filters.
// UHMulti(box, values, allLabel, plural, onChange, searchPlaceholder) -> { setOptions(values), setPicked(values), picked() }
// With searchPlaceholder, the list opens with a box on top: typing "c" shows only the options whose name (or a word in it) starts with "c".
// box holds <button class="ms-b"><span></span></button><div class="ms-m" hidden></div>. onChange gets the ticked values ([] = all).
(function () {
  if (window.UHMulti) return;
  var css = '.ms{position:relative;min-width:0}.ms-b{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1.5px solid #cfd6ea;border-radius:14px;padding:12px 14px;font:inherit;font-weight:700;color:#0b1170;cursor:pointer;text-align:left;margin:0}' +
    '.ms-b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ms-b:after{content:"";flex:none;width:8px;height:8px;border-right:2.4px solid #0b1170;border-bottom:2.4px solid #0b1170;transform:rotate(45deg) translateY(-3px)}' +
    '.ms-b[aria-expanded="true"],.ms-b:focus-visible{border-color:#0112ff;outline:none;box-shadow:0 0 0 3px rgba(1,18,255,.12)}' +
    '.ms-m{position:absolute;z-index:40;top:calc(100% + 6px);left:0;right:0;min-width:220px;background:#fff;border:1.5px solid #cfd6ea;border-radius:14px;box-shadow:0 14px 34px rgba(11,17,112,.16);padding:6px;max-height:300px;overflow:auto}.ms-m[hidden]{display:none}' +
    '.ms .ms-m label{display:flex!important;flex-direction:row!important;align-items:center;justify-content:flex-start;gap:10px;padding:9px 10px;margin:0;border-radius:10px;cursor:pointer;color:#1a2233;font-weight:600;font-size:.95rem;text-align:left}.ms .ms-m label:hover{background:#f1f4ff}' +
    '.ms-s{position:sticky;top:-6px;z-index:1;background:#fff;padding:4px 2px 6px;margin:-6px 0 2px}.ms .ms-s input{width:100%!important;height:auto!important;min-height:42px;box-sizing:border-box;margin:0;font:inherit;font-size:.95rem;padding:10px 12px!important;border:1.5px solid #cfd6ea;border-radius:10px;background:#fff;color:#1a2233;box-shadow:none}.ms .ms-s input:focus{outline:none;border-color:#0112ff}.ms .ms-m label[hidden],.ms-none[hidden]{display:none!important}.ms-none{padding:10px;color:#5b6478;font-size:.9rem}.ms .ms-m input[type=checkbox]{width:18px!important;height:18px;min-height:0;margin:0;padding:0;flex:none;box-shadow:none;appearance:auto;-webkit-appearance:checkbox;accent-color:#0112ff}';
  var st = document.createElement("style"); st.id = "ms-css"; st.textContent = css; document.head.appendChild(st);
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  window.UHMulti = function (box, values, allLabel, plural, onChange, searchPh) {
    var btn = box.querySelector(".ms-b"), menu = box.querySelector(".ms-m"), lbl = btn.querySelector("span");
    menu.innerHTML = (searchPh ? '<div class="ms-s"><input type="text" autocomplete="off" placeholder="' + esc(searchPh) + '" aria-label="' + esc(searchPh) + '"></div>' : "") + '<div class="ms-l"></div><div class="ms-none" hidden>No match</div>';
    var listEl = menu.querySelector(".ms-l"), sIn = menu.querySelector(".ms-s input"), none = menu.querySelector(".ms-none");
    var picked = function () { return [].slice.call(listEl.querySelectorAll("input:checked")).map(function (x) { return x.value; }); };
    var label = function () { var p = picked(); lbl.textContent = !p.length ? allLabel : p.length <= 2 ? p.join(", ") : p.length + " " + plural; };
    var filter = function () {
      var q = sIn ? sIn.value.trim().toLowerCase() : "", n = 0;
      [].forEach.call(listEl.querySelectorAll("label"), function (l) {
        var v = l.querySelector("input").value.toLowerCase();
        var ok = !q || v.indexOf(q) === 0 || v.split(/[\s(-]+/).some(function (w) { return w.indexOf(q) === 0; });
        l.hidden = !ok; if (ok) n++;
      });
      none.hidden = n > 0;
    };
    var draw = function (vals, keep) { listEl.innerHTML = vals.map(function (v) { return '<label><input type="checkbox" value="' + esc(v) + '"' + (keep.indexOf(v) > -1 ? " checked" : "") + "> " + esc(v) + "</label>"; }).join(""); label(); filter(); };
    var open = function (on) {
      menu.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false");
      if (sIn) { if (on) { sIn.value = ""; filter(); listEl.scrollTop = 0; menu.scrollTop = 0; sIn.focus(); } }
    };
    btn.addEventListener("click", function () { open(menu.hidden); });
    document.addEventListener("click", function (e) { if (!box.contains(e.target)) open(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
    if (sIn) {
      sIn.addEventListener("input", filter);
      // Enter ticks the first country left in the list
      sIn.addEventListener("keydown", function (e) { if (e.key !== "Enter") return; e.preventDefault();
        var l = [].filter.call(listEl.querySelectorAll("label"), function (x) { return !x.hidden; })[0]; if (!l) return;
        var c = l.querySelector("input"); c.checked = !c.checked; label(); onChange(picked()); sIn.value = ""; filter(); });
    }
    listEl.addEventListener("change", function () { label(); onChange(picked()); });
    draw(values, []);
    return {
      picked: picked,
      setOptions: function (vals) { var k = picked(); draw(vals, k); },
      setPicked: function (vals) { [].forEach.call(listEl.querySelectorAll("input"), function (x) { x.checked = vals.indexOf(x.value) > -1; }); label(); }
    };
  };
})();
