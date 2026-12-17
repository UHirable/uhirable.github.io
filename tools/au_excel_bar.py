"""Australia labour agreement pages: the first 30 agreements are shown, the rest are in the paid Excel list (added 17 Dec 2026).

Each australia-labour-agreements-<type>.html page keeps every agreement in its HTML (so search engines still read the
whole list), shows the first 30 to visitors, and puts the yellow "Download … in Excel · $3" button under them, the same
button as on the UK, Canada and US search pages. The hub page gets the button under its search box.
The button leads to /australia-labour-agreements-excel (built by tools/build_excel_pages.py).
Run it after tools/build_au_pages.py. Running it twice changes nothing.
"""
import glob
import json
import re

FREE = 30
PAGE = "/australia-labour-agreements-excel"
PRICE = "$3"
HUB = "australia-labour-agreement-sponsors.html"
STYLE_ID = "au-xl-css"
CSS = ('<style id="%s">.xl-cut li:nth-child(n+%d){display:none}'
       '.sp-paid{text-align:center;margin:22px 0 4px}.sp-paid p{margin:0 0 10px;font-size:.92rem;color:#4a4f80}'
       '.sp-paid a{display:inline-block;max-width:100%%;background:#ffc93c;color:#050b3f;font-weight:800;text-decoration:none;padding:13px 22px;border-radius:14px;line-height:1.6;box-shadow:0 5px 0 #c99400;transition:transform .12s,box-shadow .12s}'
       '.sp-paid a:hover{transform:translateY(-2px);box-shadow:0 7px 0 #c99400}.sp-paid a:active{transform:translateY(3px);box-shadow:0 2px 0 #c99400}'
       '.sp-paid .sp-n{display:inline-block;background:#050b3f;color:#ffc93c;padding:1px 6px;border-radius:5px;font-size:.92em;margin:0 2px}</style>') % (STYLE_ID, FREE + 1)


def num(n):
    return f"{n:,}"


def bar(total_all, shown=None, of=None):
    if of is not None and of > FREE:
        left = of - FREE
        return ('<div class="sp-paid" id="au-xl"><p>Showing the first %d of %s agreements.</p>'
                '<a href="%s" data-xl="more">Download <span class="sp-n">%s</span> more results in Excel&nbsp;·&nbsp;%s</a></div>') % (FREE, num(of), PAGE, num(left), PRICE)
    return ('<div class="sp-paid" id="au-xl"><a href="%s" data-xl="bar">Download all <span class="sp-n">%s</span> Australia agreements in Excel&nbsp;·&nbsp;%s</a></div>') % (PAGE, num(total_all), PRICE)


def main():
    total = json.load(open("data/au/meta.json"))["agreements"]
    changed = 0
    for f in sorted(glob.glob("australia-labour-agreements-*.html")) + [HUB]:
        if f.endswith("-excel.html"):
            continue
        s = open(f, encoding="utf-8").read()
        before = s
        s = re.sub(r'\s*<div class="sp-paid" id="au-xl">.*?</div>', "", s, flags=re.S)  # the old button, if any
        if STYLE_ID not in s:
            s = s.replace("</head>", CSS + "\n</head>", 1)
        if f == HUB:
            m = re.search(r'(<ul class="spc-list" id="xs-list"></ul>\n\s*<script>.*?</script>)', s, flags=re.S)
            if m:
                s = s[:m.end()] + "\n          " + bar(total) + s[m.end():]
        else:
            m = re.search(r'<h2>All ([0-9,]+) agreements, A to Z</h2>\s*<ul class="spc-list(?: xl-cut)?">.*?</ul>', s, flags=re.S)
            if not m:
                print("no list on", f)
                continue
            k = int(m.group(1).replace(",", ""))
            block = m.group(0).replace('<ul class="spc-list">', '<ul class="spc-list xl-cut">') if k > FREE else m.group(0)
            s = s[:m.start()] + block + "\n          " + bar(total, of=k) + s[m.end():]
        if s != before:
            open(f, "w", encoding="utf-8", newline="\n").write(s)
            changed += 1
    print("au_excel_bar: pages changed", changed)


if __name__ == "__main__":
    main()
