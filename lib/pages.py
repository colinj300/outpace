"""Page bodies. Each returns the inner HTML for one page."""

from __future__ import annotations

from . import model, render, stats
from .model import esc, fmt, compact, km, clock, date_label, time_label


# --- shared pieces ------------------------------------------------------

def hue_for(value: str) -> int:
    """Stable hue per car or track, so cards are not all the same colour."""
    total = sum(ord(c) * (i + 7) for i, c in enumerate(str(value)))
    return total % 360


def href(run) -> str:
    return f"run-{esc(run.get('slug') or run.get('id'))}.html"


def avatar(profile, size=72) -> str:
    name = (profile.get("name") or profile.get("handle") or "?").strip()
    initials = "".join(w[0] for w in name.split()[:2]).upper() or "?"
    return (
        f'<span class="avatar" style="--size:{size}px" aria-hidden="true">'
        f'<span>{esc(initials)}</span></span>'
    )


def pagehead(kicker, title, note="", aside="") -> str:
    side = f'<p class="pagehead__aside">{aside}</p>' if aside else ""
    return f"""
<header class="pagehead" data-reveal>
  {render.kicker(kicker)}
  <h1>{esc(title)}</h1>
  {f'<p class="pagehead__note">{note}</p>' if note else ""}
  {side}
</header>
"""


def hero(data) -> str:
    profile, runs = data.profile, [r for r in data.runs if not r.get("invalid")]
    s = stats.milestones(runs)
    handle = profile.get("handle") or "driver"
    chips = "".join(f'<li class="titlechip">{esc(t["name"])}</li>' for t in stats.titles(runs)[:3])
    since = profile.get("since")
    since_txt = f'<p class="hero__since">Tracking since {esc(date_label(since))}</p>' if since else ""
    links = "".join(
        f'<a class="btn btn--ghost btn--sm" href="{esc(url)}" rel="me noopener">{esc(name)}</a>'
        for name, url in (profile.get("links") or {}).items()
    )
    distance = f'{render.number(round(s["distance"] / 1000))}'
    return f"""
<header class="hero" data-reveal>
  <div class="hero__id">
    {avatar(profile, 96)}
    <div class="hero__names">
      <p class="kicker">{esc(profile.get('callsign') or 'Driver')}</p>
      <h1 class="hero__name">{esc(profile.get('name') or handle)}</h1>
      <p class="hero__call">@{esc(handle)}</p>
      {since_txt}
    </div>
    <div class="hero__figure" aria-label="Total distance">
      <span class="hero__figure-value">{distance}<small>km</small></span>
      <span class="hero__figure-label">driven in total</span>
    </div>
  </div>
  <p class="hero__bio">{esc(profile.get('bio') or '')}</p>
  <ul class="titlechips" aria-label="Titles">{chips}</ul>
  <div class="hero__links">
    <a class="btn" href="card.html">Open driver card {render.icon('arrow')}</a>
    <a class="btn btn--ghost" href="runs.html">All runs</a>
    {links}
  </div>
</header>
"""


def chase(data) -> str:
    pin = data.profile.get("pinned") or {}
    if not pin.get("car"):
        return ""
    best = stats.best_curve_for(data.runs, pin.get("car"), pin.get("track"), pin.get("session", "clean"))
    current = (best or {}).get("peak") or 0
    target = pin.get("target") or 1
    pct = max(0.0, min(1.0, current / target))
    gap = max(0, target - current)
    where = data.combo_label(pin.get("car"), pin.get("track"))
    ticks = "".join(
        f'<i style="left:{(i / 10) * 100:.0f}%"></i>' for i in range(1, 10)
    )
    return f"""
<section class="chase" data-reveal aria-labelledby="chase-h">
  <div class="chase__head">
    <p class="kicker">Chasing</p>
    <span class="chase__where">{esc(where)}</span>
  </div>
  <h2 id="chase-h" class="chase__title">{esc(pin.get('text') or '')}</h2>
  <div class="chase__meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="{pct * 100:.0f}">
    <span style="width:{pct * 100:.2f}%"></span>{ticks}
  </div>
  <p class="chase__meta"><b>{esc(compact(current))}</b> of {esc(compact(target))} · {esc(fmt(gap))} to go</p>
</section>
"""


