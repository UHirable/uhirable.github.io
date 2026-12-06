"""U Hirable: keep every link to our own pages clean, with no ".html" and no "index.html".

  https://uhirable.com/jobs.html   -> https://uhirable.com/jobs
  href="jobs.html#top"             -> href="/jobs#top"
  href="index.html"                -> href="/"

Only names of our own pages are changed (the .html files in the site folder, and the job-post-<id> pages the
Worker writes), so links to other websites are never touched. The page files keep their .html names on disk:
Cloudflare serves /jobs from jobs.html (wrangler.jsonc, html_handling), and _redirects sends old .html
addresses to the clean ones with a permanent 301.

Run it after any script that writes pages, sitemaps or data (the GitHub workflows do):
  python3 tools/clean_links.py            # every page, script, data file and sitemap
  python3 tools/clean_links.py a.html b.js  # only these files
It also rewrites _redirects (one 301 line for each page).
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = "https://uhirable.com"
MAX_REDIRECTS = 1990  # Cloudflare allows 2,000 static lines; the rest still get Cloudflare's own redirect

PAGES = {f[:-5] for f in os.listdir(ROOT) if f.endswith(".html")}
DYNAMIC = re.compile(r"^job-post-[a-z0-9-]+$")  # pages the Worker writes, with no file on disk


def ours(name):
    return name in PAGES or bool(DYNAMIC.match(name))


def clean_url(name):
    return "/" if name == "index" else "/" + name


ABS = re.compile(r"https://(?:www\.)?uhirable\.com/([A-Za-z0-9][A-Za-z0-9_-]*)\.html(?![A-Za-z0-9_-])")
ENC = re.compile(r"uhirable\.com%2F([A-Za-z0-9][A-Za-z0-9_-]*)\.html(?![A-Za-z0-9_-])")
TPL = re.compile(r"/job-post-\$\{([^}]{1,40})\}\.html")  # job-post links built in page scripts
REL = re.compile(r"(?<=[\s\"'`(=,\[>])(?:\./|/)?([A-Za-z0-9][A-Za-z0-9_-]*)\.html(?=[#?\"'`\s)<,\]&;|]|$)")


def clean_text(text):
    def fix_abs(m):
        name = m.group(1)
        if not ours(name):
            return m.group(0)
        return HOST + ("/" if name == "index" else "/" + name)

    def fix_rel(m):
        name = m.group(1)
        return clean_url(name) if ours(name) else m.group(0)

    def fix_enc(m):
        name = m.group(1)
        if not ours(name):
            return m.group(0)
        return "uhirable.com%2F" + ("" if name == "index" else name)

    text = ABS.sub(fix_abs, text)
    text = ENC.sub(fix_enc, text)
    text = TPL.sub(lambda m: "/job-post-${" + m.group(1) + "}", text)
    return REL.sub(fix_rel, text)


LOC = re.compile(r"\s*<url>\s*<loc>([^<]+)</loc>.*?</url>", re.S)


def dedupe_sitemap(text):
    """A build script may add a page the sitemap already lists under its old .html name: keep the first line only."""
    seen = set()

    def keep(m):
        if m.group(1) in seen:
            return ""
        seen.add(m.group(1))
        return m.group(0)

    return LOC.sub(keep, text)


def files_to_clean():
    out = []
    for f in sorted(os.listdir(ROOT)):
        p = os.path.join(ROOT, f)
        if not os.path.isfile(p):
            continue
        if f.endswith((".html", ".xml", ".json", ".txt")) or (f.endswith(".js") and not f.startswith("lib-")):
            out.append(p)
    for sub in ("worker",):  # data/ holds file names the build scripts read back, so it is left alone
        for dirpath, _, names in os.walk(os.path.join(ROOT, sub)):
            for f in names:
                if f.endswith((".js", ".json")):
                    out.append(os.path.join(dirpath, f))
    return out


def write_redirects():
    names = sorted(PAGES - {"index", "404"})
    lines = ["# Old page addresses with .html go to the clean ones (made by tools/clean_links.py, do not edit by hand).",
             "/index.html / 301"]
    lines += [f"/{n}.html /{n} 301" for n in names[: MAX_REDIRECTS - 1]]
    with open(os.path.join(ROOT, "_redirects"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    return len(lines) - 1


def main(args):
    paths = [os.path.abspath(a) for a in args] if args else files_to_clean()
    changed = 0
    for p in paths:
        try:
            with open(p, encoding="utf-8") as fh:
                old = fh.read()
        except (UnicodeDecodeError, FileNotFoundError):
            continue
        new = clean_text(old)
        if os.path.basename(p).startswith("sitemap") and p.endswith(".xml"):
            new = dedupe_sitemap(new)
        if new != old:
            with open(p, "w", encoding="utf-8") as fh:
                fh.write(new)
            changed += 1
    n = write_redirects()
    print(f"clean_links: {changed} files changed, {n} redirects")


if __name__ == "__main__":
    main(sys.argv[1:])
