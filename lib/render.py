"""HTML building blocks. Every value is escaped here so pages can stay readable."""

from __future__ import annotations

import json

from .model import esc, fmt, compact, km, clock, date_label, time_label

_ids = {"svg": 0}


def _uid(prefix="i") -> str:
    _ids["svg"] += 1
    return f"{prefix}{_ids['svg']}"


# --------------------------------------------------------------- primitives --

def number(value, cls="", suffix="", sign=False) -> str:
    sign_txt = ""
    if sign:
        n = value or 0
        sign_txt = "+" if n > 0 else ("-" if n < 0 else "")
        value = abs(n)
    small = f"<small>{esc(suffix)}</small>" if suffix else ""
    return f'<span class="num {esc(cls)}">{sign_txt}{fmt(value)}{small}</span>'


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


def kicker(text, ident="") -> str:
    id_attr = f' id="{esc(ident)}"' if ident else ""
    return f'<p class="kicker"{id_attr}>{esc(text)}</p>'


def stat(label, value, note="", *, tone="", spark="") -> str:
    body = f'<p class="stat__note">{note}</p>' if note else ""
    sparkline = f'<div class="stat__spark">{spark}</div>' if spark else ""
    return (
        f'<div class="stat {esc(tone)}"><dt class="stat__label">{esc(label)}</dt>'
        f'<dd class="stat__value">{value}</dd>{sparkline}{body}</div>'
    )


def section(title, body, note="", ident="", action="") -> str:
    """`note` and `action` may carry markup; callers pass plain text or one link."""
    meta = f'<div class="section__meta">{f'<p class="section__note">{note}</p>' if note else ""}{f'<span class="section__action">{action}</span>' if action else ""}</div>'
    id_attr = f' id="{esc(ident)}"' if ident else ""
    return (
        f'<section class="section"{id_attr}>'
        f'<div class="section__head"><h2 class="section__title">{esc(title)}</h2>{meta}</div>'
        f"{body}</section>"
    )


def empty(title, body="", action="") -> str:
    act = f"<p>{action}</p>" if action else ""
    return (
        f'<div class="empty"><p class="empty__title">{esc(title)}</p>'
        f'{f"<p class=\'empty__body\'>{body}</p>" if body else ""}{act}</div>'
    )


def icon(name, size=16) -> str:
    paths = {
        "arrow": '<path d="M4 10h11M10 5l5 5-5 5"/>',
        "copy": '<rect x="5" y="5" width="9" height="9" rx="2"/><path d="M8 5V3.5A1.5 1.5 0 0 1 9.5 2h5A1.5 1.5 0 0 1 16 3.5v5A1.5 1.5 0 0 1 14.5 10H13"/>',
        "back": '<path d="M16 10H5M10 5l-5 5 5 5"/>',
        "up": '<path d="M10 16V4M5 9l5-5 5 5"/>',
        "play": '<path d="M7 5l8 5-8 5z"/>',
        "check": '<path d="M4 10.5l4 4 8-9"/>',
        "spark": '<path d="M10 2v5M10 13v5M2 10h5M13 10h5"/>',
    }
    return (
        f'<svg width="{size}" height="{size}" viewBox="0 0 20 20" fill="none" '
        f'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" '
        f'stroke-linejoin="round" aria-hidden="true">{paths.get(name, "")}</svg>'
    )


# -------------------------------------------------------------------- media --

