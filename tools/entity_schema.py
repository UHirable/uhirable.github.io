"""Ties every page to one clear owner, so Google and AI search stop mixing U Hirable up with other brands (added 16 Dec 2026).

A GEO check on 16 Dec 2026 found that searches for "U Hirable" led to usehirable.com, the "Hirable" app and
Hiring Hub, and that nothing connected Amel Moussa to the site. This script:
- makes Amel Moussa (a Person with one @id) the author of every Article page, instead of "U Hirable" as an Organization;
- uses the square 512 px logo (uhirable-logo.png) instead of the 192 px favicon as the publisher logo;
- on the homepage, writes the Organization with its founder, both official profiles (LinkedIn, X) and its other spellings;
- on the About page, adds the same Organization and the Person.
"The Hiring Hub" is NOT used as another name: a different company (hiring-hub.com) uses it.
Running it twice changes nothing. Builders that write Article pages use the same author (build_sponsor_pages.py,
build_germany_pages.py); this script fixes any page copied from an older one.
"""
import glob
import json
import re

SITE = "https://uhirable.com/"
PERSON_ID = SITE + "about#amel-moussa"
ORG_ID = SITE + "#org"
LOGO = SITE + "uhirable-logo.png"

OLD_AUTHOR = '"author": {"@type": "Organization", "name": "U Hirable", "url": "https://uhirable.com/"}'
NEW_AUTHOR = '"author": {"@type": "Person", "@id": "%s", "name": "Amel Moussa", "url": "https://uhirable.com/about"}' % PERSON_ID
OLD_LOGOS = ['"logo": {"@type": "ImageObject", "url": "https://uhirable.com/favicon.png"}', '"logo": "https://uhirable.com/favicon.png"']

ORG = {
    "@type": "Organization",
    "@id": ORG_ID,
    "name": "U Hirable",
    "alternateName": ["UHirable", "U-Hirable"],
    "url": SITE,
    "logo": LOGO,
    "slogan": "One hub for every side of hiring",
    "email": "hello@uhirable.com",
    "founder": {"@id": PERSON_ID},
    "sameAs": ["https://www.linkedin.com/company/uhirable", "https://x.com/UHirable"],
}
PERSON = {
    "@type": "Person",
    "@id": PERSON_ID,
    "name": "Amel Moussa",
    "jobTitle": "Global Talent Acquisition Partner",
    "url": SITE + "about",
    "image": SITE + "amel-moussa.webp",
    "sameAs": ["https://www.linkedin.com/in/amel-moussa"],
}


def ld(obj):
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")


def fix_home(s):
    block = '<script type="application/ld+json" id="ld-schema">' + ld({"@context": "https://schema.org", "@graph": [ORG, PERSON]}) + "</script>"
    s = re.sub(r'<script type="application/ld\+json" id="ld-schema">.*?</script>', lambda m: block, s, count=1, flags=re.S)
    # The WebSite's other name was "The Hiring Hub", the name of another company: use the site's own spellings.
    s = s.replace('"alternateName": "The Hiring Hub", "url": "https://uhirable.com/"', '"alternateName": "UHirable", "url": "https://uhirable.com/"', 1)
    return s


def fix_about(s):
    m = re.search(r'(<script type="application/ld\+json">)(\{"@context": "https://schema.org", "@graph": .*?)(</script>)', s, flags=re.S)
    if not m:
        return s
    data = json.loads(m.group(2))
    graph = [n for n in data["@graph"] if n.get("@type") not in ("Organization", "Person")]
    for n in graph:
        if n.get("@type") == "AboutPage":
            n["about"] = {"@id": ORG_ID}
            n["mainEntity"] = {"@id": PERSON_ID}
    data["@graph"] = graph + [ORG, PERSON]
    return s[:m.start()] + m.group(1) + ld(data) + m.group(3) + s[m.end():]


def main():
    changed = 0
    for f in sorted(glob.glob("*.html")):
        s = open(f, encoding="utf-8").read()
        before = s
        s = s.replace(OLD_AUTHOR, NEW_AUTHOR)
        for old in OLD_LOGOS:
            s = s.replace(old, '"logo": {"@type": "ImageObject", "url": "%s"}' % LOGO if "ImageObject" in old else '"logo": "%s"' % LOGO)
        if f == "index.html":
            s = fix_home(s)
        elif f == "about.html":
            s = fix_about(s)
        if s != before:
            open(f, "w", encoding="utf-8").write(s)
            changed += 1
    print("entity_schema: pages changed", changed)


if __name__ == "__main__":
    main()