def run_row(run, data, *, show_car=True, show_track=True) -> str:
    flags = []
    if run.get("invalid"):
        flags.append('<span class="flag flag--bad">invalid</span>')
    if run.get("suspect"):
        flags.append(f'<span class="flag flag--warn" title="{esc("; ".join(run["suspect"]))}">check</span>')
    if run.get("pb"):
        flags.append('<span class="flag flag--good">best</span>')
    tags = "".join(render.tag(t, data.tagmap.get(t)) for t in (run.get("tags") or [])[:3])
    where = []
    if show_car:
        where.append(f'<span class="where__car runrow__car">{esc(data.car(run.get("car")))}</span>')
    if show_track:
        where.append(f'<span class="where__track runrow__track">{esc(data.track(run.get("track")))}</span>')
    session = "combo" if run.get("session") == "combo" else "clean"
    tight = "" if (show_car or show_track) else " runrow--tight"
    searchable = " ".join(
        [data.car(run.get("car")), data.track(run.get("track")), session, run.get("note") or ""]
        + [data.tagmap.get(t) or t for t in (run.get("tags") or [])]
    ).lower()
    pct = render.pct_chip(run.get("pct")) if run.get("prior") else '<span class="chip chip--mute">first</span>'
    return f"""
<li class="runrow{tight}" data-car="{esc(run.get('car'))}" data-track="{esc(run.get('track'))}"
    data-session="{esc(session)}" data-tags="{esc(' '.join(run.get('tags') or []))}"
    data-text="{esc(searchable)}" data-peak="{esc(run.get('peak'))}" data-pct="{esc(run.get('pct'))}" data-dist="{esc(run.get('dist'))}" data-ts="{esc(run.get('ts'))}">
  <a class="runrow__main" href="{href(run)}">
    <span class="runrow__date">{esc(date_label(run.get('ts')))}<span class="runrow__time">{esc(time_label(run.get('ts')))}</span></span>
    <span class="runrow__where">{'<span class="dot" aria-hidden="true"></span>'.join(where)}</span>
    <span class="runrow__tags">{tags}</span>
  </a>
  <span class="runrow__nums">
    {render.number(run.get('peak'), 'runrow__peak')}
    {pct}
    <span class="chip chip--mute runrow__session">{esc(session)}</span>
    {' '.join(flags)}
  </span>
</li>
"""


def run_list(runs, data, *, limit=None, show_car=True, show_track=True) -> str:
    if not runs:
        return render.empty("Nothing here yet.", "Run some laps and import a backup.",
                            '<a class="btn btn--ghost btn--sm" href="about.html">How runs get here</a>')
    rows = "".join(run_row(r, data, show_car=show_car, show_track=show_track) for r in (runs[:limit] if limit else runs))
    return f'<ul class="runlist">{rows}</ul>'


def week_chart(runs) -> str:
    rows = stats.weekly(runs)[-26:]
    if not rows:
        return render.empty("No weeks yet.")
    values = [r["avg"] if r["avg"] is not None else 0 for r in rows]
    labels = [f"{r['key']}: {r['count']} run{'' if r['count'] == 1 else 's'}, average {r['avg']:.0f}%"
              if r["avg"] else r["key"] for r in rows]
    return render.bars(values, labels, 120)


def heat(runs) -> str:
    buckets = stats.loss_heat(runs)
    if not any(b is not None for b in buckets):
        return render.empty("Not enough curves to build a heat map yet.")
    legend = (
        '<p class="hint"><span class="key key--good"></span>ahead of best '
        '<span class="key key--bad"></span>behind best, averaged across the middle of every run</p>'
    )
    return render.loss_strip(buckets) + legend


def combo_line(data, car, track, session) -> str:
    return f'<a href="runs.html?car={esc(car)}&amp;track={esc(track)}&amp;session={esc(session)}">all runs</a>'


# --- pages --------------------------------------------------------------