def curve_svg(run, reference=None, height=72, tone="accent") -> str:
    """Inline curve with an area fill, a hover crosshair and an accessible name."""
    curve = run.get("curve") or []
    top = max([p.get("d", 0) for p in curve] + [1])
    peak = max([p.get("s", 0) for p in curve] + [1])
    peak = max(peak, (reference or {}).get("peak") or 0)
    w, h = 100, 40
    fill = _uid("fill")
    uid = _uid("curve")

    def points(rows):
        return " ".join(
            f"{(p.get('d', 0) / top) * w:.2f},{h - (p.get('s', 0) / peak) * h:.2f}" for p in rows
        )

    label = f"Score curve, peak {fmt(run.get('peak'))} over {km(run.get('dist'))}"
    data = json.dumps([{"d": p.get("d", 0), "s": p.get("s", 0)} for p in curve], separators=(",", ":"))
    ref = json.dumps([{"d": p.get("d", 0), "s": p.get("s", 0)} for p in (reference or {}).get("curve") or []],
                     separators=(",", ":"))

    parts = [
        f'<div class="curvewrap" data-curve="{esc(data)}" data-ref="{esc(ref)}">',
        f'<svg class="curve curve--{esc(tone)}" viewBox="0 0 {w} {h}" preserveAspectRatio="none" '
        f'height="{height}" role="img" aria-label="{esc(label)}">',
        "<defs>",
        f'<linearGradient id="{fill}" x1="0" y1="0" x2="0" y2="1">',
        f'<stop offset="0%" stop-color="var(--accent)" stop-opacity="0.40"/>',
        f'<stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>',
        "</linearGradient>",
        "</defs>",
    ]
    parts.append(
        "".join(
            f'<line class="curve__grid" x1="0" x2="{w}" y1="{h * f:.1f}" y2="{h * f:.1f}"/>'
            for f in (0.25, 0.5, 0.75)
        )
    )
    if reference:
        parts.append(f'<polyline class="curve__ref" points="{points(reference.get("curve") or [])}"/>')
    area = points(curve)
    parts.append(f'<polygon class="curve__area" fill="url(#{fill})" points="0,{h} {area} {w},{h}"/>')
    parts.append(f'<polyline class="curve__line" pathLength="4000" points="{area}" id="{uid}"/>')
    parts.append(f'<line class="curve__rule" x1="0" x2="0" y1="0" y2="{h}" opacity="0"/>')
    parts.append('<circle class="curve__dot" cx="0" cy="0" r="2.2" opacity="0"/>')
    parts.append("</svg>")
    parts.append('<span class="curve__tip" aria-hidden="true"></span>')
    parts.append("</div>")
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


def bars(values, labels=None, height=120, accent="var(--accent)") -> str:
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
            f'<div class="bars__col">{title}<span class="bars__bar" '
            f'style="--h:{pct:.1f}%;background:{accent};--i:{i}"></span></div>'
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
        label = f"{date_label(cell['key'])}: {count} run{'' if count == 1 else 's'}"
        week.append((f'<div class="cal__cell cal__cell--{level}" title="{esc(label)}"></div>', cell))
        if cell["date"].weekday() == 6:
            weeks.append(week)
            week = []
    if week:
        weeks.append(week)
    body = "".join('<div class="cal__week">' + "".join(c for c, _ in w) + "</div>" for w in weeks)
    total = sum(c["count"] for c in cells if c)
    legend = (
        '<p class="cal__legend" aria-hidden="true">less'
        '<i class="cal__cell--0"></i><i class="cal__cell--1"></i>'
        '<i class="cal__cell--2"></i><i class="cal__cell--3"></i><i class="cal__cell--4"></i>more</p>'
    )
    return (
        f'<figure><div class="cal" role="img" aria-label="Runs per day over the last year, {total} runs">'
        f"{body}</div>{legend}</figure>"
    )


def loss_strip(buckets) -> str:
    if not buckets:
        return ""
    cells = []
    for value in buckets:
        if value is None:
            cells.append('<span class="loss__cell" style="background:var(--surface-3)"></span>')
            continue
        mag = min(1.0, abs(value) / 15)
        colour = "var(--good)" if value >= 0 else "var(--bad)"
        cells.append(
            f'<span class="loss__cell" style="background:color-mix(in srgb, {colour} {mag * 100:.0f}%, '
            f'var(--surface-3))" title="{value:+.1f}%"></span>'
        )
    return f'<div class="loss" role="img" aria-label="Gap to best across the run">{"".join(cells)}</div>'


