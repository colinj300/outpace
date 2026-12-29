#!/usr/bin/env python3
"""Build the site into site/ from data/.

    python build.py

Deterministic: the same data always produces the same bytes. Fails loudly if an
internal link or asset is missing, so a broken page never reaches a deploy.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

from lib import cards, model, pages, render, stats
from lib.model import esc

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "site"
ASSETS = ROOT / "assets"

RESPONSIVE_PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>responsive check</title>
<style>
body{margin:0;background:#05070a;display:flex;gap:16px;padding:16px;align-items:flex-start;font:12px system-ui;color:#788}
figure{margin:0;display:grid;gap:6px}
iframe{border:1px solid #222;display:block}
.narrow iframe{width:390px;height:800px}
.mid iframe{width:700px;height:800px}
</style></head><body>
<figure class="narrow"><figcaption>390 px</figcaption><iframe src="index.html" title="dashboard at 390"></iframe></figure>
<figure class="mid"><figcaption>700 px</figcaption><iframe src="runs.html" title="runs at 700"></iframe></figure>
</body></html>
"""

EMPTY_PROFILE = {
    "name": "New driver",
    "handle": "driver",
    "callsign": "",
    "bio": "No runs imported yet.",
    "since": "",
    "accent": 158,
    "public": False,
    "garage": [],
    "links": {},
    "pinned": {},
}

# Paths served by Workers Functions rather than files.
FUNCTION_ROUTES = {
    "", "/", "/join", "/login", "/logout", "/pair", "/settings", "/feed",
    "/api/runs", "/api/me", "/api/devices",
}

SLUG = re.compile(r"[^A-Za-z0-9_-]+")


def slug(value: str) -> str:
    """Run ids become file names, and colons are legal in neither Windows nor a URL."""
    return SLUG.sub("-", str(value)).strip("-") or "run"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


BUILD_NOTE = "generated"


def page(out: Path, profile: dict, title: str, ident: str, body: str, description="", og="") -> None:
    """Pages live flat in the site root, so every reference is root-relative."""
    image = f"{model.host()}/{og}" if og else ""
    write(out, render.layout(profile, title, body, page_id=ident, description=description,
                             og_image=image, auto_note=BUILD_NOTE))


def build(data_dir: Path, out: Path, host: str = "") -> dict:
    data = model.load(data_dir)
    if data.profile:
        data.profile = {**EMPTY_PROFILE, **data.profile}
    else:
        data.profile = dict(EMPTY_PROFILE)
    if host:
        import os
        os.environ["OUTPACE_HOST"] = host

    stats.annotate(data.runs)
    for run in data.runs:
        run["slug"] = slug(run.get("id"))
    suspects = {id(run): why for run, why in stats.sanity(data.runs)}
    for run in data.runs:
        run["suspect"] = suspects.get(id(run), [])

    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    if ASSETS.exists():
        shutil.copytree(ASSETS, out / "assets")
    else:
        (out / "assets").mkdir()

    # the overlay build people download from the Get it page
    downloads = ROOT / "download"
    if downloads.exists():
        shutil.copytree(downloads, out / "download")
    if (ROOT / "static").exists():
        shutil.copytree(ROOT / "static", out, dirs_exist_ok=True)

    profile = data.profile
    handle = profile.get("handle") or "driver"
    global BUILD_NOTE
    BUILD_NOTE = f"{len(data.runs)} runs, {model.date_label(data.runs[-1]['ts']) if data.runs else 'no data'}"

    # pages
    page(out / "index.html", profile, "", "index", pages.dashboard(data), og=f"cards/{handle}-og.png")
    page(out / "runs.html", profile, "Every run", "runs", pages.runs_page(data))
    page(out / "garage.html", profile, "Garage", "garage", pages.garage(data))
    page(out / "tracks.html", profile, "Roads", "tracks", pages.tracks(data))
    page(out / "badges.html", profile, "Badges", "badges", pages.badges(data))
    page(out / "card.html", profile, "Driver card", "card", pages.card_page(data), og=f"cards/{handle}-og.png")
    page(out / "about.html", profile, "About", "about", pages.about(data))
    page(out / "styleguide.html", profile, "Styleguide", "styleguide", pages.styleguide(data))

    run_paths = []
    for index, run in enumerate(data.runs):
        name = f"run-{run['slug']}.html"
        description = f"{model.fmt(run.get('peak'))} points in {data.car(run.get('car'))} on {data.track(run.get('track'))}"
        page(out / name, profile, f"{model.fmt(run.get('peak'))} · {data.car(run.get('car'))}", "run",
             pages.run_page(data, run, index), description, og=f"cards/run-{run['slug']}.png")
        run_paths.append((run, name))

    # cards: every best, plus the newest handful, so links preview properly
    wanted = [r for r in data.runs if r.get("pb")][:24]
    wanted += data.runs[-8:]
    made = set()
    for run in wanted:
        if run.get("id") in made:
            continue
        made.add(run.get("slug"))
        cards.card(out / "cards" / f"run-{run.get('slug')}.png", run,
                   data.car(run.get("car")), data.track(run.get("track")),
                   handle, run.get("delta") or 0, profile.get("accent", 158))
    best = (stats.personal_bests(data.runs) or [{"peak": 0}])[0]
    cards.card(out / "cards" / f"{handle}-og.png", best,
               data.car(best.get("car", "")) if best.get("car") else "",
               data.track(best.get("track", "")) if best.get("track") else "",
               handle, best.get("delta"), profile.get("accent", 158))

    write(out / "_responsive.html", RESPONSIVE_PAGE)

    # extras
    write(out / "robots.txt", "User-agent: *\nAllow: /\n")
    write(out / ".nojekyll", "")
    write(out / "sitemap.xml", sitemap(run_paths).replace("{HOST}", model.host()))
    page(out / "404.html", profile, "Nothing at this address", "404", pages.not_found(data))

    return {"pages": len(run_paths) + 7, "cards": len(made), "runs": len(data.runs)}


def sitemap(paths) -> str:
    urls = ["index.html", "runs.html", "garage.html", "tracks.html", "badges.html", "card.html", "about.html"]
    urls += [name for _, name in paths]
    body = "".join(f"  <url><loc>{{HOST}}/{esc(u)}</loc></url>\n" for u in urls)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
        f"{body}</urlset>\n"
    )


def check_links(out: Path) -> list:
    """Every href/src that points inside the site must exist."""
    import re

    broken = []
    pattern = re.compile(r'(?:href|src)="([^"#?][^"]*)"')
    for file in out.rglob("*.html"):
        text = file.read_text(encoding="utf-8", errors="replace")
        for ref in pattern.findall(text):
            if ref.startswith(("http://", "https://", "mailto:", "data:", "//")):
                continue
            route = ref.split("?")[0].rstrip("/")
            if route in FUNCTION_ROUTES or route.startswith(("/u/", "/r/", "/api/")):
                continue
                continue
            target = (file.parent / ref.split("?", 1)[0]).resolve()
            if not target.exists():
                broken.append(f"{file.relative_to(out)} -> {ref}")
    return broken


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", default=str(ROOT / "data"))
    parser.add_argument("--out", default=str(OUT))
    parser.add_argument("--host", default="", help="public origin for embed snippets")
    parser.add_argument("--no-check", action="store_true")
    args = parser.parse_args(argv)

    result = build(Path(args.data), Path(args.out), args.host)
    if not args.no_check:
        broken = check_links(Path(args.out))
        if broken:
            print("broken links:", *broken[:20], sep="\n  ")
            return 1
    print(f"built {result['pages']} pages, {result['cards']} cards, {result['runs']} runs -> {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