def dashboard(data) -> str:
    live = [r for r in data.runs if not r.get("invalid")]
    s = stats.milestones(live)
    streak = stats.streaks(live)
    today = stats.today_in_history(live)
    flags = stats.sanity(live)[:4]
    bests = stats.personal_bests(live)
    top = bests[0] if bests else None
    recent = live[-6:][::-1]

    highlight = ""
    if top:
        highlight = f"""
<section class="spotlight card" style="--card-hue:{hue_for(top.get('car') or '')}" data-reveal>
  <div class="spotlight__body">
    <p class="kicker">Best in the book</p>
    <p class="spotlight__peak">{render.number(top.get('peak'))}<small>points</small></p>
    <p class="spotlight__where">{esc(data.car(top.get('car')))} <span class="dot" aria-hidden="true"></span>
      {esc(data.track(top.get('track')))}</p>
    <p class="spotlight__meta">{esc(date_label(top.get('ts')))} · {esc(km(top.get('dist')))} ·
      {esc(clock(top.get('time')))}</p>
    <p class="spotlight__action"><a class="btn btn--ghost btn--sm" href="{href(top)}">Open the run {render.icon('arrow')}</a></p>
  </div>
  <div class="spotlight__curve">{render.curve_svg(top, None, 190)}</div>
</section>
"""

    statgrid = "".join([
        render.stat("Runs", f'<span class="num" data-count="{s["runs"]}" data-prefix="">0</span>'),
        render.stat("Distance", f'<span class="num" data-count="{round(s["distance"] / 1000)}">0</span><small>km</small>'),
        render.stat("Time driven", f'{esc(clock(s["time"]))}', "hours:minutes of driving"),
        render.stat("Streak", f'<span class="num" data-count="{streak["current"]}">0</span><small>days</small>',
                    f"Longest {streak['longest']} days", tone="stat--accent" if streak["current"] else ""),
        render.stat("Cars", f'<span class="num" data-count="{s["cars"]}">0</span>'),
        render.stat("Roads", f'<span class="num" data-count="{s["tracks"]}">0</span>'),
        render.stat("After midnight", f'<span class="num" data-count="{s["night"]}">0</span>'),
        render.stat("Clean lines", f'<span class="num" data-count="{s["clean"]}">0</span>'),
    ])

    today_block = ""
    if today:
        rows = "".join(
            f'<li><a href="{href(t["run"])}">{esc(km(t["run"].get("dist")))} · '
            f'{esc(fmt(t["run"].get("peak")))} · {t["years"]} year{"s" if t["years"] != 1 else ""} ago</a></li>'
            for t in today[:3]
        )
        today_block = render.section("This day, before", f'<ul class="plainlist">{rows}</ul>')

    flag_block = ""
    if flags:
        rows = "".join(
            f'<li><a href="{href(r)}">{esc(fmt(r.get("peak")))} · '
            f'{esc(data.combo_label(r.get("car"), r.get("track")))}</a>'
            f'<span class="muted"> — {esc("; ".join(why))}</span></li>'
            for r, why in flags
        )
        flag_block = render.section("Worth a second look", f'<ul class="plainlist">{rows}</ul>',
                                    "Curves that do not look like the rest.")

    body = f"""
{hero(data)}
{chase(data)}
{highlight}
<dl class="statgrid">{statgrid}</dl>
<div class="grid grid--2">
  {render.section("Form", week_chart(live), "Average score against your best, by week.",
                  ident="form", action='<a href="badges.html">Badges</a>')}
  {render.section("Where you lose it", heat(live), "Middle of the run, averaged over recent runs.")}
</div>
{render.section("Recent runs", run_list(recent, data, limit=6), "Newest first.",
                action='<a href="runs.html">All runs</a>')}
{render.section("Days driven", render.calendar_grid(stats.calendar(live)),
                "Every day you have run, last year.", action='<a href="badges.html">Streaks</a>')}
{today_block}
{flag_block}
"""
    return body


