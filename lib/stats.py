"""Every derived number the site shows. Pure functions over runs, no rendering."""

from __future__ import annotations

from datetime import datetime, timedelta

from . import model

SEGMENT_WINDOWS = (500, 1000, 2000)


def combo_key(run) -> str:
    return f"{run.get('car')}|{run.get('track')}|{run.get('session', 'clean')}"


def annotate(runs):
    """Fill delta, pct, record and rate. Mutates and returns the same list."""
    prior = {}
    for run in sorted(runs, key=lambda r: str(r.get("ts") or "")):
        key = combo_key(run)
        best = prior.get(key, 0)
        run["prior"] = best
        run["delta"] = (run.get("peak") or 0) - best if best else 0
        run["pct"] = 100 if not best else round((run.get("peak") or 0) / best * 100)
        run["record"] = bool(best) and (run.get("peak") or 0) > best
        if not best:
            run["record"] = True
        if (run.get("peak") or 0) > best:
            prior[key] = run["peak"]
        duration = run.get("time") or 0
        run["rate"] = (run.get("peak") or 0) / duration if duration > 0 else 0
    return runs


def combos(runs):
    """One entry per car, track and session, newest activity first."""
    table = {}
    for run in runs:
        key = combo_key(run)
        row = table.setdefault(
            key,
            {"key": key, "car": run.get("car"), "track": run.get("track"),
             "session": run.get("session", "clean"), "runs": [], "best": None, "last": None},
        )
        row["runs"].append(run)
        if row["best"] is None or (run.get("peak") or 0) > (row["best"].get("peak") or 0):
            row["best"] = run
        if row["last"] is None or str(run.get("ts")) > str(row["last"].get("ts")):
            row["last"] = run
    out = []
    for row in table.values():
        row["runs"].sort(key=lambda r: str(r.get("ts") or ""), reverse=True)
        row["count"] = len(row["runs"])
        row["pct_of_best"] = 100
        out.append(row)
    out.sort(key=lambda r: str((r["last"] or {}).get("ts") or ""), reverse=True)
    return out


def top_runs(runs, car, track, session, limit=10):
    rows = [r for r in runs if r.get("car") == car and r.get("track") == track
            and r.get("session", "clean") == session]
    rows.sort(key=lambda r: (r.get("peak") or 0), reverse=True)
    return rows[:limit]


def best_curve_for(runs, car, track, session, before_ts=None):
    """The best curve on a combo, optionally as of a timestamp."""
    best = None
    for run in runs:
        if run.get("car") != car or run.get("track") != track:
            continue
        if run.get("session", "clean") != session:
            continue
        if before_ts and str(run.get("ts")) >= str(before_ts):
            continue
        if not run.get("curve"):
            continue
        if best is None or (run.get("peak") or 0) > (best.get("peak") or 0):
            best = run
    return best


def score_at(curve, distance):
    curve = curve or []
    if not curve:
        return None
    if distance <= curve[0].get("d", 0):
        return curve[0].get("s", 0)
    for i in range(1, len(curve)):
        if curve[i].get("d", 0) >= distance:
            a, b = curve[i - 1], curve[i]
            span = (b.get("d", 0) - a.get("d", 0)) or 1
            return a.get("s", 0) + (b.get("s", 0) - a.get("s", 0)) * ((distance - a.get("d", 0)) / span)
    return curve[-1].get("s", 0)


def segments(runs, window):
    """Segment PBs: the fastest stretch of `window` metres in any curve."""
    import bisect

    out = []
    for run in runs:
        curve = run.get("curve") or []
        if len(curve) < 2:
            continue
        distances = [p.get("d", 0) for p in curve]
        for i, point in enumerate(curve):
            j = bisect.bisect_left(distances, point.get("d", 0) + window, lo=i + 1)
            while j < len(curve) and distances[j] < point.get("d", 0) + window:
                j += 1
            if j >= len(curve):
                continue
            end = curve[j]
            out.append({"run": run, "window": window, "from": point.get("d", 0),
                        "gain": (end.get("s", 0) - point.get("s", 0)),
                        "time": (end.get("t", 0) - point.get("t", 0))})
    out.sort(key=lambda r: r["gain"], reverse=True)
    return out


