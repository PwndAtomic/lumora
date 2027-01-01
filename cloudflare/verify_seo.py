"""Deployment check of public SEO resources, no login or study-account requests."""
import concurrent.futures
import os
import pathlib
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

SITE = os.environ.get("SITE_URL", "").rstrip("/")
BUILD = os.environ.get("GITHUB_SHA", "")
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}

def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Lumora-deployment-check", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=15) as result:
        if result.status != 200:
            raise ValueError(f"{url}: status {result.status}")
        final = urllib.parse.urlsplit(result.geturl())
        if f"{final.scheme}://{final.netloc}" != SITE or final.path != urllib.parse.urlsplit(url).path:
            raise ValueError(f"{url}: did not resolve at its canonical path")
        return result.read()

def cache_bust(url):
    return url + "?build=" + urllib.parse.quote(BUILD)

class Canonical(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = []
        self.noindex = False
    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.values.append(attrs.get("href"))
        if tag == "meta" and attrs.get("name", "").lower() == "robots" and "noindex" in attrs.get("content", "").lower():
            self.noindex = True

def check_page(url):
    parser = Canonical()
    parser.feed(download(cache_bust(url)).decode("utf-8"))
    if parser.values != [url] or parser.noindex:
        raise ValueError(f"{url}: missing/incorrect canonical or noindex")

def run():
    expected = pathlib.Path("dist/sitemap.xml").read_bytes()
    actual = download(cache_bust(SITE + "/sitemap.xml"))
    if expected != actual:
        raise ValueError("Sitemap is not yet the current deployed build")
    urls = [item.text for item in ET.fromstring(actual).findall("s:url/s:loc", NS)]
    if not urls or len(urls) != len(set(urls)):
        raise ValueError("Empty or duplicate sitemap")
    if any(not u.startswith(SITE + "/") or urllib.parse.urlsplit(u).query or urllib.parse.urlsplit(u).fragment for u in urls):
        raise ValueError("Non-canonical or private URL in sitemap")
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(check_page, urls))
    print(f"Verified sitemap and all {len(urls)} canonical public URLs (HTTP 200).")

if __name__ == "__main__":
    try:
        run()
    except Exception as error:
        print(f"Public search page verification not ready: {error}", file=sys.stderr)
        sys.exit(1)
