"""Loading and formatting helpers. No side effects, safe to import anywhere."""

from __future__ import annotations

import html
import json
import math
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def esc(value) -> str:
    return html.escape(str(value), quote=True)


def fmt(n) -> str:
    try:
        return f"{int(round(float(n))):,}"
    except (TypeError, ValueError):
        return "0"


def compact(n) -> str:
    n = float(n or 0)
    a = abs(n)
    if a >= 1e9:
        return f"{n / 1e9:.2f}B"
    if a >= 1e6:
        return f"{n / 1e6:.2f}M"
    if a >= 1e4:
        return f"{n / 1e3:.1f}K"
    return fmt(n)


def km(metres) -> str:
    return f"{(metres or 0) / 1000:,.2f} km"


def clock(seconds) -> str:
    seconds = max(0, int(round(seconds or 0)))
    h, m, s = seconds // 3600, (seconds // 60) % 60, seconds % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def parse_ts(value: str) -> datetime:
    try:
        return datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return datetime(2026, 1, 1)


def date_label(value: str) -> str:
    d = parse_ts(value)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def time_label(value: str) -> str:
    d = parse_ts(value)
    return f"{d.hour:02d}:{d.minute:02d}"


def day_key(value: str) -> str:
    return parse_ts(value).strftime("%Y-%m-%d")


def hsl(h: float, s: float, l: float, a: float = 1.0) -> str:
    return f"hsl({h % 360:.0f} {s * 100:.0f}% {l * 100:.0f}% / {a})"


def median(values):
    ordered = sorted(values)
    if not ordered:
        return 0.0
    mid = len(ordered) // 2
    if len(ordered) % 2:
        return float(ordered[mid])
    return (ordered[mid - 1] + ordered[mid]) / 2


def stdev(values):
    if len(values) < 2:
        return 0.0
    mean = sum(values) / len(values)
    return math.sqrt(sum((v - mean) ** 2 for v in values) / (len(values) - 1))


@dataclass
class Data:
    profile: dict = field(default_factory=dict)
    cars: dict = field(default_factory=dict)
    tracks: dict = field(default_factory=dict)
    tagmap: dict = field(default_factory=dict)
    runs: list = field(default_factory=list)

    def car(self, cid: str) -> str:
        return (self.cars.get(cid) or {}).get("name") or cid.replace("_", " ").title()

    def track(self, tid: str) -> str:
        return (self.tracks.get(tid) or {}).get("name") or tid.replace("_", " ").title()

    def car_class(self, cid: str) -> str:
        return (self.cars.get(cid) or {}).get("class") or ""

    def track_kind(self, tid: str) -> str:
        return (self.tracks.get(tid) or {}).get("kind") or ""

    def combo_label(self, car: str, track: str) -> str:
        return f"{self.car(car)} on {self.track(track)}"

    def run(self, rid: str):
        for r in self.runs:
            if r.get("id") == rid:
                return r
        return None


def _read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def load(data_dir: Path | None = None) -> Data:
    base = data_dir or DATA
    tags = _read_json(base / "tags.json", {}) or {}
    runs = _read_json(base / "runs.json", []) or []
    clean = []
    for r in runs:
        if not isinstance(r, dict):
            continue
        r.setdefault("tags", [])
        r.setdefault("session", "combo" if r.get("slot") == 2 else "clean")
        clean.append(r)
    clean.sort(key=lambda r: str(r.get("ts") or ""))
    return Data(
        profile=_read_json(base / "profile.json", {}) or {},
        cars=tags.get("cars", {}) or {},
        tracks=tags.get("tracks", {}) or {},
        tagmap=tags.get("tags", {}) or {},
        runs=clean,
    )


def base_path() -> str:
    """Relative prefix, so the site works at a domain root and at /repo/ alike."""
    depth = int(__import__("os").environ.get("OUTPACE_DEPTH", "0") or 0)
    return "../" * depth


def host() -> str:
    """Public origin, used only for the embed snippet and absolute OG URLs."""
    return (__import__("os").environ.get("OUTPACE_HOST") or "").rstrip("/") or "example.com"