def best_segments(runs, limit=3):
    rows = []
    for window in SEGMENT_WINDOWS:
        rows.extend(segments(runs, window)[:limit])
    rows.sort(key=lambda r: (r["window"], r["gain"]), reverse=True)
    return rows


def loss_map(run, runs):
    """Signed gap to the best curve at the time, per 5% of the run."""
    reference = best_curve_for(runs, run.get("car"), run.get("track"), run.get("session", "clean"),
                              before_ts=run.get("ts"))
    curve = run.get("curve") or []
    if not reference or len(curve) < 2:
        return []
    top = run.get("dist") or curve[-1].get("d", 0) or 1
    buckets = []
    for i in range(20):
        at = top * (i + 0.5) / 20
        mine = score_at(curve, at)
        theirs = score_at(reference.get("curve"), at)
        if mine is None or theirs is None or not theirs:
            buckets.append(None)
            continue
        buckets.append((mine - theirs) / theirs * 100)
    return buckets


def loss_heat(runs, limit=400):
    buckets = [[] for _ in range(20)]
    for run in runs[:limit]:
        for i, value in enumerate(loss_map(run, runs)):
            if value is not None:
                buckets[i].append(value)
    return [model.median(b) if b else None for b in buckets]


def weekly(runs):
    """Average pct and total per ISO week, oldest first."""
    weeks = {}
    for run in runs:
        d = model.parse_ts(run.get("ts"))
        iso = d.isocalendar()
        key = f"{iso[0]}-W{iso[1]:02d}"
        row = weeks.setdefault(key, {"key": key, "start": d - timedelta(days=d.weekday()),
                                     "pcts": [], "count": 0, "peak": 0})
        if run.get("pct"):
            row["pcts"].append(run["pct"])
        row["count"] += 1
        row["peak"] = max(row["peak"], run.get("peak") or 0)
    out = []
    for row in weeks.values():
        out.append({"key": row["key"], "start": row["start"], "count": row["count"],
                    "avg": sum(row["pcts"]) / len(row["pcts"]) if row["pcts"] else None,
                    "peak": row["peak"]})
    out.sort(key=lambda r: r["start"])
    return out


def calendar(runs, days=364):
    """Day -> run count, most recent last, with blanks for the whole span."""
    counts = {}
    for run in runs:
        counts[model.day_key(run.get("ts"))] = counts.get(model.day_key(run.get("ts")), 0) + 1
    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    start = today - timedelta(days=days - 1)
    start -= timedelta(days=start.weekday())
    cells = []
    day = start
    while day <= today:
        key = day.strftime("%Y-%m-%d")
        cells.append({"date": day, "key": key, "count": counts.get(key, 0)})
        day += timedelta(days=1)
    return cells


def streaks(runs):
    days = sorted({model.day_key(r) for r in runs})
    if not days:
        return {"current": 0, "longest": 0}
    dates = [datetime.fromisoformat(d) for d in days]
    longest = current = 1
    for a, b in zip(dates, dates[1:]):
        if (b - a).days == 1:
            current += 1
            longest = max(longest, current)
        else:
            current = 1
    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    current = 0
    cursor = today
    keys = set(days)
    while cursor.strftime("%Y-%m-%d") in keys:
        current += 1
        cursor -= timedelta(days=1)
    return {"current": current, "longest": longest}


def consistency(runs, car=None, track=None, session=None, limit=10):
    rows = [r for r in runs
            if (car is None or r.get("car") == car)
            and (track is None or r.get("track") == track)
            and (session is None or r.get("session") == session)][:limit]
    pcts = [r["pct"] for r in rows if r.get("pct")]
    if len(pcts) < 3:
        return None
    return model.stdev(pcts)


