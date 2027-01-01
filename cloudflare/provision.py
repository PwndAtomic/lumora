"""Provision the existing Lumora Pages project and one D1 database using GitHub secrets.
No credentials are printed, persisted or committed.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
token = os.environ.get("CLOUDFLARE_API_TOKEN", "")
project = "uselumora"
database = "lumora-state"
if not account or not token:
    sys.exit("Cloudflare account ID and API token must be configured in repository secrets.")
api = "https://api.cloudflare.com/client/v4/accounts/" + urllib.parse.quote(account, safe="")

def call(path, method="GET", body=None, label="Cloudflare API"):
    request = urllib.request.Request(api + path, method=method,
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
        data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        # Only expose Cloudflare error codes. Never print headers, account tokens or full responses.
        try:
            errors = json.loads(error.read()).get("errors", [])
            codes = ", ".join(str(x.get("code")) for x in errors if isinstance(x, dict))
        except Exception:
            codes = ""
        sys.exit(f"{label} failed (HTTP {error.code}, Cloudflare codes: {codes}). Check Pages Edit and D1 Edit token permissions.")
    except (OSError, ValueError):
        sys.exit(f"{label} could not be reached.")
    if not result.get("success"):
        codes = ", ".join(str(x.get("code")) for x in result.get("errors", []) if isinstance(x, dict))
        sys.exit(f"{label} failed (Cloudflare codes: {codes}).")
    return result.get("result")

site=call("/pages/projects/"+project,label="Check the existing Pages project")
if not isinstance(site,dict) or site.get("subdomain") != project+".pages.dev":
    sys.exit("The configured uselumora Pages project is not available in this Cloudflare account.")
branch=site.get("production_branch") or "main"
rows=call("/d1/database?name="+urllib.parse.quote(database),label="List D1 databases")
matches=[d for d in (rows or []) if d.get("name")==database]
if len(matches)>1:
    sys.exit("More than one database with the configured name was returned.")
if matches:
    db=matches[0]
else:
    db=call("/d1/database",method="POST",body={"name":database,"jurisdiction":"eu"},label="Create the Lumora D1 database")
if not db.get("uuid"):
    sys.exit("Cloudflare did not return a D1 database ID.")
config={
    "name":project,
    "compatibility_date":"2026-12-01",
    "pages_build_output_dir":"./dist",
    "d1_databases":[{"binding":"DB","database_name":database,"database_id":db["uuid"]}]
}
pathlib.Path("wrangler.jsonc").write_text(json.dumps(config,indent=2)+"\n")
with open(os.environ["GITHUB_OUTPUT"], "a") as out:
    out.write(f"project={project}\nbranch={branch}\nurl=https://{project}.pages.dev\n")
print("Existing Pages project verified and D1 database ready for schema provisioning.")
