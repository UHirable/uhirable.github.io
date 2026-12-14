#!/usr/bin/env python3
"""Related-pages block: gives every page of the big page families at least five links from pages like it.

Google lists a page it knows only from the sitemap as "Discovered - currently not indexed". Each family here
(jobs from company careers pages, job posts, events, "<role> jobs in <place>", sponsor lists, salary pages, guides)
gets a small block above the footer that links to the next five pages of the same family, in a ring, so every page
is linked from five others. Run it after any page builder (the workflows run it after clean_links.py).
It is safe to run again: the old block is replaced.
"""
import glob, html, re, collections

K = 5
START, END = "<!--rel-pages-->", "<!--/rel-pages-->"
BLOCK = re.compile(r"\s*" + re.escape(START) + r".*?" + re.escape(END), re.S)
FOOT = '<footer class="footer'
# The block carries its own look, so it is the same on every page shell.
A = "font-weight:700;font-size:.9rem;padding:7px 13px;border-radius:999px;text-decoration:none;border:1.5px solid #c9cffd;background:#fff;color:#141a52"
PREFIX = re.compile(r"(careers|job-post|job|event|us-h1b-salaries-at|us-h1b-salaries|us-h1b-sponsors|new-zealand-accredited|australia-labour-agreements)(?=-)")
HEAD = {"careers": "More jobs from company careers pages", "job": "More jobs posted on U Hirable", "event": "More hiring events",
        "us-h1b-salaries-at": "More H-1B salaries by company", "us-h1b-salaries": "More H-1B salaries by job", "us-h1b-sponsors": "More US H-1B sponsor lists",
        "new-zealand-accredited": "More New Zealand accredited employer lists", "australia-labour-agreements": "More Australia labour agreement lists",
        "uk-visa-sponsors": "More UK visa sponsor lists", "guides": "More from U Hirable"}


def main():
    files = sorted(f for f in glob.glob("*.html"))
    src = {f: open(f, encoding="utf-8").read() for f in files}
    pages = [f for f in files if FOOT in src[f] and not re.search(r'name="robots" content="[^"]*noindex', src[f])]
    clean = {f: BLOCK.sub("", src[f]) for f in pages}
    inbound = collections.Counter()
    for f in pages:
        for h in set(re.findall(r'href="(?:https://uhirable\.com)?/?([a-z0-9-]+)(?:\.html)?(?:#[^"]*)?"', clean[f])):
            if h + ".html" != f:
                inbound[h] += 1
    weak = lambda f: inbound[f[:-5]] < 3 and f != "index.html"

    groups = collections.defaultdict(list)
    role_of = {}
    for f in pages:
        slug = f[:-5]
        m = PREFIX.match(slug)
        if m:
            groups["job" if m.group(1) == "job-post" else m.group(1)].append(f)
            continue
        m = re.match(r"(.+)-jobs-in-(.+)$", slug)
        if m:
            role_of[f] = m.group(1)
            groups["in:" + m.group(2)].append(f)
            continue
        if slug.startswith("uk-visa-sponsors"):
            if weak(f):
                groups["uk-visa-sponsors"].append(f)
        elif weak(f):
            groups["guides"].append(f)
    # A place with too few role pages: those pages join the ring of their role instead.
    for key in [k for k in groups if k.startswith("in:") and len(groups[k]) <= K]:
        for f in groups.pop(key):
            groups["role:" + role_of[f]].append(f)

    def h1(f):
        m = re.search(r"<h1[^>]*>(.*?)</h1>", clean[f], re.S)
        return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", m.group(1)))).strip() if m else ""

    h1_count = collections.Counter(h1(f) for f in pages)

    def label(f):
        # Pages that share one headline (the event pages) are named by their title instead.
        t = h1(f)
        if not t or h1_count[t] > 1:
            m = re.search(r"<title>(.*?)</title>", clean[f], re.S)
            t = html.unescape(re.sub(r"\s+", " ", m.group(1))).strip() if m else f[:-5].replace("-", " ")
            t = re.split(r" \| | – U Hirable| - U Hirable", t)[0]
        return t if len(t) <= 70 else t[:67].rsplit(" ", 1)[0] + "…"

    def heading(key, f):
        if key.startswith("in:"):
            m = re.search(r'data-country="([^"]+)"|data-l="([^"]+)"', clean[f])
            place = (m and (m.group(2) or m.group(1))) or key[3:].replace("-", " ").title()
            return "More jobs in " + place
        if key.startswith("role:"):
            return key[5:].replace("-", " ").capitalize() + " jobs in other places"
        return HEAD[key]

    changed = 0
    for key, members in groups.items():
        if len(members) < 3 or not any(weak(f) for f in members):
            members = []
        n, k = len(members), min(K, len(members) - 1)
        for i, f in enumerate(members):
            links = "".join('<a href="/%s" style="%s">%s</a>' % (members[(i + j) % n][:-5], A, html.escape(label(members[(i + j) % n]))) for j in range(1, k + 1))
            block = ('\n  %s<section style="max-width:1160px;margin:0 auto;padding:6px 20px 46px;box-sizing:border-box"><h2 style="font-size:1.25rem;margin:0 0 4px;color:#141a52">%s</h2><p style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0">%s</p></section>%s'
                     % (START, html.escape(heading(key, f)), links, END))
            clean[f] = clean[f].replace("\n  " + FOOT, block + "\n  " + FOOT, 1) if "\n  " + FOOT in clean[f] else clean[f].replace(FOOT, block.strip() + "\n" + FOOT, 1)
    for f in pages:
        if clean[f] != src[f]:
            open(f, "w", encoding="utf-8", newline="\n").write(clean[f])
            changed += 1
    print("related links: %d pages changed, %d groups" % (changed, sum(1 for g in groups.values() if len(g) >= 3)))


if __name__ == "__main__":
    main()
