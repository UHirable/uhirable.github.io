#!/usr/bin/env python3
"""Titles and descriptions that fit Google's result: run after any page builder (the workflows run it after clean_links.py).

- A title longer than 65 characters is cut by Google. It is shortened by rule for its page family
  (brackets in a job title go first, then the long place, then the tail after the last colon, then the year).
- A description longer than 160 characters is cut back to its last whole sentence that fits.
- Job pages copied from company careers sites all carried the company's own blurb, so many shared one description.
  Each gets its own: the job, the company, the place, and where to apply.
Safe to run again: a page that already fits is left alone.
"""
import glob, html, re

TMAX, DMAX = 65, 160
CORP = re.compile(r",? (LLC|L\.L\.C\.|Inc\.?|Incorporated|Corporation|Corp\.?|Co\.|Company|Ltd\.?|Limited|LLP|L\.P\.|LP|PBC|N\.A\.|USA|U\.S\.|US|America|North America|Services|Technologies|Technology|Solutions|Group|Holdings|d/b/a .*|dba .*)$", re.I)


def cut_words(t, n):
    return t if len(t) <= n else t[: n - 1].rsplit(" ", 1)[0].rstrip(" ,:;-–(") + "…"


def short_title(t, slug):
    if len(t) <= TMAX:
        return t
    t2 = re.sub(r" \| U Hirable$", "", t)
    if len(t2) <= TMAX:
        return t2
    if slug.startswith("careers-") or slug.startswith("job-"):
        m = re.match(r"(.+?) at (.+?)(?: – (.+))?$", t2)
        if m:
            job, co, loc = m.group(1), m.group(2), m.group(3)
            job2 = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", job).strip(" ,-–") or job
            loc1 = loc.split(",")[0].split(" or ")[0].strip() if loc else ""
            for cand in ([f"{job2} at {co} – {loc}", f"{job} at {co} – {loc1}", f"{job2} at {co} – {loc1}"] if loc else []) + [f"{job} at {co}", f"{job2} at {co}"]:
                if len(cand) <= TMAX:
                    return cand
            room = TMAX - len(f" at {co}")
            return f"{cut_words(job2, room)} at {co}" if room >= 20 else cut_words(f"{job2} at {co}", TMAX)
    if slug.startswith("us-h1b-salaries-at-"):
        m = re.match(r"(.+?) H-1B Salaries \((\d{4})\)", t2)
        if m:
            name, year = m.group(1), m.group(2)
            for _ in range(4):
                if len(f"{name} H-1B Salaries ({year})") <= TMAX:
                    break
                shorter = CORP.sub("", name).strip(" ,")
                if shorter == name or len(shorter) < 3:
                    break
                name = shorter
            return cut_words(f"{name} H-1B Salaries ({year})", TMAX) if len(f"{name} H-1B Salaries ({year})") > TMAX else f"{name} H-1B Salaries ({year})"
    if "-jobs-in-" in slug:
        t3 = t2.replace(": Live Openings Updated Daily", ": Live Openings")
        if len(t3) <= TMAX:
            return t3
        t3 = t2.replace(": Live Openings Updated Daily", " (Live)")
        if len(t3) <= TMAX:
            return t3
    # The tail after the last colon goes first ("…: 1,730 Licensed Companies"), but "Page 2 of 3" stays:
    # it is what tells two pages of one list apart. Then the year in brackets, then whole words.
    page = re.search(r",? Page \d+ of \d+", t2)
    cands = []
    if ": " in t2:
        head = t2.rsplit(": ", 1)[0]
        if page and page.group(0) not in head:
            head += page.group(0)
        if len(head) >= 25:
            cands += [head, re.sub(r" \(\d{4}\)", "", head)]
    cands.append(re.sub(r" \(\d{4}\)", "", t2))
    for c in cands:
        if len(c) <= TMAX:
            return c
    best = min(cands, key=len)
    if page:  # keep "Page 2 of 3" at the end of a title that still has to be cut
        base = best.replace(page.group(0), "")
        return cut_words(base, TMAX - len(page.group(0))) + page.group(0)
    return cut_words(best, TMAX)


def short_desc(d):
    if len(d) <= DMAX:
        return d
    cut = d[:DMAX]
    for sep in (". ", "? ", "! "):
        i = cut.rfind(sep)
        if i >= 80:
            return cut[: i + 1]
    for sep in (", ", "; ", " ("):
        i = cut.rfind(sep)
        if i >= 110:
            return cut[:i].rstrip(" ,;") + "."
    return cut_words(d, DMAX)


def careers_desc(title_full):
    m = re.match(r"(.+?) at (.+?)(?: – (.+))?$", title_full)
    if not m:
        return None
    job, co, loc = m.group(1), m.group(2), m.group(3)
    d = f"{job} job at {co}" + (f" in {loc}" if loc else "") + f". Read the full role and apply on {co}'s own careers page. Listed on U Hirable, free for job seekers."
    return d if len(d) <= DMAX else short_desc(f"{job} job at {co}" + (f" in {loc}" if loc else "") + f". Apply on {co}'s own careers page.")


