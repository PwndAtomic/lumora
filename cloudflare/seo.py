"""Generate useful, static public study guides and a canonical XML sitemap.

The app's private and hash-based routes are intentionally not indexable pages.
All guide text is authored in seo-pages.json; the HTML wrapper adds navigation,
metadata, accessible practice questions and links into existing study routes.
"""
import html
import json
import pathlib
import re
from urllib.parse import urlsplit

DATA = pathlib.Path(__file__).with_name("seo-pages.json")
SLUG = re.compile(r"[a-z0-9-]+(?:/[a-z0-9-]+)*\Z")

def esc(value):
    return html.escape(str(value), quote=True)

def url(slug):
    return "/" + slug + "/"

def anchor(link, cls=""):
    return '<a' + (' class="' + esc(cls) + '"' if cls else '') + ' href="' + esc(link["href"] if "href" in link else link["path"]) + '">' + esc(link["label"]) + '</a>'

def guide_card(page):
    return '<a class="seo-guide" href="' + esc(url(page["slug"])) + '"><strong>' + esc(page["title"]) + '</strong><span>' + esc(page["desc"]) + '</span></a>'

def load_pages():
    pages = json.loads(DATA.read_text(encoding="utf-8"))
    slugs = [p["slug"] for p in pages]
    if len(set(slugs)) != len(slugs) or not all(SLUG.fullmatch(s) for s in slugs):
        raise SystemExit("Invalid or duplicate public page slug")
    paths = {url(s) for s in slugs}
    for page in pages:
        if not page["title"] or not page["desc"] or not page["intro"] or not page["sections"]:
            raise SystemExit("Incomplete public page: " + page["slug"])
        for link in page.get("links", []):
            if link["path"] not in paths:
                raise SystemExit("Broken study guide link: " + link["path"])
        for action in (page.get("cta"), page.get("secondary")):
            if action and not action["href"].startswith("/#/"):
                raise SystemExit("Unsupported study app action: " + action["href"])
    return pages

def cards(items):
    return '<div class="seo-guide-grid">' + "".join(guide_card(p) for p in items) + '</div>'

