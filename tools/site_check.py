#!/usr/bin/env python3
"""Checks every page of the site and prints what is wrong. Run it before and after any change:
    python3 tools/site_check.py            (summary)
    python3 tools/site_check.py -v         (every finding)
It reads the files only and changes nothing. Exit code 1 when a check of the "error" kind finds something.
"""
import collections, glob, html, json, os, re, sys

V = "-v" in sys.argv
SITE = "https://uhirable.com/"
files = sorted(glob.glob("*.html"))
src = {f: open(f, encoding="utf-8", errors="replace").read() for f in files}
slugs = {f[:-5] for f in files}
noindex = {f for f in files if re.search(r'name="robots" content="[^"]*noindex', src[f])}
found = collections.defaultdict(list)   # check name -> [(file, detail)]
ERR = set()


def add(kind, f, detail="", error=True):
    found[kind].append((f, detail))
    if error:
        ERR.add(kind)


ids = {f: set(re.findall(r'\bid="([^"]+)"', s)) for f, s in src.items()}
redirects = open("_redirects", encoding="utf-8").read() if os.path.exists("_redirects") else ""
worker_routes = ("api/", "events/", "open-to-work", "cdn-cgi/")
# script-made ids that a link may point to
JS_IDS = {"subscribe", "join", "local", "consultant", "tech-jobs", "move-to-canada", "cv-jobs", "top", "main"}


def page_exists(path):
    p = path.strip("/")
    if p == "" or p in slugs or p.endswith(".html") and p[:-5] in slugs:
        return True
    return os.path.exists(p) or p.startswith(worker_routes)


latest = {}
for f, s in src.items():
    for name, v in re.findall(r'(?:src|href)="/?([a-z0-9-]+\.(?:js|css))\?v=(\d+)"', s):
        latest[name] = max(latest.get(name, 0), int(v))

