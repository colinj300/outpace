#!/usr/bin/env python3
"""Import an outpace-backup.txt into data/runs.json.

    python publish.py --backup "C:\\...\\apps\\lua\\Outpace\\outpace-backup.txt"
    python publish.py --backup ... --dry-run

Only the run history is used. A history entry whose peak matches a saved best
gets that best's curve, so the run has a graph; every other run is numbers only.

Then commit and push, or let the workflow build it:

    git add data && git commit -m "runs" && git push
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"

RECORD = re.compile(r"^(?P<key>[^\n]+)\n(?P<best>-?[\d.]+)\n(?P<curve>[^\n]*)$", re.S)
HIST = re.compile(r"^(?P<key>[^\n\t]+)\t(?P<peak>[\d.]+)\t(?P<dist>[\d.]+)\t(?P<time>[\d.]+)\t(?P<pct>[\d.]+)\t(?P<ts>\d+)$")


class BackupError(ValueError):
    pass


def section(text: str, name: str) -> str:
    match = re.search(rf"^#{name}\n(.*?)\n(?=^#|\Z)", text, re.S | re.M)
    return match.group(1) if match else ""


def parse_pbs(text: str) -> dict:
    bests = {}
    for record in text.split("\n#\n"):
        record = record.strip("\n")
        if not record:
            continue
        match = RECORD.match(record)
        if not match:
            continue
        curve = []
        for pair in match.group("curve").split(";"):
            bits = pair.split(",")
            if len(bits) < 2:
                continue
            try:
                curve.append({"d": float(bits[0]), "s": float(bits[1]),
                              "t": float(bits[2]) if len(bits) > 2 and bits[2] else None})
            except ValueError:
                continue
        bests[match.group("key")] = {"best": float(match.group("best")), "curve": curve}
    return bests


def parse_hist(text: str) -> list:
    rows = []
    for line in text.splitlines():
        match = HIST.match(line.strip())
        if not match:
            continue
        key = match.group("key")
        car, _, rest = key.partition("|")
        track, _, slot = rest.partition("#")
        rows.append(
            {
                "car": car,
                "track": track,
                "session": "combo" if slot == "2" else "clean",
                "slot": int(slot or 1),
                "peak": float(match.group("peak")),
                "dist": float(match.group("dist")),
                "time": float(match.group("time")),
                "pct": int(float(match.group("pct"))),
                "ts": datetime.fromtimestamp(int(match.group("ts"))).isoformat(timespec="seconds"),
            }
        )
    return rows


def convert(backup: Path, tags=None) -> tuple[list, dict]:
    try:
        text = backup.read_text(encoding="utf-8", errors="replace")
    except OSError as exc:
        raise BackupError(f"cannot read {backup}: {exc}") from exc
    if "OUTPACE" not in text or "#hist" not in text:
        raise BackupError("that does not look like an Outpace backup")

    bests = parse_pbs(section(text, "pbs"))
    rows = parse_hist(section(text, "hist"))

    out = []
    for row in rows:
        key = f"{row['car']}|{row['track']}#{row['slot']}"
        saved = bests.get(key)
        curve = []
        best = False
        if saved and abs(saved["best"] - row["peak"]) < 1.5 and saved["curve"]:
            curve = saved["curve"]
            best = abs(saved["best"] - row["peak"]) < 1.5
        if tags:
            row.setdefault("tags", []).extend(tags)
        row["curve"] = curve
        row["pb"] = best
        out.append(row)
    return out, bests


def existing_ids(runs: list, imported: list) -> set:
    seen = {(r.get("car"), r.get("track"), str(r.get("ts")), round(float(r.get("peak") or 0), 1)) for r in runs}
    fresh = []
    for run in imported:
        key = (run.get("car"), run.get("track"), str(run.get("ts")), round(float(run.get("peak") or 0), 1))
        if key in seen:
            continue
        seen.add(key)
        fresh.append(run)
    return fresh


def next_id(runs: list) -> str:
    best = 0
    for run in runs:
        digits = re.sub(r"\D", "", str(run.get("id") or ""))
        if digits:
            best = max(best, int(digits))
    return f"r{best + 1:04d}"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", required=True)
    parser.add_argument("--data", default=str(DATA))
    parser.add_argument("--tag", action="append", default=[], help="tag every imported run")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    data_dir = Path(args.data)
    runs_path = data_dir / "runs.json"
    runs = json.loads(runs_path.read_text(encoding="utf-8")) if runs_path.exists() else []

    try:
        imported, bests = convert(Path(args.backup), args.tag)
    except BackupError as exc:
        print(f"error: {exc}")
        return 1

    fresh = existing_ids(runs, imported)
    if not fresh:
        print(f"nothing new ({len(imported)} rows, all already present)")
        return 0

    base = len(runs)
    for i, run in enumerate(fresh):
        run["id"] = f"r{base + i + 1:04d}"
    fresh.sort(key=lambda r: r["ts"])
    runs.extend(fresh)
    runs.sort(key=lambda r: str(r.get("ts")))

    with_curve = sum(1 for r in fresh if r["curve"])
    plural = "" if len(fresh) == 1 else "s"
    print(f"{len(fresh)} new run{plural} ({with_curve} with a curve, {len(bests)} bests seen)")
    if args.dry_run:
        for run in fresh[:10]:
            print(f"  {run['ts']}  {run['car']} @ {run['track']}  {run['peak']:.0f}")
        return 0

    data_dir.mkdir(parents=True, exist_ok=True)
    runs_path.write_text(json.dumps(runs, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {len(runs)} runs to {runs_path}")
    if not with_curve:
        print("note: no curves found — did the backup include a #pbs section?")
    return 0


if __name__ == "__main__":
    sys.exit(main())
