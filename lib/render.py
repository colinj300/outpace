"""HTML building blocks. Everything is escaped here so pages can stay readable."""

from __future__ import annotations

import html
import json

from . import model
from .model import esc, fmt, compact, km, clock, date_label, time_label


def _cls(*names) -> str:
    return " ".join(n for n in names if n)


def number(value, cls="", suffix="", sign=False) -> str:
    sign_txt = ""
    if sign:
        n = value or 0
        sign_txt = "+" if n > 0 else ("-" if n < 0 else "")
        value = abs(n)
    return (
        f'<span class="num {esc(cls)}">{sign_txt}{fmt(value)}'
        f'{f"<small>{esc(suffix)}</small>" if suffix else ""}</span>'
    )


def delta_chip(value, suffix="") -> str:
    if value is None:
        return '<span class="chip chip--mute">--</span>'
    tone = "good" if value >= 0 else "bad"
    return number(value, f"chip chip--{tone}", suffix, sign=True)


def pct_chip(value) -> str:
    """Percent of the best. No plus sign: 87% is a shortfall, not a gain."""
    if value is None:
        return '<span class="chip chip--mute">--</span>'
    tone = "good" if value >= 100 else ("bad" if value < 85 else "mute")
    return f'<span class="chip chip--{tone}">{int(round(value))}%</span>'


def tag(name, label=None) -> str:
    return f'<span class="tag">{esc(label or name)}</span>'


def stat(label, value, note="") -> str:
    body = f'<p class="stat__note">{esc(note)}</p>' if note else ""
    return (
        f'<div class="stat"><dt class="stat__label">{esc(label)}</dt>'
        f'<dd class="stat__value">{value}</dd>{body}</div>'
    )


def curve_svg(run, reference=None, height=64, show_axis=False) -> str:
    """Inline curve. Reference is drawn faint underneath when given."""
    curve = run.get("curve") or []
    top = max([p.get("d", 0) for p in curve] + [1])
    peak = max([p.get("s", 0) for p in curve] + [1])
    peak = max(peak, (reference or {}).get("peak") or 0)
    w, h = 100, 40

    def points(rows):
        out = []
        for p in rows:
            x = (p.get("d", 0) / top) * w
            y = h - (p.get("s", 0) / peak) * h
            out.append(f"{x:.2f},{y:.2f}")
        return " ".join(out)

    parts = [f'<svg class="curve" viewBox="0 0 {w} {h}" preserveAspectRatio="none" height="{height}" role="img"']
    label = f"Score curve, peak {fmt(run.get('peak'))} over {km(run.get('dist'))}"
    parts.append(f'aria-label="{esc(label)}">')
    if reference:
        parts.append(f'<polyline class="curve__ref" points="{points(reference.get("curve") or [])}"/>')
    parts.append(f'<polyline class="curve__line" points="{points(curve)}"/>')
    parts.append("</svg>")
    return "".join(parts)


def spark(values, height=40) -> str:
    values = [v for v in values if v is not None]
    if not values:
        return ""
    lo, hi = min(values), max(values)
    span = (hi - lo) or 1
    w = 100
    out = []
    for i, v in enumerate(values):
        x = i / max(1, len(values) - 1) * w
        y = height - ((v - lo) / span) * (height * 0.8) - height * 0.1
        out.append(f"{x:.2f},{y:.2f}")
    return (
        f'<svg class="spark" viewBox="0 0 100 {height}" preserveAspectRatio="none" height="{height}"'
        f' aria-hidden="true"><polyline points="{" ".join(out)}"/></svg>'
    )


def bars(values, labels=None, height=90, accent="var(--accent)") -> str:
    """Columns scaled to the range, not to zero: these are averages, and a
    zero baseline flattens every week into the same block."""
    if not values:
        return ""
    hi = max(values)
    lo = min(values) - max(1.0, (hi - min(values)) * 0.45)
    span = (hi - lo) or 1
    cols = []
    for i, v in enumerate(values):
        pct = max(3.0, min(100.0, ((v - lo) / span) * 100))
        title = f'<title>{esc(labels[i])}</title>' if labels and i < len(labels) else ""
        cols.append(
            f'<div class="bars__col" style="--h:{pct:.1f}%">{title}<span class="bars__bar" '
            f'style="background:{accent}"></span></div>'
        )
    return f'<div class="bars" style="height:{height}px">{"".join(cols)}</div>'