def runs_page(data) -> str:
    cars = sorted({r.get("car") for r in data.runs})
    tracks = sorted({r.get("track") for r in data.runs})
    tags = sorted({t for r in data.runs for t in (r.get("tags") or [])})

    def options(values, label, formatter):
        out = [f'<option value="">All {esc(label)}</option>']
        for value in values:
            out.append(f'<option value="{esc(value)}">{esc(formatter(value))}</option>')
        return "".join(out)

    body = f"""
{pagehead("Archive", "Every run", f"{len(data.runs)} runs, newest first. Filtering happens in the page; nothing is sent anywhere.")}
<form class="filters" id="filters" role="search" aria-label="Filter runs">
  <label class="field">
    <span>Search</span>
    <input type="search" name="q" id="f-q" placeholder="note, tag, car…" autocomplete="off">
  </label>
  <label class="field">
    <span>Car</span>
    <select name="car" id="f-car">{options(cars, "cars", data.car)}</select>
  </label>
  <label class="field">
    <span>Road</span>
    <select name="track" id="f-track">{options(tracks, "roads", data.track)}</select>
  </label>
  <label class="field">
    <span>Session</span>
    <select name="session" id="f-session">
      <option value="">Both</option><option value="clean">Clean</option><option value="combo">Combo</option>
    </select>
  </label>
  <label class="field">
    <span>Tag</span>
    <select name="tag" id="f-tag">{options(tags, "tags", lambda t: data.tagmap.get(t) or t)}</select>
  </label>
  <label class="field">
    <span>Order</span>
    <select name="sort" id="f-sort">
      <option value="new">Newest</option><option value="peak">Highest</option>
      <option value="pct">Closest to best</option>
    </select>
  </label>
  <div class="filters__foot">
    <p class="filters__count" id="f-count" aria-live="polite">{len(data.runs)} runs</p>
    <div class="chips" id="f-chips" hidden></div>
  </div>
</form>
<p class="filters__stats" id="f-stats" hidden aria-live="polite"></p>
<div id="list">{run_list(data.runs, data)}</div>
<div id="none" hidden>{render.empty("Nothing matches those filters.",
    "Loosen a filter or clear them all.", '<button class="btn btn--sm" type="button">Clear filters</button>')}</div>
"""
    return body