def comeback(runs):
    dates = sorted({model.day_key(r) for r in runs})
    if len(dates) < 2:
        return None
    gaps = []
    for a, b in zip(dates, dates[1:]):
        gaps.append((b - a).days)
    longest = max(gaps)
    idx = gaps.index(longest)
    return {"days": longest, "back": dates[idx + 1],
            "run": next((r for r in runs if model.day_key(r.get("ts")) == dates[idx + 1]), None)}


def today_in_history(runs, today=None):
    today = today or datetime.now().date()
    out = []
    for run in runs:
        d = model.parse_ts(run.get("ts")).date()
        if (d.month, d.day) == (today.month, today.day) and d.year < today.year:
            out.append({"run": run, "years": today.year - d.year})
    out.sort(key=lambda r: (r["years"], -(r["run"].get("peak") or 0)))
    return out


def personal_bests(runs):
    best = {}
    for run in runs:
        key = f"{run.get('car')}|{run.get('track')}"
        if key not in best or (run.get("peak") or 0) > (best[key].get("peak") or 0):
            best[key] = run
    return sorted(best.values(), key=lambda r: (r.get("peak") or 0), reverse=True)


def retired_records(runs):
    """PBs that were later beaten, newest first."""
    out = []
    for run in runs:
        if not run.get("record"):
            continue
        later = [r for r in runs if combo_key(r) == combo_key(run) and str(r.get("ts")) > str(run.get("ts"))]
        if later:
            out.append(run)
    out.sort(key=lambda r: (r.get("peak") or 0), reverse=True)
    return out


def milestones(runs):
    return {
        "runs": len(runs),
        "distance": sum(r.get("dist") or 0 for r in runs),
        "time": sum(r.get("time") or 0 for r in runs),
        "cars": len({r.get("car") for r in runs}),
        "tracks": len({r.get("track") for r in runs}),
        "days": len({model.day_key(r.get("ts")) for r in runs}),
        "night": len([r for r in runs if "night" in (r.get("tags") or [])]),
        "clean": len([r for r in runs if r.get("session") == "clean"]),
        "combo": len([r for r in runs if r.get("session") == "combo"]),
    }


def hours(runs):
    """Run count per hour of day."""
    out = [0] * 24
    for run in runs:
        out[model.parse_ts(run.get("ts")).hour] += 1
    return out


# --- titles -------------------------------------------------------------

TITLES = [
    ("marathon", lambda s, r: s["runs"] >= 300, "Marathon", "300 runs in the book."),
    ("regular", lambda s, r: s["runs"] >= 100, "Regular", "A hundred runs. You live here."),
    ("purist", lambda s, r: s["clean"] / max(1, s["runs"]) > 0.85 and s["runs"] > 30,
     "Clean Line Purist", "Almost never touches a combo."),
    ("merchant", lambda s, r: s["combo"] / max(1, s["runs"]) > 0.5 and s["runs"] > 20,
     "Combo Merchant", "Points first, pride second."),
    ("night", lambda s, r: s["night"] >= 25, "Night Shift", "The road is better after midnight."),
    ("streak", lambda s, r: streaks(r)["longest"] >= 10, "Streak Keeper", "Ten days in a row, at least."),
    ("steady", lambda s, r: (consistency(r) or 99) < 4 and s["runs"] > 15,
     "Metronome", "Your runs land within a few percent of each other."),
    ("canyon", lambda s, r: s["tracks"] >= 3, "Explorer", "Best on three different roads."),
    ("early", lambda s, r: sum(hours(r)[5:9]) / max(1, s["runs"]) > 0.2,
     "Dawn Patrol", "A fifth of your runs start before nine."),
    ("rookie", lambda s, r: True, "Newcomer", "Just here to drive."),
]


def titles(runs):
    stats = milestones(runs)
    out = [{"key": k, "name": n, "desc": d} for k, test, n, d in TITLES if test(stats, runs)]
    return out