for f, s in src.items():
    slug = f[:-5]
    if f.startswith("google"):
        continue
    body = re.sub(r"<script\b.*?</script>|<style\b.*?</style>", "", s, flags=re.S)
    # --- structure
    for tag in ("<html", "</html>", "<head>", "</head>", "<body", "</body>", "<title>"):
        if s.count(tag) != 1:
            add("page structure: tag count", f, "%s x%d" % (tag, s.count(tag)))
    if "<main" in s and s.count("<main") != s.count("</main>"):
        add("page structure: main not closed", f)
    if FOOT := ('<footer class="footer' not in s) and f not in noindex and "<main" in s:
        add("no site footer", f, error=False)
    dup = [i for i, c in collections.Counter(re.findall(r'\bid="([^"]+)"', body)).items() if c > 1]
    if dup:
        add("same id used twice", f, ",".join(dup[:4]), error=False)
    # --- head
    if f not in noindex:
        t = re.search(r"<title>(.*?)</title>", s, re.S)
        d = re.search(r'<meta name="description" content="([^"]*)"', s)
        c = re.search(r'<link rel="canonical" href="([^"]*)"', s)
        if not t or not t.group(1).strip():
            add("no title", f)
        if not d or len(d.group(1)) < 50:
            add("no or very short description", f)
        if not c:
            add("no canonical", f)
        elif not c.group(1).startswith(SITE) or c.group(1).endswith(".html") or not page_exists(c.group(1)[len(SITE):]):
            add("canonical wrong", f, c.group(1))
        if len(re.findall(r"<h1\b", body)) != 1:
            add("not exactly one h1", f, str(len(re.findall(r"<h1\b", body))))
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", body, re.S)
        if h1 and not re.sub(r"<[^>]+>|\s", "", h1.group(1)):
            add("empty h1", f)
        og = re.search(r'<meta property="og:image" content="([^"]*)"', s)
        if not og:
            add("no share image", f, error=False)
        elif og.group(1).startswith(SITE) and not os.path.exists(og.group(1)[len(SITE):].split("?")[0]):
            add("share image file missing", f, og.group(1))
        if 'name="viewport"' not in s:
            add("no viewport tag", f)
    # --- structured data
    for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', s, re.S):
        try:
            json.loads(m)
        except ValueError:
            add("broken structured data", f)
    # --- links and files
    for attr, url in re.findall(r'(?<![-\w])(href|src)="([^"]*)"', body + "".join(re.findall(r"<script\b[^>]*>", s)) + "".join(re.findall(r"<link\b[^>]*>", s))):
        u = html.unescape(url)
        if not u or u.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "blob:")) and "#" != u[:1]:
            continue
        if u.startswith("//") or re.match(r"https?://", u):
            if u.startswith(SITE) or u.startswith("https://uhirable.github.io"):
                if "uhirable.github.io" in u:
                    add("link to the old github.io address", f, u)
                    continue
                path = u[len(SITE):]
            else:
                if u.startswith("http://") and "w3.org" not in u and "schema.org" not in u:
                    add("outside link without https", f, u, error=False)
                if "google.com/url?" in u:
                    add("Google redirect link", f, u)
                continue
        else:
            path = u.lstrip("/") if u.startswith("/") else u
        path, _, frag = path.partition("#")
        path = path.split("?")[0]
        if u.startswith("#"):
            if frag and frag not in ids[f] and frag not in JS_IDS:
                add("link to a place that is not on the page", f, u, error=False)
            continue
        if attr == "href" and path.endswith(".html") and path[:-5] in slugs:
            add("page link still ends in .html", f, u)
        if not page_exists(path):
            add("broken link or missing file", f, u)
        elif frag and attr == "href":
            tgt = (path.strip("/") or "index")
            tgt = tgt[:-5] if tgt.endswith(".html") else tgt
            if tgt + ".html" in ids and frag not in ids[tgt + ".html"] and frag not in JS_IDS:
                add("link to a place that is not on that page", f, u, error=False)
    # --- versions: a page must load the newest copy of each script and style
    for name, v in re.findall(r'(?:src|href)="/?([a-z0-9-]+\.(?:js|css))\?v=(\d+)"', s):
        if int(v) != latest[name]:
            add("old version of a script or style", f, "%s v%s (newest v%d)" % (name, v, latest[name]))
    # --- left-over text
    text = html.unescape(re.sub(r"<[^>]+>", " ", body))
    for bad in ("[object Object]", "{FAQ}", "Lorem ipsum", "{{", "}}"):
        if bad in text:
            add("left-over text: " + bad, f, text[max(0, text.find(bad) - 40):text.find(bad) + 40].replace("\n", " "))
    # a value that was never filled in shows as a word alone in its tag
    m = re.search(r">\s*(undefined|NaN|null)\s*<|<i>\s*None\s*</i>|\b(undefined|NaN)\s*(·|\|)", body)
    if m:
        add("left-over text: empty value shown", f, body[max(0, m.start() - 60):m.end() + 10].replace("\n", " "))
    # --- the owner's wording rules
    if f not in noindex:
        if re.search(r"apply (for )?free\b", text, re.I):
            add('wording: "Apply free"', f, error=False)
        if re.search(r"referral link|affiliate link", text, re.I) and slug != "disclosure":
            add('wording: says "referral link" or "affiliate link"', f, error=False)
    # --- images
    for m in re.findall(r"<img\b[^>]*>", body):
        if " alt=" not in m:
            add("image without alt", f, m[:80], error=False)

# --- sitemaps
sm_urls = collections.Counter()
for sm in glob.glob("sitemap*.xml"):
    for u in re.findall(r"<loc>([^<]+)</loc>", open(sm, encoding="utf-8").read()):
        if sm in ("sitemap.xml", "sitemap-jobs.xml", "sitemap-company-jobs.xml"):
            sm_urls[u] += 1
        p = u[len(SITE):]
        if not u.startswith(SITE) or (not p.endswith(".xml") and not page_exists(p)):
            add("sitemap: address with no page", sm, u)
        elif p.endswith(".html"):
            add("sitemap: address ends in .html", sm, u)
        elif (p or "index") + ".html" in noindex:
            add("sitemap: lists a noindex page", sm, u)