def badge_tile(key, name, desc, earned, progress) -> str:
    state = "badge--on" if earned else "badge--off"
    circ = 2 * 3.14159 * 17
    label = f"{name}: {'earned' if earned else f'{round(progress * 100)}% there'}"
    tick = '<span class="badge__tick" aria-hidden="true">✓</span>' if earned else ""
    return (
        f'<li class="badge {state}" aria-label="{esc(label)}">'
        f'<span class="badge__ringwrap"><svg class="badge__ring" viewBox="0 0 44 44" aria-hidden="true">'
        f'<circle class="badge__track" cx="22" cy="22" r="17"/>'
        f'<circle class="badge__fill" cx="22" cy="22" r="17" stroke-dasharray="{circ:.1f}"'
        f' stroke-dashoffset="{circ * (1 - (1.0 if earned else progress)):.1f}"'
        f' transform="rotate(-90 22 22)"/></svg>{tick}</span>'
        f'<div><p class="badge__name">{esc(name)}</p><p class="badge__desc">{esc(desc)}</p></div></li>'
    )


# ------------------------------------------------------------------- layout --

NAV = [
    ("demo.html", "Dashboard"),
    ("runs.html", "Runs"),
    ("garage.html", "Garage"),
    ("tracks.html", "Roads"),
    ("badges.html", "Badges"),
    ("card.html", "Card"),
    ("about.html", "About"),
]


def layout(profile, title, body, *, page_id="", description="", auto_note="", og_image="") -> str:
    """Full document. Links are relative to the site root, so it works anywhere."""
    hue = profile.get("accent", 158)
    handle = profile.get("handle") or "driver"
    full_title = f"{esc(title)} · Outpace" if title else "Outpace"
    nav = []
    for href, label in NAV:
        current = ' aria-current="page"' if href.split(".")[0] == page_id else ""
        nav.append(f'<a href="{href}"{current}>{esc(label)}</a>')
    desc = esc(description or profile.get("bio") or "An Outpace stats scrapbook.")
    og = f'<meta property="og:image" content="{esc(og_image)}">' if og_image else ""
    return f"""<!doctype html>
<html lang="en" data-page="{esc(page_id)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{full_title} (demo)</title>
<meta name="description" content="{desc}">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#080b0f">
<meta property="og:site_name" content="Outpace">
<meta property="og:title" content="{full_title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
{og}
<link rel="preload" href="assets/style.css" as="style">
<link rel="stylesheet" href="assets/style.css">
<link rel="stylesheet" href="assets/demo.css">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<script src="assets/app.js" defer></script>
</head>
<body style="--hue:{hue}">
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><span></span></div>
<header class="topbar">
  <a class="brand" href="/" aria-label="Outpace, the real site"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav nav--demo" aria-label="Demo pages">{''.join(nav)}</nav>
  <span class="topbar__handle">@{esc(handle)}</span>
</header>
<main id="main" tabindex="-1">
<p class="demobar"><b>Demo data.</b> This driver and these runs are made up. <a href="/rankings">See real drivers</a> <a href="/start">Get the overlay</a></p>
{body}</main>
<footer class="footer">
  <p>Demo pages, built from <a href="about.html">a sample backup file</a>.</p>
  <p class="footer__meta">{esc(auto_note)}</p>
</footer>
<button class="totop" type="button" data-scroll="#main" hidden aria-label="Back to top">{icon('up')}</button>
</body>
</html>
"""


# --------------------------------------------------------------- real pages --

SITE_NAV = (("/rankings", "Rankings"), ("/feed", "Published"), ("/start", "Get it"))


def site_page(title, body, *, noindex=True) -> str:
    """A static page of the real site (the 404), in the same shell as functions/_lib/html.js.
    Links are absolute: it is served at whatever address was missed."""
    nav = "".join(f'<a href="{href}">{esc(label)}</a>' for href, label in SITE_NAV)
    robots = '<meta name="robots" content="noindex">\n' if noindex else ""
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} · Outpace</title>
{robots}<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#080b0f">
<link rel="stylesheet" href="/assets/style.css">
<link rel="stylesheet" href="/assets/demo.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body style="--hue:343">
<a class="skip" href="#main">Skip to content</a>
<header class="topbar">
  <a class="brand" href="/"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">{nav}</nav>
</header>
<main id="main" tabindex="-1">{body}</main>
<footer class="footer">
  <p>Scores and ranks are read from the No Hesi leaderboard. Curves come from the overlay. Not affiliated with No Hesi.</p>
  <p class="footer__meta">outpace.rip</p>
</footer>
</body>
</html>
"""
