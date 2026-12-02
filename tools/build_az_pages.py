# A to Z pages for the Ireland and Netherlands official lists (every employer on the list, nothing grouped by guesswork),
# plus an "A to Z" block of links on each hub. Run from the repo root, after tools/build_ie_nl_pages.py.
# data/ie/all.txt: "Employer<TAB>permits issued this year" (DETE)   data/nl/all.txt: "Organisation<TAB>KVK number" (IND public register, work)
import collections, glob, json, os, re

_ie_nl = open(os.path.join(os.path.dirname(__file__), "build_ie_nl_pages.py"), encoding="utf-8").read()
exec(_ie_nl[:_ie_nl.index("# ---------------------------------------------------------------- Ireland")])
exec(_ie_nl[_ie_nl.index("IE_SRC = ("):_ie_nl.index("def build_ie(sm):")] + _ie_nl[_ie_nl.index("NL_SRC = ("):_ie_nl.index("def build_nl(sm):")])

PAGE = 2000
PUBLISHED = "2026-12-02"


def az(sm, hub, pre, rows, item, cc, country, what, answer, eyebrow, title_fn, desc_fn, note, src, faq, crumb, modified):
    """rows: list of tuples whose first field is the name. Writes pre + 'az-<letter>[-n].html' and the hub's A to Z block."""
    sh = shell("uk-visa-sponsors.html")
    for old in glob.glob(pre + "az-*.html"):
        os.remove(old)
    key = lambda r: fold(r[0])[:1].upper() if (fold(r[0])[:1].isascii() and fold(r[0])[:1].isalpha()) else "0"
    groups = collections.OrderedDict()
    for r in sorted(rows, key=lambda r: (key(r), fold(r[0]))):
        groups.setdefault(key(r), []).append(r)
    fn = lambda k, i: pre + "az-" + ("0-9" if k == "0" else k.lower()) + ("" if i == 1 else f"-{i}") + ".html"
    letters = [("0-9" if k == "0" else k, fn(k, 1)) for k in sorted(groups, key=lambda x: (x == "0", x))]
    nav = link_list(letters)
    n_pages = 0
    for k, lst in groups.items():
        short = "0-9" if k == "0" else k
        parts = max(1, -(-len(lst) // PAGE))
        size = -(-len(lst) // parts)
        for i in range(1, parts + 1):
            chunk = lst[(i - 1) * size:i * size]
            fname = fn(k, i)
            part_txt = f" (page {i} of {parts})" if parts > 1 else ""
            pager = ('<p class="spc-links">' + "".join((f'<a href="{fn(k, j)}">Page {j}</a>' if j != i else f'<a href="{fn(k, j)}" aria-current="page"><b>Page {j}</b></a>') for j in range(1, parts + 1)) + "</p>") if parts > 1 else ""
            first, last = chunk[0][0], chunk[-1][0]
            body = (GD + f'          <p class="gd-answer">{answer(len(lst), short)} This page shows {num(len(chunk))} of them{part_txt}, A to Z.</p>\n' + switch(hub) +
                    f'          <p><a href="{hub}">Search the full list by company name</a></p>\n          <h2>Browse the list A to Z</h2>\n          {nav}\n' + note +
                    f'          <h2>{esc(what)}: {esc(first[:28])} to {esc(last[:28])}</h2>\n          {pager}\n'
                    '          <p>Names are shown as the official list has them, which is the legal name and not always the brand name. Click a name to look for its jobs.</p>\n'
                    '          <ul class="spc-list">' + "".join(item(r) for r in chunk) + f"</ul>\n          {pager}\n        </div>\n" +
                    jobs_block(cc, "", "", f"Live jobs in {country}", f"Type your job title to see current openings in {country}. Check each advert for visa or permit sponsorship before you apply.", f"{cc}-az") +
                    GD + "          {FAQ}\n          " + src + GD_END)
            title = title_fn(short) + (f", Page {i} of {parts}" if parts > 1 else "")
            out = render(sh, fname, f"{title} ({YEAR}): {num(len(chunk))} Companies", desc_fn(len(chunk), first[:36], last[:36]), eyebrow, title, f"The official list, A to Z.", body, faq,
                         [("Home", ""), crumb, (f"Companies: {short}", fn(k, 1))], modified, PUBLISHED)
            open(fname, "w", encoding="utf-8", newline="\n").write(out)
            sm[fname] = PUBLISHED
            n_pages += 1
    # the block on the hub
    s = open(hub, encoding="utf-8").read()
    block = f"<!--az--><h2>Browse the full list A to Z</h2>\n          {nav}<!--/az-->"
    if "<!--az-->" in s:
        s = re.sub(r"<!--az-->.*?<!--/az-->", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("<h2>Common questions</h2>", block + "\n          <h2>Common questions</h2>", 1)
    open(hub, "w", encoding="utf-8", newline="\n").write(s)
    print(hub, "A to Z pages:", n_pages)


sm = {}
# ---- Netherlands
m = json.load(open("data/nl/meta.json"))
rows = [tuple(l.rstrip("\n").split("\t")) for l in open("data/nl/all.txt", encoding="utf-8") if l.strip()]
d = nice_date(m["updated"])
az(sm, "netherlands-recognised-sponsors.html", "netherlands-recognised-sponsors-", rows,
   lambda r: li(r[0], "KVK " + r[1] if len(r) > 1 and r[1] else ""), "nl", "the Netherlands", "Recognised sponsors",
   lambda n, s: f"{num(n)} organisations whose name starts with {s} are on the IND public register of recognised sponsors for work, dated {d}. A recognised sponsor can hire highly skilled migrants from outside the EU.",
   "Official IND public register", lambda s: f"IND Recognised Sponsors Starting With {s}",
   lambda n, a, b: f"Official IND public register dated {d}: {num(n)} recognised sponsors in the Netherlands from {a} to {b}, with KVK numbers. Companies that can hire highly skilled migrants. Free.",
   NL_NOTE, NL_SRC,
   [("How do I check if a Dutch company is a recognised sponsor?", "Find its legal name on this A to Z list, or type it into the search on the main page. If it is on the IND public register for work, it can apply for a highly skilled migrant permit for you."),
    ("What is the KVK number?", "It is the company's registration number at the Dutch Chamber of Commerce. The IND publishes it with each recognised sponsor, so you can be sure you have the right company."),
    ("Does being a recognised sponsor mean the company is hiring?", "No. It means the company is allowed to sponsor. Check its current vacancies and ask whether the job comes with sponsorship.")],
   ("Netherlands recognised sponsors", "netherlands-recognised-sponsors.html"), m["updated"])
# ---- Ireland
m = json.load(open("data/ie/meta.json"))
rows = [tuple(l.rstrip("\n").split("\t")) for l in open("data/ie/all.txt", encoding="utf-8") if l.strip()]
d, period = nice_date(m["updated"]), m["months"]
az(sm, "ireland-work-permit-companies.html", "ireland-work-permit-companies-", rows,
   lambda r: li(r[0], f"{num(r[1])} permit" + ("" if r[1] == "1" else "s")), "ie", "Ireland", "Employers that received permits",
   lambda n, s: f"{num(n)} employers whose name starts with {s} received Irish employment permits for workers from outside the EEA from {period}, in the official file published on {d}.",
   "Official Irish government data", lambda s: f"Companies in Ireland That Sponsor Work Permits: {s}",
   lambda n, a, b: f"Official DETE file updated {d}: {num(n)} employers in Ireland from {a} to {b} that received employment permits for non-EEA workers in {YEAR}, with permit counts. Free.",
   IE_NOTE, IE_SRC,
   [("How do I check if an Irish company sponsors work permits?", "Find its name on this A to Z list or type it into the search on the main page. If it is listed, it received at least one employment permit for a worker from outside the EEA this year."),
    ("What does the number of permits mean?", "It is how many employment permits were issued to that employer so far this year, in the official file of the Department of Enterprise, Tourism and Employment."),
    ("Does a company on this list have a job for me?", "Not necessarily. The list shows permits already issued. It does not show vacancies, so check each employer's careers page and the job ad.")],
   ("Ireland work permit companies", "ireland-work-permit-companies.html"), m["updated"])
update_sitemap(sm)
