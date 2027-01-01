"""Check, back up, migrate, deploy, check again. Stops at the first failure.

    python tools/deploy.py --dry-run     everything local, then print the rest
    python tools/deploy.py
    python tools/deploy.py --check       only look at the live site (GitHub runs this after it deploys)

The order matters: the migration only adds things, so the old site keeps working
on the new database, but the new site does not work on the old one.
"""

import argparse
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from rig import ROOT, environment, wrangler  # noqa: E402

LIVE = "https://outpace.rip"
PY = sys.executable


def step(label, command, dry=False):
    shown = " ".join(str(part) for part in command)
    print(f"\n== {label}\n   {shown}", flush=True)
    if dry:
        print("   (dry run, skipped)")
        return
    if subprocess.run(command, cwd=ROOT, env=environment()).returncode:
        raise SystemExit(f"\nstopped: {label} failed. Nothing after it ran.")


def get(path):
    request = urllib.request.Request(LIVE + path, headers={"user-agent": "Mozilla/5.0 (outpace deploy check)",
                                                           "cache-control": "no-cache"})
    try:
        with urllib.request.urlopen(request, timeout=30) as res:
            return res.status, res.headers, res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        return error.code, error.headers, error.read().decode("utf-8", "replace")


def smoke(stamp) -> list:
    """Read-only. Returns what is wrong."""
    wrong = []

    def want(ok, text):
        print(("  ok   " if ok else "  FAIL ") + text, flush=True)
        if not ok:
            wrong.append(text)

    for path in ("/", "/rankings", "/feed", "/start", "/sitemap.xml", "/robots.txt"):
        status, _, _ = get(path)
        want(status == 200, f"{path} answers {status}")
    _, headers, home = get("/")
    want(f"style.css?v={stamp}" in home, f"the new assets are live (stamp {stamp})")
    want("script-src 'self'" in (headers.get("content-security-policy") or ""), "security headers are on")
    status, _, text = get("/api/me")
    want(status == 401 and '"bad_token"' in text, f"/api/me without a token answers {status}")
    status, _, _ = get("/api/lookup?name=h4")
    want(status == 200, f"/api/lookup answers {status}")
    status, _, _ = get("/verify?c=x")
    want(status == 410, f"/verify with a bad code answers {status}")
    for link in sorted(set(re.findall(r'href="(/download/[^"]+)"', get("/start")[2]))):
        want(get(link)[0] == 200, f"{link} downloads")
    return wrong


def warm(rounds=14):
    """Each rankings view looks up a few more drivers, so ask until none are missing."""
    for _ in range(rounds):
        waiting = []
        for track in ("shuto_revival_project_beta", "nohesi_415", "nohesi_110"):
            if "Still reading" in get(f"/rankings?map={track}")[2]:
                waiting.append(track)
        if not waiting:
            print("  the boards are complete", flush=True)
            return
        print(f"  reading drivers for {len(waiting)} map(s)", flush=True)
        time.sleep(16)


def check_live() -> int:
    print(f"\n== live checks on {LIVE}")
    stamp = re.search(r'STAMP = "(\w+)"', (ROOT / "functions" / "_lib" / "stamp.js").read_text(encoding="utf-8"))[1]
    for attempt in range(4):  # a deploy takes a moment to reach every edge
        if not smoke(stamp):
            warm()
            print("\ndeployed")
            return 0
        if attempt < 3:
            print("  waiting 15 s and looking again", flush=True)
            time.sleep(15)
    print("\nTHE SITE IS LIVE BUT A CHECK FAILED. Roll back in the dashboard: Workers & Pages, outpace, Deployments.")
    return 1


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dry-run", action="store_true", help="touch nothing outside this computer")
    parser.add_argument("--check", action="store_true", help="only the live checks")
    args = parser.parse_args(argv)
    if args.check:
        return check_live()
    dry = args.dry_run
    tool = wrangler()

    step("build", [PY, "build.py", "--host", LIVE])
    step("unit tests", [PY, "-m", "pytest", "-q"])
    step("the whole site, offline", [PY, "tools/test_api.py", "--rig"])
    step("links", [PY, "tools/check.py"])
    step("back up the live database", [PY, "tools/backup.py", "--remote"], dry)
    step("migrate the live database", [*tool, "d1", "migrations", "apply", "outpace", "--remote"], dry)
    step("deploy", [*tool, "pages", "deploy", "site", "--project-name", "outpace", "--branch", "main",
                    "--commit-dirty=true"], dry)

    if dry:
        print(f"\n== live checks on {LIVE}\n   (dry run, skipped)")
        return 0
    return check_live()


if __name__ == "__main__":
    sys.exit(main())