def run_page(data, run, index) -> str:
    runs = data.runs
    prev_run = runs[index - 1] if index > 0 else None
    next_run = runs[index + 1] if index + 1 < len(runs) else None
    session = "combo" if run.get("session") == "combo" else "clean"
    reference = stats.best_curve_for(runs, run.get("car"), run.get("track"), run.get("session", "clean"),
                                     before_ts=run.get("ts"))
    gaps = stats.loss_map(run, runs)
    tags = "".join(render.tag(t, data.tagmap.get(t)) for t in (run.get("tags") or []))
    flags = []
    if run.get("invalid"):
        flags.append('<span class="flag flag--bad">invalid</span>')
    if run.get("suspect"):
        flags.append(f'<span class="flag flag--warn" title="{esc("; ".join(run["suspect"]))}">check</span>')
    if run.get("pb"):
        flags.append('<span class="flag flag--good">best</span>')

    if reference:
        reference_block = f"""
<div class="curveblock" data-reveal>
  <div class="curveblock__head"><h2>Against the best at the time</h2>
    <a href="{href(reference)}">that run {render.icon('arrow', 13)}</a></div>
  {render.curve_svg(run, reference, 210)}
  <p class="hint curveblock__legend"><span class="key key--good"></span>this run
    <span class="key key--bad"></span>the best at the time — shaded area is the gap</p>
</div>
"""
    else:
        reference_block = f'<div class="curveblock" data-reveal>{render.curve_svg(run, None, 210)}</div>'

    note_block = f'<blockquote class="note" data-reveal>{esc(run.get("note"))}</blockquote>' if run.get("note") else ""
    shot_block = (
        f'<figure class="shot" data-reveal><img src="{esc(run.get("shot"))}" alt="Screenshot from this run" loading="lazy">'
        f"</figure>" if run.get("shot") else ""
    )
    clip_block = (
        f'<p class="clip"><a class="btn btn--ghost" href="{esc(run.get("clip"))}" rel="noopener">'
        f"{render.icon('play')}Watch the clip</a></p>" if run.get("clip") else ""
    )

    table_rows = "".join(
        f"<tr><td>{esc(label)}</td><td>{value}</td></tr>"
        for label, value in (
            ("Peak", esc(fmt(run.get("peak")))),
            ("Distance", esc(km(run.get("dist")))),
            ("Time", esc(clock(run.get("time")))),
            ("Points per second", esc(fmt(run.get("rate")))),
            ("Session", esc(session)),
            ("Best at the time", esc(fmt(run.get("prior")))),
            ("Difference", esc(fmt(run.get("delta")))),
            ("Percent of best", f'{esc(run.get("pct"))}%'),
            ("Curve points", esc(len(run.get("curve") or []))),
            ("Recorded", esc(run.get("ts"))),
        )
    )

    pager = []
    if prev_run:
        pager.append(f'<a rel="prev" href="{href(prev_run)}">← {esc(date_label(prev_run.get("ts")))}</a>')
    if next_run:
        pager.append(f'<a rel="next" href="{href(next_run)}">{esc(date_label(next_run.get("ts")))} →</a>')

    body = f"""
<article class="runpage" style="--card-hue:{hue_for(run.get('car') or '')}"{ ' data-pb' if run.get('pb') else '' }>
  <header class="pagehead pagehead--tinted" data-reveal>
    <p class="crumbs"><a href="runs.html">Runs</a><span class="dot" aria-hidden="true"></span>
      <time datetime="{esc(run.get('ts'))}">{esc(date_label(run.get('ts')))} {esc(time_label(run.get('ts')))}</time></p>
    <h1 class="runpage__peak">{render.number(run.get('peak'))}<small>points</small></h1>
    <p class="runpage__where">{esc(data.car(run.get('car')))} <span class="dot" aria-hidden="true"></span>
      {esc(data.track(run.get('track')))} <span class="dot" aria-hidden="true"></span> {esc(session)}</p>
    <p class="runpage__chips">
      {render.pct_chip(run.get('pct')) if run.get("prior") else '<span class="chip chip--mute">first here</span>'}
      {render.delta_chip(run.get('delta')) if run.get("prior") else ''}
      {' '.join(flags)}
      {tags}
      <button class="btn btn--quiet btn--sm" type="button" data-copy="https://{esc(model.host())}/{href(run)}" data-copy-done="Link copied">Copy link</button>
    </p>
  </header>
  {reference_block}
  {note_block}
  {shot_block}
  {clip_block}
  <dl class="statgrid statgrid--tight">
    {render.stat("Distance", esc(km(run.get('dist'))))}
    {render.stat("Time", esc(clock(run.get('time'))))}
    {render.stat("Points per second", esc(fmt(run.get('rate'))))}
    {render.stat("Against previous best", render.delta_chip(run.get('delta')) if run.get("prior") else '—')}
  </dl>
  {render.section("Where the run was won and lost",
    (render.loss_strip(gaps) + '<p class="hint"><span class="key key--good"></span>ahead of the best <span class="key key--bad"></span>behind it</p>')
    if gaps else render.empty("No earlier curve to compare with.", "The first run on a combo has nothing behind it."),
    "Gap to the best at the time, start to end.")}
  <details class="disclose">
    <summary>The numbers</summary>
    <table><tbody>{table_rows}</tbody></table>
  </details>
  <nav class="pager" aria-label="Run navigation">{''.join(pager)}</nav>
</article>
"""
    return body


def _count(rows) -> str:
    return f"{len(rows)}"


def garage(data) -> str:
    live = data.runs
    cards = []
    for car in sorted({r.get("car") for r in live}):
        rows = [r for r in live if r.get("car") == car]
        top = max(rows, key=lambda r: (r.get("peak") or 0))
        recent = sorted(rows, key=lambda r: r.get("ts") or "")[-3:][::-1]
        cards.append(f"""
<article class="combo" style="--card-hue:{hue_for(car)}" data-reveal>
  <header class="combo__head">
    <p class="kicker">{esc(data.car_class(car)) or 'Unclassified'}</p>
    <h2>{esc(data.car(car))}</h2>
    <p class="combo__meta">{esc(len(rows))} runs · {esc(len({r.get('track') for r in rows}))} roads</p>
  </header>
  <p class="combo__best">{render.number(top.get('peak'))}<small>best</small></p>
  {render.spark([r.get('peak') for r in sorted(rows, key=lambda r: r.get('ts') or '')][-14:], 44)}
  <p class="combo__sub">Last {esc(date_label(top.get('ts')))}</p>
  {run_list(recent, data, show_car=False, show_track=False)}
  <p class="combo__more"><a href="runs.html?car={esc(car)}">every run in this car</a></p>
</article>
""")
    shelf = "".join(
        f'<li class="shelf__item"><b>{esc(data.car(g.get("car")))}</b><span>{esc(g.get("note") or "")}</span></li>'
        for g in (data.profile.get("garage") or [])
    )
    pinned = render.section("On the card", f'<ul class="shelf">{shelf}</ul>') if shelf else ""
    body = f"""
{pagehead("Fleet", "Garage", "Everything you have driven, best first.")}
{pinned}
<div class="grid grid--cards">{''.join(cards) or render.empty("No cars yet.")}</div>
"""
    return body


