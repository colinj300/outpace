#!/usr/bin/env python3
"""Write deterministic sample data so the site is not empty before real runs exist.

    python tools/make_sample.py

Overwrites data/profile.json, data/tags.json and data/runs.json.
"""

import json
import math
import random
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

CARS = {
    "bmw_z4": {"name": "BMW Z4", "class": "Road"},
    "porsche_911_gt3": {"name": "Porsche 911 GT3", "class": "Track"},
    "nissan_gtr": {"name": "Nissan GT-R", "class": "Track"},
    "honda_s2000": {"name": "Honda S2000", "class": "Road"},
    "toyota_supra": {"name": "Toyota Supra", "class": "Drift"},
}

TRACKS = {
    "srp_shutoko": {"name": "Shutoko Revival", "kind": "Highway"},
    "nohesi_canyon": {"name": "Canyon Run", "kind": "Canyon"},
    "nohesi_highway": {"name": "No Hesi Highway", "kind": "Highway"},
}

TAGS = [
    ("clean", "clean line"),
    ("combo", "combo"),
    ("night", "after midnight"),
    ("wet", "wet"),
    ("first-run", "first run in a while"),
    ("warm-up", "warm-up"),
    ("after-work", "after work"),
    ("late", "late session"),
    ("crash", "ended in a crash"),
    ("close", "close to PB"),
    ("weekend", "weekend"),
    ("traffic", "heavy traffic"),
]

NOTES = [
    "Throttle felt good through the third bend.",
    "Lost the rear on the exit, saved it, kept going.",
    "Clean until the bridge, then got greedy.",
    "Line was scruffy but the pace held.",
    "Best first minute I have had on this combo.",
    "Traffic everywhere, still managed to hold a rhythm.",
    "Ran out of road before I ran out of nerve.",
    "Brakes were fading by the end.",
]

PROFILE = {
    "name": "Ash",
    "handle": "ash",
    "callsign": "SLIPSTREAM",
    "bio": "Highway runs, clean lines, no combos before midnight. Losing to my own ghost since 2024.",
    "since": "2024-03-11",
    "accent": 158,
    "public": True,
    "pinned": {"car": "bmw_z4", "track": "srp_shutoko", "target": 9_000_000, "text": "sub-9M on the Shutoko"},
    "garage": [
        {"car": "bmw_z4", "note": "The only car that behaves"},
        {"car": "porsche_911_gt3", "note": "For the canyon, badly"},
        {"car": "toyota_supra", "note": "Combo abuse"},
    ],
    "links": {"Discord": "https://discord.com/users/0000", "YouTube": "https://youtube.com/@example"},
}


def curve(peak, duration, k, rng):
    """Monotonic score samples, 20 m apart, roughly one a second."""
    out = []
    t = 0.0
    dist = 0.0
    high = 0.0
    while t < duration:
        shaped = (t / duration) ** k
        noise = 1 + rng.uniform(-0.020, 0.020)
        value = max(high, peak * shaped * noise) if t > 0 else 0.0
        high = value
        out.append({"d": round(dist, 1), "t": round(t, 2), "s": round(value, 1)})
        step = rng.uniform(0.75, 1.35)
        t += step
        dist += rng.uniform(38, 62) * step
    out.append({"d": round(dist, 1), "t": round(duration, 2), "s": float(peak)})
    return out


def main():
    rng = random.Random(20240517)
    DATA.mkdir(exist_ok=True)
    (DATA / "profile.json").write_text(json.dumps(PROFILE, indent=2) + "\n", encoding="utf-8")
    (DATA / "tags.json").write_text(
        json.dumps({"cars": CARS, "tracks": TRACKS, "tags": dict(TAGS)}, indent=2) + "\n", encoding="utf-8"
    )

    combos = [(c, t) for c in CARS for t in TRACKS]
    best = {}
    runs = []
    n = 0
    day = 0
    start = datetime(2025, 9, 1, 7, 0)
    while day < 232:
        count = rng.choice([0, 0, 1, 1, 1, 2, 2, 3, 4])
        session_start = start + timedelta(days=day, hours=rng.randint(-5, 7), minutes=rng.randint(0, 59))
        for k in range(count):
            car, track = rng.choice(combos)
            combo = f"{car}|{track}"
            session = "combo" if rng.random() < 0.22 else "clean"
            known = best.get(combo, 0)
            growth = 620_000 + known * rng.uniform(0.72, 1.14)
            peak = int(growth if session == "combo" else growth / 2.35)
            if rng.random() < 0.09:
                peak = int(peak * rng.uniform(1.04, 1.16))
            duration = peak / rng.uniform(6_500, 11_500)
            k_curve = rng.uniform(2.0, 2.5) if session == "combo" else rng.uniform(1.5, 1.9)
            crv = curve(peak, duration, k_curve, rng)
            dist = crv[-1]["d"]
            pct = 0 if known == 0 else min(999, round(peak / known * 100))
            if peak > known:
                best[combo] = peak
            tags = [rng.choice(TAGS)[0]]
            if rng.random() < 0.18:
                tags.append("night")
            if rng.random() < 0.1:
                tags.append("crash" if rng.random() < 0.6 else "wet")
            n += 1
            ts = session_start + timedelta(minutes=rng.randint(6, 52) * k, seconds=rng.randint(0, 59))
            runs.append(
                {
                    "id": f"r{n:04d}",
                    "ts": ts.isoformat(timespec="seconds"),
                    "car": car,
                    "track": track,
                    "peak": peak,
                    "dist": round(dist, 1),
                    "time": round(duration, 1),
                    "pct": pct,
                    "session": session,
                    "slot": 1 if session == "clean" else 2,
                    "curve": crv,
                    "tags": sorted(set(tags)),
                    "note": rng.choice(NOTES) if rng.random() < 0.3 else "",
                    "clip": "",
                    "shot": "",
                    "invalid": rng.random() < 0.03,
                }
            )
        day += 1 if rng.random() < 0.72 else 2

    runs.sort(key=lambda r: r["ts"])
    # Regenerate pct against the combo best at the time, and pull a few retired PBs out as PBs.
    seen = {}
    for r in runs:
        combo = f"{r['car']}|{r['track']}"
        prior = seen.get(combo, 0)
        r["pct"] = 0 if prior == 0 else min(999, round(r["peak"] / prior * 100))
        if r["peak"] > prior:
            seen[combo] = r["peak"]
            r["pb"] = True
    # only a handful of holds
    pbs = [r for r in runs if r.get("pb")]
    keep = set(r["id"] for r in rng.sample(pbs, min(13, len(pbs))))
    for r in runs:
        r["pb"] = r["id"] in keep
    ids = set(r["id"] for r in runs)
    runs = [r for r in runs if rng.random() > 0.02 or r["id"] in keep or r["id"] in list(ids)[:40]]
    (DATA / "runs.json").write_text(json.dumps(runs, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {len(runs)} runs across {len(CARS)} cars and {len(TRACKS)} tracks")


if __name__ == "__main__":
    main()
