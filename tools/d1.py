"""Run one SQL statement through `wrangler d1 execute`. Shared by the tools here."""

import json
import re
import subprocess

from rig import ROOT, environment, wrangler


def add_target(parser) -> None:
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--remote", action="store_true", help="the live database")
    group.add_argument("--local", action="store_true", help="a local one")
    parser.add_argument("--persist-to", default="", help="where the local one lives")


def target(args) -> list:
    if args.remote:
        return ["--remote"]
    return ["--local", *(["--persist-to", args.persist_to] if args.persist_to else [])]


def query(args, sql: str) -> list:
    """Rows as dicts. Callers validate every value first: there is no binding here."""
    sql = re.sub(r"\s+", " ", sql).strip()
    done = subprocess.run([*wrangler(), "d1", "execute", "outpace", *target(args), "--json", "--yes", "--command", sql],
                          cwd=ROOT, env=environment(), capture_output=True, text=True, encoding="utf-8")
    start = done.stdout.find("[")
    if done.returncode or start < 0:
        raise SystemExit((done.stderr or done.stdout).strip()[-1500:])
    results = json.loads(done.stdout[start:])
    return results[-1].get("results") or []
