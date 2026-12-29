"""Social cards for link previews. PNG via Pillow, SVG fallback if Pillow is absent."""

from __future__ import annotations

import colorsys
from pathlib import Path

from . import model

W, H = 1200, 630
FONTS = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\seguisb.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def _font(size):
    from PIL import ImageFont

    for path in FONTS:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default(size)


def _rgb(hue, light, sat=0.62):
    r, g, b = colorsys.hls_to_rgb((hue % 360) / 360, light, sat)
    return (round(r * 255), round(g * 255), round(b * 255))


def _draw(out: Path, run, car_name, track_name, handle, delta, hue) -> Path:
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (W, H), (9, 12, 16))
    d = ImageDraw.Draw(img)
    accent = _rgb(hue, 0.62)
    bad = _rgb(hue + 180, 0.62)
    ink = (238, 242, 248)
    dim = (128, 138, 150)

    d.rectangle([0, 0, W, 6], fill=accent)

    # left column
    d.text((70, 64), f"@{handle}", font=_font(30), fill=dim)
    label = "NEW PERSONAL BEST" if (delta or 0) > 0 else "RUN LOGGED"
    d.text((70, 108), label, font=_font(26), fill=accent)

    peak = f"{int(run.get('peak') or 0):,}"
    d.text((64, 168), peak, font=_font(112), fill=ink)
    d.text((70, 300), "points", font=_font(28), fill=dim)

    if delta is not None:
        text = ("+" if delta >= 0 else "-") + f"{abs(int(delta)):,}"
        d.text((70, 356), text, font=_font(38), fill=accent if delta >= 0 else bad)
        d.text((70, 408), "over the previous best", font=_font(24), fill=dim)

    if track_name:
        d.text((70, 548), f"{car_name}  ·  {track_name}"[:52], font=_font(26), fill=(168, 178, 190))

    # curve panel on the right
    curve = run.get("curve") or []
    box = (640, 150, 1136, 500)
    d.rounded_rectangle(box, radius=14, outline=(32, 39, 47), width=2)
    if len(curve) > 1:
        top = max([p.get("d", 0) for p in curve] + [1])
        pk = max([p.get("s", 0) for p in curve] + [1])
        left, top_y, right, bottom = box
        pts = [
            (left + 22 + (p.get("d", 0) / top) * (right - left - 44),
             bottom - 20 - (p.get("s", 0) / pk) * (bottom - top_y - 40))
            for p in curve
        ]
        d.line(pts, fill=accent, width=5, joint="curve")

    d.text((W - 168, H - 56), "outpace", font=_font(26), fill=(88, 98, 110))

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    return out


def _draw_svg(out: Path, run, car_name, track_name, handle, delta, hue) -> Path:
    accent = model.hsl(hue, 0.62, 0.62)
    peak = f"{int(run.get('peak') or 0):,}"
    delta_txt = "" if delta is None else f'{"+" if delta >= 0 else "-"}{abs(int(delta)):,}'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<rect width="100%" height="100%" fill="#090c10"/>
<rect width="100%" height="6" fill="{accent}"/>
<text x="70" y="90" fill="#808a96" font-family="system-ui" font-size="30">@{model.esc(handle)}</text>
<text x="70" y="130" fill="{accent}" font-family="system-ui" font-size="26">RUN LOGGED</text>
<text x="64" y="280" fill="#eef2f8" font-family="system-ui" font-size="108">{model.esc(peak)}</text>
<text x="70" y="322" fill="#808a96" font-family="system-ui" font-size="28">points</text>
<text x="70" y="392" fill="{accent}" font-family="system-ui" font-size="36">{model.esc(delta_txt)}</text>
<text x="70" y="556" fill="#a8b2be" font-family="system-ui" font-size="26">{model.esc(car_name)} · {model.esc(track_name)}</text>
</svg>""",
        encoding="utf-8",
    )
    return out


def card(out: Path, run, car_name, track_name, handle, delta, hue=158) -> Path:
    try:
        return _draw(out, run, car_name, track_name, handle, delta, hue)
    except Exception:
        return _draw_svg(out, run, car_name, track_name, handle, delta, hue)
