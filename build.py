#!/usr/bin/env python3
"""Build the site into site/ from data/.

    python build.py

Deterministic: the same data always produces the same bytes. Fails loudly if an
internal link or asset is missing, so a broken page never reaches a deploy.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import shutil
import sys
from pathlib import Path

from lib import cards, model, pages, render, stats
from lib.model import esc

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "site"
ASSETS = ROOT / "assets"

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

HOST = "https://outpace.rip"

# Pages that exist for search engines: the live site, never the demo.
ROUTES = ["/", "/rankings", "/feed", "/start"]
MAP_IDS = ["shuto_revival_project_beta", "nohesi_415", "nohesi_110"]

# Paths served by Pages Functions rather than files.
FUNCTION_ROUTES = {"", "/", *ROUTES, "/find", "/verify"}
FUNCTION_PREFIXES = ("/u/", "/r/", "/p/", "/api/")

ASSET_REF = re.compile(r'((?:href|src)="/?assets/(?:style\.css|app\.js))"')
STAMP_FILE = ROOT / "functions" / "_lib" / "stamp.js"

SLUG = re.compile(r"[^A-Za-z0-9_-]+")


def slug(value: str) -> str:
    """Run ids become file names, and colons are legal in neither Windows nor a URL."""
    return SLUG.sub("-", str(value)).strip("-") or "run"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def asset_stamp(folder: Path = ASSETS) -> str:
    """Ten characters that change when any asset does, and only then."""
    digest = hashlib.sha256()
    for file in sorted(p for p in folder.rglob("*") if p.is_file()):
        digest.update(file.relative_to(folder).as_posix().encode() + b"\0")
        data = file.read_bytes()
        digest.update(len(data).to_bytes(8, "big") + data)
    return digest.hexdigest()[:10]


def write_stamp(stamp: str) -> None:
    text = f'// Written by build.py: a hash of assets/. Do not edit.\nexport const STAMP = "{stamp}";\n'
    # untouched when nothing changed, so a running dev server does not reload
    if not STAMP_FILE.exists() or STAMP_FILE.read_text(encoding="utf-8") != text:
        STAMP_FILE.write_text(text, encoding="utf-8", newline="\n")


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
    host = (host or os.environ.get("OUTPACE_HOST") or HOST).rstrip("/")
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

    # A demo profile, kept out of search engines. "/" itself is a function.
    page(out / "demo.html", profile, "Demo profile", "demo", pages.dashboard(data), og=f"cards/{handle}-og.png")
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

    # extras
    write(out / "robots.txt", f"User-agent: *\nDisallow: /api/\nDisallow: /verify\n\nSitemap: {host}/sitemap.xml\n")
    write(out / "sitemap.xml", sitemap(host))
    write(out / "404.html", render.site_page("Nothing at this address", pages.site_not_found()))
    stamp = asset_stamp()
    write_stamp(stamp)
    for file in out.glob("*.html"):  # a cached stylesheet must not meet new markup
        text = file.read_text(encoding="utf-8")
        write(file, ASSET_REF.sub(rf'\1?v={stamp}"', text))

    return {"pages": len(run_paths) + 9, "cards": len(made), "runs": len(data.runs)}


def sitemap(host: str) -> str:
    urls = ROUTES + [f"/rankings?map={ident}" for ident in MAP_IDS]
    body = "".join(f"  <url><loc>{esc(host + url)}</loc></url>\n" for url in urls)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
        f"{body}</urlset>\n"
    )


def check_links(out: Path) -> list:
    """Every href/src that points inside the site must exist."""
    broken = []
    pattern = re.compile(r'(?:href|src)="([^"#?][^"]*)"')
    for file in out.rglob("*.html"):
        text = file.read_text(encoding="utf-8", errors="replace")
        for ref in pattern.findall(text):
            if ref.startswith(("http://", "https://", "mailto:", "data:", "//")):
                continue
            path = re.split(r"[?#]", ref)[0]
            if path.rstrip("/") in FUNCTION_ROUTES or path.startswith(FUNCTION_PREFIXES):
                continue
            base = out if path.startswith("/") else file.parent
            target = base / path.lstrip("/")
            if not target.exists():
                broken.append(f"{file.relative_to(out)} -> {ref}")
    return broken


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", default=str(ROOT / "data"))
    parser.add_argument("--out", default=str(OUT))
    parser.add_argument("--host", default="", help=f"public origin, default {HOST}")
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
