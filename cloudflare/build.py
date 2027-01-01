"""Build the small, self-contained Lumora Pages bundle without unused legacy anatomy assets."""
import html
import json
import os
import pathlib
import re
import shutil
from html.parser import HTMLParser
from urllib.parse import urlsplit
from seo import build_public_pages
from ocr_build import build_ocr

ROOT = pathlib.Path(".").resolve()
DIST = ROOT / "dist"
SITE_URL = "https://uselumora.pages.dev"
VERSION = re.sub(r"[^a-zA-Z0-9._-]", "", os.environ.get("GITHUB_SHA","dev"))[:12] or "dev"
CORE = {"index.html","app.js","sw.js","auth-config.js","manifest.webmanifest","favicon.svg","logo.svg","og-image.svg","robots.txt","sitemap.xml","_headers","google1224cc0560562635.html","404.html"}
class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files=set(CORE)
    def handle_starttag(self,tag,attributes):
        attrs=dict(attributes)
        values=[]
        if tag=="script" and "src" in attrs: values.append(attrs["src"])
        if tag=="link" and attrs.get("rel") in ("stylesheet","icon","apple-touch-icon","manifest"): values.append(attrs.get("href",""))
        if tag=="img": values.append(attrs.get("src",""))
        for raw in values:
            u=urlsplit(raw)
            if u.scheme or u.netloc or not u.path: continue
            path=u.path.removeprefix("./")
            if "/" in path or path.startswith("."): continue
            if (ROOT/path).is_file(): self.files.add(path)
            else: raise SystemExit("Missing referenced static asset: "+path)

if DIST.exists(): shutil.rmtree(DIST)
DIST.mkdir()
source=(ROOT/"index.html").read_text()
parser=Assets();parser.feed(source)
for file in sorted(parser.files):
    path=ROOT/file
    if not path.is_file(): raise SystemExit("Missing static asset: "+file)
    shutil.copyfile(path,DIST/file)
# Every build has immutable URL versions, so older service workers and browsers cannot mix releases.
def version_asset(match):
    before,asset,quote=match.groups()
    parsed=urlsplit(asset)
    if parsed.scheme or parsed.netloc or not parsed.path.endswith((".js",".css")): return match.group(0)
    return before+parsed.path+"?v="+VERSION+quote
source=re.sub(r"((?:src|href)=['\"])([^'\"]+)(['\"])",version_asset,source)
if "rel='canonical'" not in source and 'rel="canonical"' not in source:
    source=source.replace("</head>",'<link rel="canonical" href="'+SITE_URL+'/"></head>')
(DIST/"index.html").write_text(source)
# Public guides are ordinary indexed HTML paths, independent of the app shell.
build_public_pages(DIST, SITE_URL, VERSION)
# app.js is loaded after authentication; use the same release ID as the rest of the shell.
auth=DIST/"auth.js"
if auth.exists():
    auth.write_text(re.sub(r"app\.js\?v=[a-zA-Z0-9._-]+","app.js?v="+VERSION,auth.read_text()))
(DIST/"auth-config.js").write_text("window.LUMORA_AUTH = "+json.dumps({"url":SITE_URL})+";\n")
sw=DIST/"sw.js"
sw.write_text(sw.read_text().replace("__LUMORA_BUILD__",VERSION))
shutil.copyfile(ROOT/"cloudflare/_routes.json",DIST/"_routes.json")
assets=["./","index.html","favicon.svg","manifest.webmanifest","auth-config.js?v="+VERSION,"app.js?v="+VERSION]
for file in sorted(parser.files):
    if file.endswith((".js",".css")) and file not in ("sw.js","app.js","auth-config.js"):
        assets.append(file+"?v="+VERSION)
    elif file.endswith(".svg") and file not in assets: assets.append(file)
(DIST/"shell-manifest.json").write_text(json.dumps({"version":VERSION,"assets":list(dict.fromkeys(assets))},separators=(",",":"))+"\n")
# Lazy modules stay outside the service worker install manifest.
import base64, hashlib, subprocess, tarfile, tempfile
for name in ('ai-ui.mjs','ai-files.mjs','ai-core.mjs','ai-ocr.mjs'):
    shutil.copyfile(ROOT/name,DIST/name)
for name in ('app.js','ai-ui.mjs','ai-files.mjs'):
    asset=DIST/name
    asset.write_text(re.sub(r'(\./ai-[a-z]+\.mjs)',r'\g<1>?v='+VERSION,asset.read_text()))
with tempfile.TemporaryDirectory() as work:
    subprocess.run(['npm','pack','--silent','--ignore-scripts','pdfjs-dist@5.4.624'],cwd=work,check=True,timeout=120)
    package=pathlib.Path(work)/'pdfjs-dist-5.4.624.tgz'
    integrity=base64.b64encode(hashlib.sha512(package.read_bytes()).digest()).decode()
    if integrity!='sm6TxKTtWv1Oh6n3C6J6a8odejb5uO4A4zo/2dgkHuC0iu8ZMAXOezEODkVaoVp8nX1Xzr+0WxFJJmUr45hQzg==':
        raise ValueError('Unexpected PDF.js package')
    with tarfile.open(package) as archive:
        for name in ('pdf.min.mjs','pdf.worker.min.mjs','LICENSE'):
            src='package/'+('legacy/build/' if name!='LICENSE' else '')+name
            (DIST/(name if name!='LICENSE' else 'pdfjs-LICENSE.txt')).write_bytes(archive.extractfile(src).read())
        # PDF rendering and CJK fonts used by scanned/mixed PDFs. Lazy fetched.
        for member in archive.getmembers():
            if member.isfile() and member.name.startswith(('package/cmaps/','package/standard_fonts/')):
                target = DIST / member.name.removeprefix('package/')
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(archive.extractfile(member).read())

build_ocr(ROOT,DIST)

sizes=[f.stat().st_size for f in DIST.rglob('*') if f.is_file()]
print(f"Lumora static bundle: {len(sizes)} files, {sum(sizes)/1024:.1f} KiB; no API responses or legacy anatomy assets included.")