def calendar_grid(cells) -> str:
    weeks = []
    week = []
    for cell in cells:
        if not week and cell["date"].weekday() != 0:
            week.append(('<div class="cal__pad"></div>', None))
        count = cell["count"]
        level = 0 if not count else 1 if count == 1 else 2 if count == 2 else 3 if count <= 4 else 4
        label = f"{model.date_label(cell['key'])}: {count} run{'' if count == 1 else 's'}"
        week.append((f'<div class="cal__cell cal__cell--{level}" title="{esc(label)}"></div>', cell))
        if cell["date"].weekday() == 6:
            weeks.append(week)
            week = []
    if week:
        weeks.append(week)
    body = "".join(
        '<div class="cal__week">' + "".join(c for c, _ in w) + "</div>" for w in weeks
    )
    last = cells[-1]["date"] if cells else None
    label = f"Runs per day, year ending {model.date_label(last.strftime('%Y-%m-%d')) if last else ''}"
    return f'<div class="cal" role="img" aria-label="{esc(label)}">{body}</div>'


def loss_strip(buckets) -> str:
    if not buckets:
        return ""
    cells = []
    for value in buckets:
        if value is None:
            cells.append('<span class="loss__cell" style="background:var(--surface-2)"></span>')
            continue
        mag = min(1.0, abs(value) / 15)
        colour = "var(--good)" if value >= 0 else "var(--bad)"
        cells.append(
            f'<span class="loss__cell" style="background:color-mix(in srgb, {colour} {mag * 100:.0f}%, '
            f'var(--surface-2))" title="{value:+.1f}%"></span>'
        )
    return f'<div class="loss" role="img" aria-label="Gap to best across the run">{"".join(cells)}</div>'


def badge_tile(key, name, desc, earned, progress) -> str:
    state = "badge--on" if earned else "badge--off"
    label = f"{name}: {'earned' if earned else f'{round(progress * 100)}% there'}"
    return (
        f'<li class="{state}" aria-label="{esc(label)}">'
        f'<span class="badge__dot" aria-hidden="true"></span>'
        f'<div><b>{esc(name)}</b><p>{esc(desc)}</p>'
        f'<span class="badge__meter" aria-hidden="true"><span style="width:{progress * 100:.0f}%"></span></span>'
        f"</div></li>"
    )


def section(title, body, note="", ident="") -> str:
    """`note` may carry markup; callers pass plain text or a single link."""
    head = f'<p class="section__note">{note}</p>' if note else ""
    id_attr = f' id="{esc(ident)}"' if ident else ""
    return (
        f'<section class="section"{id_attr}><h2 class="section__title">{esc(title)}</h2>'
        f"{head}{body}</section>"
    )


def empty(title, body="", action="") -> str:
    return (
        f'<div class="empty"><p class="empty__title">{esc(title)}</p>'
        f'{f"<p>{body}</p>" if body else ""}{action}</div>'
    )


NAV = [
    ("index.html", "Dashboard"),
    ("runs.html", "Runs"),
    ("garage.html", "Garage"),
    ("tracks.html", "Roads"),
    ("badges.html", "Badges"),
    ("card.html", "Card"),
    ("about.html", "About"),
]


def layout(profile, title, body, *, page_id="", description="", depth=0, auto_note="") -> str:
    """Full document. `depth` is how many directories up the assets sit."""
    stem = "../" * depth
    hue = profile.get("accent", 158)
    handle = profile.get("handle") or "driver"
    full_title = f"{esc(title)} · Outpace" if title else "Outpace"
    nav = []
    for href, label in NAV:
        current = ' aria-current="page"' if href.split(".")[0] == page_id else ""
        nav.append(f'<a href="{stem}{href}"{current}>{esc(label)}</a>')
    desc = esc(description or profile.get("bio") or "An Outpace stats scrapbook.")
    return f"""<!doctype html>
<html lang="en" data-page="{esc(page_id)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{full_title}</title>
<meta name="description" content="{desc}">
<meta name="color-scheme" content="dark">
<meta property="og:title" content="{full_title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="{stem}assets/style.css">
<link rel="icon" href="{stem}assets/favicon.svg" type="image/svg+xml">
</head>
<body style="--hue:{hue}">
<a class="skip" href="#main">Skip to content</a>
<header class="topbar">
  <a class="brand" href="{stem}index.html"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">{''.join(nav)}</nav>
  <span class="topbar__handle">@{esc(handle)}</span>
</header>
<main id="main">{body}</main>
<footer class="footer">
  <p>Built from <a href="{stem}about.html">a local backup file</a>. No trackers, no analytics.</p>
  <p class="footer__meta">{esc(auto_note)}</p>
</footer>
</body>
</html>
"""
