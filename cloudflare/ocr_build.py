"""Download pinned OCR dependencies during build; serve everything same-origin."""
import base64
import hashlib
import json
import pathlib
import shutil
import subprocess
import tarfile
import tempfile
from concurrent.futures import ThreadPoolExecutor

def build_ocr(root, dist):
    dest = dist / "ocr-v1"
    dest.mkdir()
    manifest = json.loads((root / "cloudflare/ocr-assets.json").read_text())
    def install(entry):
        spec, meta = entry
        with tempfile.TemporaryDirectory() as work:
            subprocess.run(["npm", "pack", "--silent", "--ignore-scripts", spec], cwd=work, check=True, timeout=180, stdout=subprocess.DEVNULL)
            package = pathlib.Path(work) / meta["archive"]
            if base64.b64encode(hashlib.sha512(package.read_bytes()).digest()).decode() != meta["sha512"]:
                raise ValueError("Unexpected OCR archive: " + spec)
            with tarfile.open(package) as archive:
                for source, target in meta["files"].items():
                    path = dest / target
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_bytes(archive.extractfile(source).read())
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(install, manifest.items()))
    shutil.copyfile(root / "ai-ocr-worker.js", dest / "ai-ocr-worker.js")