def tracks(data) -> str:
    cards = []
    for track in sorted({r.get("track") for r in data.runs}):
        rows = [r for r in data.runs if r.get("track") == track]
        top = max(rows, key=lambda r: (r.get("peak") or 0))
        heat_buckets = stats.loss_heat(rows)
        cards.append(f"""
<article class="combo" style="--card-hue:{hue_for(track)}" data-reveal>
  <header class="combo__head">
    <p class="kicker">{esc(data.track_kind(track)) or 'Road'}</p>
    <h2>{esc(data.track(track))}</h2>
    <p class="combo__meta">{esc(len(rows))} runs</p>
  </header>
  <p class="combo__best">{render.number(top.get('peak'))}<small>best here</small></p>
  <p class="combo__sub">In {esc(data.car(top.get('car')))} · last {esc(date_label(top.get('ts')))}</p>
  {render.loss_strip(heat_buckets) if any(b is not None for b in heat_buckets) else ''}
  <p class="combo__more"><a href="runs.html?track={esc(track)}">every run here</a></p>
</article>
""")
    body = f"""
{pagehead("Terrain", "Roads", "Where the runs happen. The strip under each one is your average gap to your best.")}
<div class="grid grid--cards">{''.join(cards) or render.empty("No roads yet.")}</div>
"""
    return body


def badges(data) -> str:
    runs = [r for r in data.runs if not r.get("invalid")]
    shelf = stats.badge_shelf(runs)
    earned = [b for b in shelf if b[3]]
    rest = sorted([b for b in shelf if not b[3]], key=lambda b: -b[4])
    seg = {s["window"]: s for s in stats.best_segments(runs, 1)}
    seg_rows = "".join(
        f'<li><a href="{href(v["run"])}">{render.number(v.get("gain"))}<small>over {w} m</small></a>'
        f'<span class="muted"> · {esc(km(v.get("from")))} into it</span></li>'
        for w, v in seg.items()
    )
    streak = stats.streaks(runs)
    pct = len(earned) / max(1, len(shelf))
    body = f"""
{pagehead("Honours", "Badges", f"{len(earned)} of {len(shelf)} earned. Nothing here is bought.")}
<div class="completion" data-reveal>
  <span class="completion__ring">
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle class="badge__track" cx="22" cy="22" r="17"/>
      <circle class="badge__fill" cx="22" cy="22" r="17" stroke-dasharray="106.8"
        stroke-dashoffset="{106.8 * (1 - pct):.1f}" transform="rotate(-90 22 22)"/>
    </svg>
  </span>
  <p><b>{pct * 100:.0f}% complete</b><span class="muted"> · {len(shelf) - len(earned)} to go</span></p>
</div>
{render.section("Earned", f'<ul class="badges">{"".join(render.badge_tile(*b) for b in earned)}</ul>' if earned else render.empty("Nothing earned yet.", "Everything starts somewhere."))}
{render.section("Next up", f'<ul class="badges">{"".join(render.badge_tile(*b) for b in rest[:12])}</ul>' if rest else render.empty("Everything is done.", "Genuinely, all of it."))}
{render.section("Best stretches", f'<ul class="plainlist">{seg_rows}</ul>' if seg_rows else render.empty("No curves long enough yet."), "Fastest window in any run, independent of how the whole run went.")}
{render.section("Streaks", f'<p class="prose-lede">Current <b>{esc(streak["current"])}</b> days. Longest ever <b>{esc(streak["longest"])}</b>.</p>')}
"""
    return body


