"""Take what the in-game app queued and push it through the real ingest path.

    python tools/test_queue.py path/to/tracker/publish-queue.jsonl
    python tools/test_queue.py QUEUE --base http://127.0.0.1:8788 --name h4

The site must be running locally. The queue file is only read.
"""

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import test_api as api  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("queue", type=Path)
    parser.add_argument("--base", default=api.BASE)
    parser.add_argument("--name", default="h4")
    args = parser.parse_args()
    api.BASE = args.base.rstrip("/")
    if not api.BASE.startswith(("http://127.0.0.1:", "http://localhost:")):
        parser.error("local sites only")

    runs, broken = [], 0
    for line in args.queue.read_text(encoding="utf-8").splitlines():
        try:
            runs.append(json.loads(line))
        except ValueError:
            broken += bool(line.strip())
    print(f"{len(runs)} queued runs, {broken} unreadable lines")
    if not runs:
        return 1

    linked = api.claim(args.name, f"queue-{int(time.time())}")
    if linked.status != 200:
        print("claim failed:", linked)
        return 1
    bad = 0
    for start in range(0, len(runs), 20):
        res = api.post_runs(linked.json["token"], runs[start:start + 20])
        print("ingest:", res.status, {k: v for k, v in res.json.items() if k != "stored"}, len(res.json.get("stored", [])), "stored")
        bad += res.status != 200
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