def badge_shelf(runs):
    """(key, name, description, earned, progress 0..1)"""
    stats = milestones(runs)
    seg = {s["window"]: s for s in best_segments(runs, 1)}

    def ratio(value, target):
        return max(0.0, min(1.0, (value or 0) / target))

    return [
        ("first", "First Run", "One run in the book.", stats["runs"] >= 1, ratio(stats["runs"], 1)),
        ("ten", "Ten Deep", "Ten runs.", stats["runs"] >= 10, ratio(stats["runs"], 10)),
        ("hundred", "Hundred Club", "A hundred runs.", stats["runs"] >= 100, ratio(stats["runs"], 100)),
        ("250km", "250 km", "250 km covered.", stats["distance"] >= 250_000, ratio(stats["distance"], 250_000)),
        ("1000km", "Four Digits", "1,000 km covered.", stats["distance"] >= 1_000_000,
         ratio(stats["distance"], 1_000_000)),
        ("night", "Night Owl", "25 runs after midnight.", stats["night"] >= 25, ratio(stats["night"], 25)),
        ("streak5", "Five Straight", "A five day streak.", streaks(runs)["longest"] >= 5,
         ratio(streaks(runs)["longest"], 5)),
        ("streak20", "Twenty Straight", "A twenty day streak.", streaks(runs)["longest"] >= 20,
         ratio(streaks(runs)["longest"], 20)),
        ("clean50", "Clean Fifty", "50 clean-line runs.", stats["clean"] >= 50, ratio(stats["clean"], 50)),
        ("combo50", "Combo Fifty", "50 combo runs.", stats["combo"] >= 50, ratio(stats["combo"], 50)),
        ("s500", "Half K", "A 500 m stretch over 150k.", (seg.get(500, {}).get("gain") or 0) >= 150_000,
         ratio(seg.get(500, {}).get("gain") or 0, 150_000)),
        ("seg1k", "Kilometre", "A 1 km stretch over 400k.", (seg.get(1000, {}).get("gain") or 0) >= 400_000,
         ratio(seg.get(1000, {}).get("gain") or 0, 400_000)),
        ("seg2k", "Long Haul", "A 2 km stretch over 1M.", (seg.get(2000, {}).get("gain") or 0) >= 1_000_000,
         ratio(seg.get(2000, {}).get("gain") or 0, 1_000_000)),
        ("garage3", "Garage", "Best scores in three cars.", stats["cars"] >= 3, ratio(stats["cars"], 3)),
        ("roads3", "Traveller", "Best scores on three roads.", stats["tracks"] >= 3, ratio(stats["tracks"], 3)),
        ("tight", "Metronome", "Last ten runs within 4%.", (consistency(runs) or 99) < 4,
         1.0 if (consistency(runs) or 99) < 4 else 0.0),
        ("return", "Comeback", "Ten days off, then back in.", (comeback(runs) or {}).get("days", 0) >= 10,
         ratio((comeback(runs) or {}).get("days", 0), 10)),
    ]


# --- sanity -------------------------------------------------------------

def sanity(runs):
    """(run, [reasons]) for runs that look off."""
    by_combo = {}
    for run in runs:
        by_combo.setdefault(combo_key(run), []).append(run.get("rate") or 0)
    medians = {k: model.median(v) for k, v in by_combo.items()}
    out = []
    for run in runs:
        reasons = []
        rate = run.get("rate") or 0
        median = medians.get(combo_key(run), 0)
        if median and rate > median * 1.8:
            reasons.append("pace is almost double your usual")
        if rate and median and rate < median * 0.35:
            reasons.append("pace is a third of your usual")
        curve = run.get("curve") or []
        drops = sum(1 for a, b in zip(curve, curve[1:]) if b.get("s", 0) < a.get("s", 0) - 5)
        if len(curve) > 6 and drops > len(curve) * 0.25:
            reasons.append("score falls back repeatedly")
        if (run.get("dist") or 0) < 200 and (run.get("peak") or 0) > 100_000:
            reasons.append("peak in under 200 m")
        if (run.get("time") or 0) < 8 and (run.get("peak") or 0) > 50_000:
            reasons.append("peak inside eight seconds")
        if reasons:
            out.append((run, reasons))
    out.sort(key=lambda pair: (pair[0].get("peak") or 0), reverse=True)
    return out