listed = {u[len(SITE):] or "index" for u in sm_urls}
for f in files:
    if f not in noindex and not f.startswith("google") and f[:-5] not in listed:
        add("page missing from the sitemap", f)
for u, c in sm_urls.items():
    if c > 1:
        add("sitemap: address listed twice", "sitemap", u, error=False)

# --- site search and Lilo
if os.path.exists("search-index.js"):
    si = open("search-index.js", encoding="utf-8").read()
    for u in re.findall(r'"u": "([^"]+)"', si):
        if not u.startswith("http") and not page_exists(u.split("#")[0].split("?")[0]):
            add("site search: entry with no page", "search-index.js", u)
if os.path.exists("worker/lilo.js"):
    for u in re.findall(r'",\s*"(/[a-z0-9-]*)"\]', open("worker/lilo.js", encoding="utf-8").read()):
        if not page_exists(u):
            add("Lilo: link with no page", "worker/lilo.js", u)
# --- links written inside scripts
for js in glob.glob("*.js"):
    t = open(js, encoding="utf-8", errors="replace").read()
    if len(t) > 400000:
        continue
    for u in set(re.findall(r'''href=\\?["'](/[a-z0-9-]+)(?:#[a-z-]+)?\\?["']''', t)):
        if not page_exists(u):
            add("script: link with no page", js, u)
    for u in set(re.findall(r'''["'](/?[a-z0-9-]+\.html)(?:#[a-z-]*)?["']''', t)):
        if u.strip("/")[:-5] in slugs:
            add("script: page link still ends in .html", js, u, error=False)

# --- partner links: one address per partner everywhere
PARTNER = {"refer.hackajob.com": "https://refer.hackajob.com/r/amel-54a2", "app.vanhack.com/referral": "https://app.vanhack.com/referral/welcome/552580a4-1aff-4545-9a70-f7bbd4ccca4b",
           "app.begun.com": "https://app.begun.com/refer/afxv40tnd21b", "get.deel.com": "https://get.deel.com/srcec7c1khud", "remoteleverage.com": "https://remoteleverage.com/?via=amel-moussa-tantawy-sx4d",
           "paraform.com/connectors": "https://www.paraform.com/connectors/refer/cmvl2n90r001e0hjj7722k3jt", "aiapply.co": "https://www.aiapply.co/?via=uhirable", "loopcv.pro": "https://loopcv.pro/?via=uhirable"}
everything = dict(src)
for js in glob.glob("*.js"):
    everything[js] = open(js, encoding="utf-8", errors="replace").read()
for f, s in everything.items():
    s = re.sub(r'<script type="application/ld\+json".*?</script>', "", s, flags=re.S)  # plain addresses in structured data are fine
    for key, good in PARTNER.items():
        for u in set(re.findall(r'https?://[^"\'\s<>\\)]*' + re.escape(key) + r'[^"\'\s<>\\)]*', s)):
            if html.unescape(u).rstrip("/") != good.rstrip("/") and "/blog" not in u and "help." not in u:
                add("partner link differs from the usual one", f, u, error=False)
    if "jooble" in s.lower() and f.endswith(".html") and re.search(r'href="[^"]*jooble', s):
        add("link to Jooble (removed partner)", f, error=False)

total = sum(len(v) for v in found.values())
print("pages checked: %d (%d noindex)   findings: %d in %d checks" % (len(files), len(noindex), total, len(found)))
for kind, items in sorted(found.items(), key=lambda x: (x[0] not in ERR, -len(x[1]))):
    fam = collections.Counter(re.sub(r"-.*", "", f) for f, _ in items).most_common(4)
    print("%s %-52s %5d   %s" % ("ERROR" if kind in ERR else "note ", kind, len(items), " ".join("%s:%d" % x for x in fam)))
    for f, d in (items if V else items[:3]):
        print("        %s  %s" % (f, d[:110]))
sys.exit(1 if ERR else 0)
