"""Keskeytä julkaisu, jos julkisen GitHub-repon testitulosta ei voi varmistaa."""
import json
import re
import sys
import time
from urllib.request import urlopen

repo = "https://api.github.com/repos/MiroKur/K-ytt-liittym-projekti"
sha = sys.argv[1]
if not re.fullmatch("[0-9a-f]{40}", sha):
    sys.exit("Virheellinen SHA")


def read(path):
    with urlopen(repo + path, timeout=20) as response:
        return json.load(response)


for _ in range(24):
    runs = read("/actions/workflows/checks.yml/runs?event=push&branch=main&head_sha=" + sha)["workflow_runs"]
    if runs:
        run = max(runs, key=lambda item: item["run_number"])
        if run["status"] == "completed":
            if (run["conclusion"] != "success" or run["head_sha"] != sha
                    or run["head_branch"] != "main" or run["event"] != "push"):
                sys.exit("Main-haaran testit eivät läpäisseet tarkistusta")
            jobs = read(f"/actions/runs/{run['id']}/jobs")["jobs"]
            if not any(j["name"] == "test" and j["conclusion"] == "success" for j in jobs):
                sys.exit("Testityön onnistumista ei voitu varmistaa")
            if read("/commits/main")["sha"] != sha:
                sys.exit("Main on muuttunut. Hyväksy nykyinen versio erikseen.")
            break
    time.sleep(30)
else:
    sys.exit("Testitulosta ei saatu määräajassa")