def render_page(page, pages, site_url, version):
    slug = page["slug"]
    route = url(slug)
    canonical = site_url + route
    lang = page.get("lang", "en")
    nl = lang == "nl"
    title = page["title"] + " | Lumora"
    desc = page["desc"]
    anatomy = slug.startswith("anatomy/")
    footer = ('<footer class="seo-footer"><a href="/">Lumora</a><a href="/study-guides/">'
              + ("Alle studiegidsen" if nl else "All study guides") + '</a><a href="/anatomy/">Anatomy</a>'
              '<a href="/import-flashcards/">Import</a><a href="/#/">' + ("Open de app" if nl else "Open the app") + '</a></footer>')
    crumbs = '<a href="/">Lumora</a><span aria-hidden="true">/</span>'
    if anatomy:
        crumbs += '<a href="/anatomy/">Anatomy</a><span aria-hidden="true">/</span>'
    elif slug != "study-guides" and slug != "anatomy":
        crumbs += '<a href="/study-guides/">Study guides</a><span aria-hidden="true">/</span>'
    crumbs += '<span aria-current="page">' + esc(page["title"]) + '</span>'
    cta = '<div class="seo-actions">' + anchor(page["cta"], "seo-button primary")
    if page.get("secondary"):
        cta += anchor(page["secondary"], "seo-button")
    cta += '</div>'
    content = []
    for i, section in enumerate(page["sections"], 1):
        content.append('<section class="seo-section" aria-labelledby="section-' + str(i) + '"><h2 id="section-' + str(i) + '">' + esc(section["heading"]) + '</h2>')
        for para in section.get("paras", []):
            content.append('<p>' + esc(para) + '</p>')
        if section.get("items"):
            content.append('<ul>' + "".join("<li>" + esc(item) + "</li>" for item in section["items"]) + "</ul>")
        content.append("</section>")
    if page.get("practice"):
        content.append('<section class="seo-section" aria-labelledby="practice"><h2 id="practice">' + ("Oefenvragen" if nl else "Quick practice") + '</h2><p>' + ("Probeer eerst zelf te antwoorden. Open daarna de vraag om je antwoord te vergelijken." if nl else "Try answering before revealing the answer.") + '</p><div class="seo-questions">')
        for q, a in page["practice"]:
            content.append('<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>')
        content.append("</div></section>")
    if page.get("hub") == "all":
        content.append('<section class="seo-section"><h2>Flashcard and study tools</h2>' + cards([p for p in pages if not p["slug"].startswith("anatomy") and p["slug"] != slug]) + '</section>')
        content.append('<section class="seo-section"><h2>Anatomy guides</h2>' + cards([p for p in pages if p["slug"].startswith("anatomy") and not p.get("chapter")]) + '</section>')
        content.append('<section class="seo-section"><h2>Anatomy course chapters · HC3–HC14</h2>' + cards([p for p in pages if p.get("chapter")]) + '</section>')
    if page.get("hub") == "anatomy":
        content.append('<section class="seo-section"><h2>Explore by anatomical topic</h2>' + cards([p for p in pages if p["slug"].startswith("anatomy/") and not p.get("chapter")]) + '</section>')
        content.append('<section class="seo-section"><h2>Hoofdstukken · HC3–HC14</h2><p>De hoofdstukgidsen hieronder zijn in het Nederlands.</p>' + cards([p for p in pages if p.get("chapter")]) + '</section>')
    if page.get("chapter"):
        content.append('<aside class="seo-note"><strong>Over de 3D-kaarten</strong><p>De kaarten worden vanuit Anatavio geïmporteerd. De 3D-modellen blijven bij de atlas. Niet elk begrip heeft een gekoppeld model of herkenningspunt; sommige kaarten gebruiken een tekstvraag. Gebruik je cursus voor de vereiste leerstof.</p></aside>')
    if page.get("links"):
        content.append('<section class="seo-section"><h2>' + ("Verder oefenen" if nl else "Related study guides") + '</h2><div class="seo-related">' + "".join(anchor(x) for x in page["links"]) + "</div></section>")
    if page.get("chapter"):
        content.append('<nav class="seo-chapters" aria-label="Alle anatomiehoofdstukken"><strong>Hoofdstukken:</strong> ' + "".join(anchor({"path":url(p["slug"]),"label":"HC"+p["chapter"]}) for p in pages if p.get("chapter")) + '</nav>')
    note = ("Voor deze openbare gids is geen account nodig. Je kunt in Lumora een gastaccount gebruiken of inloggen om je voortgang te synchroniseren." if nl else "You can read this guide without an account. Study as a guest in Lumora, or sign in to synchronize your progress.")
    return f'''<!doctype html>
<html lang="{esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#5547d0">
<link rel="canonical" href="{esc(canonical)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/seo.css?v={esc(version)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Lumora">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{esc(canonical)}">
<meta property="og:image" content="{esc(site_url)}/og-image.svg">
<meta name="twitter:card" content="summary_large_image">
</head>
<body class="seo-page">
<a class="seo-skip" href="#content">{'Naar inhoud' if nl else 'Skip to content'}</a>
<header class="seo-header">
<a class="seo-logo" href="/"><img src="/favicon.svg" alt="" width="34" height="34"><span>Lumora</span></a>
<nav aria-label="{'Hoofdnavigatie' if nl else 'Main navigation'}"><a href="/study-guides/">{'Studiegidsen' if nl else 'Study guides'}</a><a href="/anatomy/">Anatomy</a></nav>
<a class="seo-button primary" href="/#/">{'Open Lumora' if nl else 'Open Lumora'}</a>
</header>
<main id="content" class="seo-main">
<nav class="seo-breadcrumb" aria-label="{'Kruimelpad' if nl else 'Breadcrumb'}">{crumbs}</nav>
<article>
<div class="seo-hero">
<p class="seo-eyebrow">{'Anatomie · HC'+esc(page["chapter"]) if page.get("chapter") else 'Study with Lumora'}</p>
<h1>{esc(page["title"])}</h1>
<p class="seo-lead">{esc(page["intro"])}</p>
{cta}
<p class="seo-caption">{esc(note)}</p>
</div>
{''.join(content)}
<div class="seo-end"><h2>{'Klaar om te oefenen?' if nl else 'Ready to practise?'}</h2>{cta}</div>
</article>
</main>
{footer}
</body>
</html>
'''

def sitemap(pages, site_url):
    urls = [site_url + "/"] + [site_url + url(p["slug"]) for p in pages]
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join("  <url><loc>" + esc(u) + "</loc></url>\n" for u in urls) + "</urlset>\n"

def build_public_pages(dist, site_url, version):
    pages = load_pages()
    for page in pages:
        target = dist / page["slug"] / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render_page(page, pages, site_url, version), encoding="utf-8")
    (dist / "sitemap.xml").write_text(sitemap(pages, site_url), encoding="utf-8")
    print(f"Published {len(pages)} static study guides and a canonical sitemap of {len(pages)+1} URLs.")