def card_page(data) -> str:
    profile = data.profile
    runs = [r for r in data.runs if not r.get("invalid")]
    handle = profile.get("handle") or "driver"
    og = f"cards/{esc(handle)}-og.png"
    retired = stats.retired_records(runs)[:5]
    seg = stats.best_segments(runs)
    shelf = "".join(
        f'<li class="shelf__item"><b>{esc(data.car(g.get("car")))}</b><span>{esc(g.get("note") or "")}</span></li>'
        for g in (profile.get("garage") or [])
    )
    seg_rows = "".join(
        f'<li><a href="{href(s["run"])}">{render.number(s.get("gain"))}<small>over {s["window"]} m</small></a>'
        f'<span class="muted"> · {esc(data.car(s["run"].get("car")))}</span></li>'
        for s in seg
    )
    retired_rows = "".join(
        f'<li><a href="{href(r)}">{esc(fmt(r.get("peak")))} · {esc(data.combo_label(r.get("car"), r.get("track")))}</a>'
        f'<span class="muted"> · {esc(date_label(r.get("ts")))}</span></li>'
        for r in retired
    )
    embed = f'<a href="https://{esc(model.host())}{og}"><img src="{og}" alt="Driver card for @{esc(handle)}" width="600"></a>'
    distance = sum(r.get("dist") or 0 for r in runs)

    body = f"""
{pagehead("Identity", "Driver card", "The version of this that goes somewhere else.")}
<div class="split">
<div class="split__main">
<article class="drivercard" data-reveal>
  <div class="drivercard__top">
    {avatar(profile, 72)}
    <div>
      <p class="kicker">{esc(profile.get('callsign') or 'Driver')}</p>
      <p class="drivercard__name">{esc(profile.get('name') or handle)}</p>
      <p class="drivercard__call">@{esc(handle)}</p>
    </div>
  </div>
  <p class="drivercard__bio">{esc(profile.get('bio') or '')}</p>
  <ul class="titlechips">{''.join(f'<li class="titlechip">{esc(t["name"])}</li>' for t in stats.titles(runs)[:4])}</ul>
  <figure class="drivercard__og"><img src="{og}" alt="Share card for @{esc(handle)}" width="600" loading="lazy"></figure>
  <p class="drivercard__meta">{esc(len(runs))} runs · {esc(km(distance))} · since {esc(date_label(profile.get('since')) if profile.get('since') else 'the start')}</p>
</article>
{render.section("Garage shelf", f'<ul class="shelf">{shelf}</ul>' if shelf else render.empty("No cars pinned."))}
</div>
<aside class="split__side">
  {render.section("Hall of fame", f'<ul class="plainlist">{retired_rows}</ul>' if retired_rows else render.empty("No beaten bests yet.", "They arrive once you improve."), "Every best that got beaten. Kept on purpose.")}
  {render.section("Best stretches", f'<ul class="plainlist">{seg_rows}</ul>' if seg_rows else render.empty("No curves long enough yet."), "Fastest window in any run.")}
  {render.section("Embed it", f'''
  <p class="hint">The image above is a share card. This places it with a link back, in Markdown or HTML.</p>
  <pre class="embed"><code id="embed-code">{esc(embed)}</code></pre>
  <p><button class="btn btn--ghost btn--sm" type="button" data-copy="{esc(embed)}" data-copy-done="Copied">Copy embed</button></p>
  <p class="hint">Or the image on its own: <a href="{og}">{esc(og)}</a></p>''')}
</aside>
</div>
"""
    return body


def about(data) -> str:
    profile = data.profile
    body = f"""
{pagehead("Colophon", "About", "What this is, and what it is not.")}
<section class="prose" data-reveal>
  <p class="prose-lede">This is a scrapbook for runs from <b>Outpace</b>, the in-game overlay that races your
  live No Hesi score against your own best. The overlay stays in the game. Everything
  here is built from a plain text file the app writes on demand, so the site has no
  connection to the game, the tracker, or a server.</p>
  <h2>How runs get here</h2>
  <p>Settings, Data, <i>Export backup</i> writes a file. The importer turns its run
  history into <code>data/runs.json</code>, a commit goes up, and the build regenerates
  every page. Nothing is uploaded at runtime because nothing runs.</p>
  <h2>Trust</h2>
  <p>The score lives in the game's memory, so any number here is only as good as what the
  tracker read. Runs are marked <b>check</b> when the curve looks unlike the rest — too
  fast, too short, or with the score falling over itself — and <b>invalid</b> when the
  read was thrown out. Both can be set by hand.</p>
  <h2>Privacy</h2>
  <p>No analytics, no cookies, no fonts from someone else's server. {"This profile is marked public." if profile.get("public") else "This profile is unlisted: the pages work, they are just not linked from anywhere."}
  The repo is what actually decides exposure — see the README before making it public.</p>
  <h2>Credit</h2>
  <p>Data comes from Assetto Corsa, Content Manager and Custom Shaders Patch. No Hesi
  runs the servers. Nothing here is official and it speaks for nobody but the driver.</p>
  <h2>Kit</h2>
  <p>Layout, type and colour decisions are documented in <a href="styleguide.html">the styleguide</a>.</p>
</section>
"""
    return body