def main():
    nt = nd = nc = 0
    plan, seen = {}, {}
    for f in sorted(glob.glob("*.html")):
        s = open(f, encoding="utf-8").read()
        if re.search(r'name="robots" content="[^"]*noindex', s):
            continue
        slug = f[:-5]
        mt = re.search(r"<title>(.*?)</title>", s, re.S)
        md = re.search(r'<meta name="description" content="([^"]*)"', s)
        if not mt or not md:
            continue
        t, d = html.unescape(mt.group(1).strip()), html.unescape(md.group(1))
        nt2, nd2 = short_title(t, slug), short_desc(d)
        if slug.startswith("careers-"):
            # The untouched "<job> at <company> – <place>" stays in og:title, so the description can be rebuilt on any run.
            og = re.search(r'<meta property="og:title" content="([^"]*)"', s)
            full = html.unescape(og.group(1)) if og else t
            nd2 = careers_desc(full if " at " in full else t) or nd2
        plan[f] = (s, mt.group(0), t, d, nt2, nd2)
        seen.setdefault(nd2, []).append(f)
    # A sentence cut that makes two pages read the same (page 1 and page 2 of one list) is replaced by a cut at a word,
    # which keeps the part that tells them apart.
    for nd2, fs in seen.items():
        if len(fs) > 1:
            for f in fs:
                s, m0, t, d, nt2, _ = plan[f]
                pg = re.search(r"-(\d+)$", f[:-5])  # page 2 of a list starts with the same words as page 1
                if f.startswith("careers-") or (d == nd2 and not pg) or d.startswith("Page "):
                    continue
                plan[f] = (s, m0, t, d, nt2, cut_words(("Page %s. " % pg.group(1) if pg else "") + d, DMAX))
    # Two job pages must not end up with one title. When shortening made them the same (the part in brackets or the
    # place was what told them apart), the full job name is kept and cut at a word instead. When the company itself lists
    # one job twice under two references, each page shows its reference.
    by_title = {}
    for f, v in plan.items():
        by_title.setdefault(v[4], []).append(f)
    for nt2, fs in by_title.items():
        if len(fs) < 2 or not all(f.startswith(("careers-", "job-")) for f in fs):
            continue
        fulls = set()
        for f in fs:
            og = re.search(r'<meta property="og:title" content="([^"]*)"', plan[f][0])
            fulls.add(html.unescape(og.group(1)) if og and f.startswith("careers-") else plan[f][2])
        if len(fulls) == 1:
            # The company lists this one job under two references. The newest page is the main one and the
            # others point to it with a canonical link, so Google keeps one of them.
            main = max(fs, key=lambda f: (int(re.search(r"-(\d+)$", f[:-5]).group(1)) if re.search(r"-(\d+)$", f[:-5]) else 0, f))
            for f in fs:
                if f != main:
                    s0, m0, t, d, a, b = plan[f]
                    s1 = re.sub(r'(<link rel="canonical" href=")[^"]*(")', lambda m: m.group(1) + "https://uhirable.com/" + main[:-5] + m.group(2), s0, count=1)
                    if s1 != s0:
                        open(f, "w", encoding="utf-8", newline="\n").write(s1)
                        plan[f] = (s1, m0, t, d, a, b)
            continue
        used = set()
        for f in fs:
            s, m0, t, d, _, nd2 = plan[f]
            og = re.search(r'<meta property="og:title" content="([^"]*)"', s)
            full = html.unescape(og.group(1)) if og and f.startswith("careers-") else t
            m = re.match(r"(.+?) at (.+?)(?: – (.+))?$", full)
            cands = []
            if m:
                job, co, loc = m.group(1), m.group(2), m.group(3)
                loc1 = loc.split(",")[0].split(" or ")[0].strip() if loc else ""
                tails = [f" at {co} – {loc1}"] if loc1 else []
                tails.append(f" at {co}")
                cands = [cut_words(job, TMAX - len(x)) + x for x in tails if TMAX - len(x) >= 20]
            ref = re.search(r"-([0-9a-f]{6,})$", f[:-5])
            if ref:
                tag = " #" + ref.group(1)[-7:]
                cands += [cut_words(c, TMAX - len(tag)) + tag for c in ([nt2] + cands)]
            pick = next((c for c in cands if c not in used and len(by_title.get(c, [])) == 0), nt2)
            used.add(pick)
            if pick != nt2:
                tagged = ref and pick.endswith("#" + ref.group(1)[-7:])
                plan[f] = (s, m0, t, d, pick, (nd2.rstrip() + " Job reference " + ref.group(1) + ".") if tagged and "Job reference" not in nd2 else nd2)
    esc = lambda x: html.escape(x, quote=True)
    for f, (s, m0, t, d, nt2, nd2) in plan.items():
        o, slug = s, f[:-5]
        if nt2 != t:
            s = s.replace(m0, "<title>" + html.escape(nt2, quote=False) + "</title>", 1)
            if not slug.startswith("careers-"):
                s = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m: m.group(1) + esc(nt2) + m.group(2), s, count=1)
            nt += 1
        if nd2 != d:
            for a in ('name="description"', 'property="og:description"'):
                s = re.sub(r"(<meta " + a + r' content=")[^"]*(")', lambda m: m.group(1) + esc(nd2) + m.group(2), s, count=1)
            if slug.startswith("careers-"):
                nc += 1
            else:
                nd += 1
        if s != o:
            open(f, "w", encoding="utf-8", newline="\n").write(s)
    print("seo meta: %d titles shortened, %d descriptions trimmed, %d careers descriptions rewritten" % (nt, nd, nc))


if __name__ == "__main__":
    main()
