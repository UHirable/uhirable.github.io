"""Australia labour agreement pages: the paid Excel list as a small badge (17 Dec 2026; changed 20 Dec 2026).

17 Dec: the first 30 agreements were shown and a yellow "Download … in Excel · $3" button sat under them.
20 Dec (Amel's decision, after ChatGPT visits to these pages fell): every agreement is shown again, free, and the Excel
file is offered as a small badge next to the "All N agreements" heading (on the hub page, above the search results).
The button leads to /australia-labour-agreements-excel (built by tools/build_excel_pages.py).
Run it after tools/build_au_pages.py. Running it twice changes nothing.
"""
import glob
import json
import re

PAGE = "/australia-labour-agreements-excel"
PRICE = "$3"
HUB = "australia-labour-agreement-sponsors.html"
STYLE_ID = "au-xl-css"
BADGE = '<a class="xl-badge" href="%s" data-xl="badge"><i>X</i>Excel with filters <b>%s</b></a>' % (PAGE, PRICE)
CSS = ('<style id="%s">.xl-badge{display:inline-flex;align-items:center;gap:7px;vertical-align:middle;margin-left:12px;background:#fff6d6;border:1.5px solid #ffc93c;color:#050b3f!important;font-size:.82rem;font-weight:800;padding:5px 12px 5px 8px;border-radius:999px;text-decoration:none;white-space:nowrap;position:relative;top:-2px}'
       '.xl-badge i{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;background:#1d6f42;color:#fff;font-style:normal;font-size:.72rem;font-weight:900}'
       '.xl-badge b{background:#050b3f;color:#ffc93c;border-radius:999px;padding:1px 8px;font-size:.78rem}.xl-badge:hover{background:#ffeeb0}'
       '.xl-badge-row{margin:14px 0 0}.xl-badge-row .xl-badge{margin-left:0;top:0}'
       '@media(max-width:560px){h2 .xl-badge{display:flex;width:fit-content;margin:10px 0 0;top:0}}</style>') % STYLE_ID


def num(n):
    return f"{n:,}"


def main():
    changed = 0
    for f in sorted(glob.glob("australia-labour-agreements-*.html")) + [HUB]:
        if f.endswith("-excel.html"):
            continue
        s = open(f, encoding="utf-8").read()
        before = s
        s = re.sub(r'\s*<div class="sp-paid" id="au-xl">.*?</div>', "", s, flags=re.S)  # the 17 Dec button
        s = re.sub(r'\s*<p class="xl-badge-row">.*?</p>', "", s, flags=re.S)
        s = re.sub(r' <a class="xl-badge"[^>]*>.*?</a>', "", s, flags=re.S)
        s = re.sub(r'<style id="%s">.*?</style>\n?' % STYLE_ID, "", s, flags=re.S)
        s = s.replace('<ul class="spc-list xl-cut">', '<ul class="spc-list">')
        s = s.replace("</head>", CSS + "\n</head>", 1)
        if f == HUB:
            m = re.search(r'(<ul class="spc-list" id="xs-list"></ul>\n\s*<script>.*?</script>)', s, flags=re.S)
            if m:
                s = s[:m.end()] + '\n          <p class="xl-badge-row">' + BADGE + "</p>" + s[m.end():]
        else:
            s, k = re.subn(r'(<h2>All [0-9,]+ agreements, A to Z)</h2>', lambda m: m.group(1) + " " + BADGE + "</h2>", s, count=1)
            if not k:
                print("no list on", f)
                continue
        if s != before:
            open(f, "w", encoding="utf-8", newline="\n").write(s)
            changed += 1
    print("au_excel_bar: pages changed", changed)


if __name__ == "__main__":
    main()