def not_found(data) -> str:
    runs = [r for r in data.runs if not r.get("invalid")]
    picks = sorted(runs, key=lambda r: (r.get("peak") or 0), reverse=True)[:3]
    rows = "".join(
        f'<li><a href="{href(r)}">{esc(fmt(r.get("peak")))} · {esc(data.combo_label(r.get("car"), r.get("track")))}</a>'
        f'<span class="muted"> · {esc(date_label(r.get("ts")))}</span></li>'
        for r in picks
    )
    body = f"""
<div class="notfound">
  <p class="notfound__code">404</p>
  <h1 class="notfound__title">Nothing at this address</h1>
  <p class="prose-lede">The page may have been renamed, or the link came from a
  different build. Everything below is still where you left it.</p>
  <p class="notfound__actions">
    <a class="btn" href="index.html">Back to the dashboard {render.icon('arrow')}</a>
    <a class="btn btn--ghost" href="runs.html">Browse runs</a>
  </p>
</div>
{render.section("Fastest in the book", f'<ul class="plainlist">{rows}</ul>' if rows else render.empty("No runs yet."))}
"""
    return body


def styleguide(data) -> str:
    """Living reference for the components. Not navigation, just documentation."""
    hue = data.profile.get("accent", 158)
    body = f"""
{pagehead("Internal", "Styleguide", "Tokens, type and components, drawn from the same CSS the pages use.")}
<section class="section">
  <div class="section__head"><h2 class="section__title">Colour</h2>
    <p class="section__note">One hue from the profile. Everything else is a neutral.</p></div>
  <div class="swatches">
    {''.join(f'<div class="swatch"><span style="background:hsl({hue + off} 80% {light}%)"></span><code>hsl({hue + off} 80% {light}%)</code></div>'
             for off, light in ((0, 62), (0, 46), (0, 30), (42, 62), (180, 60), (0, 14)))}
  </div>
</section>
<section class="section">
  <div class="section__head"><h2 class="section__title">Type</h2></div>
  <p style="font-size:var(--t-8)" class="num">92,400</p>
  <p style="font-size:var(--t-7)">A display line that says the thing</p>
  <p style="font-size:var(--t-5)">A lede paragraph, a little larger than body copy.</p>
  <p>Body copy sits at 16px with generous leading. <span class="muted">Muted text</span> and
  <span class="faint">faint text</span> step down from it.</p>
  <p class="kicker">Kicker / label</p>
</section>
<section class="section">
  <div class="section__head"><h2 class="section__title">Controls</h2></div>
  <p><button class="btn" type="button">Primary</button>
     <button class="btn btn--ghost" type="button">Ghost</button>
     <button class="btn btn--quiet" type="button">Quiet</button></p>
  <p><span class="chip chip--good">+12,400</span> <span class="chip chip--bad">-3,100</span>
     <span class="chip chip--info">night</span> <span class="chip chip--mute">clean</span>
     <span class="tag">tag</span> <span class="flag flag--warn">check</span></p>
</section>
<section class="section">
  <div class="section__head"><h2 class="section__title">Data display</h2></div>
  {render.loss_strip([-12, -6, -2, 0, 3, 8, 14, 9, 4, -2])}
  <div style="max-width:520px">{render.bars([62, 74, 88, 71, 95, 80], ["a", "b", "c", "d", "e", "f"], 90)}</div>
</section>
"""
    return body
