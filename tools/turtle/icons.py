#!/usr/bin/env python3
"""Every picture of the app outside its screens: the icon, the start screen, the icon of a message and the marks in assets/brand.

They are the turtle who looks over his shield (`peek` in src/turtle/poses.json), so the logo is always the same drawing.

    python3 tools/turtle/icons.py      (needs cairosvg and Pillow)
"""
import io
import json
import pathlib

import cairosvg
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parents[2]
OUT = HERE / 'assets'
PEEK = json.loads((HERE / 'src/turtle/poses.json').read_text())['peek']
W, H = PEEK['w'], PEEK['h']
INK = '#10243E'
# As in src/turtle/skins.ts, with the shell he starts in.
PAINT = {
    'ink': INK, 'skin': '#48E3C2', 'belly': '#F9EBC8', 'blush': '#F99A84', 'white': '#FFFFFF', 'front': '#107E77', 'frontLight': '#1B9A8C', 'lime': '#B2F21E', 'none': 'none',
}
# One color on nothing: his face and the edge and bars of the shield; the lines between them are left open.
MONO = {'ink': '#000', 'skin': '#FFF', 'belly': '#FFF', 'blush': '#FFF', 'white': '#000', 'front': '#000', 'frontLight': '#000', 'lime': '#FFF', 'none': 'none'}
CLOUD = 'M14 44C4 44 0 38 0 32C0 24 7 19 15 20C17 9 27 2 38 4C44 5 49 8 52 13C57 8 66 7 73 11C78 14 81 18 82 23C92 20 104 24 108 32C116 33 120 37 120 40C120 43 117 44 113 44Z'


def shapes(paint, line=None):
    out = []
    for color, path, *rest in PEEK['p']:
        ink = rest[0] if rest else 0
        only_line = len(rest) > 1 or (color == 'none' and ink)
        if only_line:
            out.append(f'<path d="{path}" fill="none" stroke="{line or (paint["ink"] if color == "none" else paint[color])}" stroke-width="{ink}" stroke-linecap="round" stroke-linejoin="round"/>')
        else:
            edge = f' stroke="{line or paint["ink"]}" stroke-width="{ink}" stroke-linejoin="round" stroke-linecap="round"' if ink else ''
            out.append(f'<path d="{path}" fill="{paint[color]}"{edge}/>')
    return ''.join(out)


def turtle(size, high, drop=0.0):
    """The turtle in the middle of a square, `high` of it tall."""
    k = size * high / H
    return f'<g transform="translate({(size - W * k) / 2:.2f} {(size - H * k) / 2 + size * drop:.2f}) scale({k:.5f})">'


def sun(size):
    """Behind him on the icon: sunny, so he stands out between the other apps."""
    c = size / 1024
    return (
        f'<defs><radialGradient id="b" cx="0.5" cy="0.38" r="0.75"><stop offset="0" stop-color="#FFF1B0"/><stop offset="0.55" stop-color="#FBD75A"/><stop offset="1" stop-color="#F2B21D"/></radialGradient></defs>'
        f'<rect width="{size}" height="{size}" fill="url(#b)"/>'
        f'<path d="{CLOUD}" transform="translate({-70 * c} {300 * c}) scale({3.1 * c})" fill="#FFFFFF" opacity="0.45"/>'
        f'<path d="{CLOUD}" transform="translate({742 * c} {196 * c}) scale({3.1 * c})" fill="#FFFFFF" opacity="0.45"/>'
    )


def svg(size, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">{body}</svg>'


def draw(text, size):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=text.encode(), output_width=size, output_height=size))).convert('RGBA')


def mono(size, high):
    """White where it is white in MONO, open where it is black."""
    stencil = draw(svg(size, turtle(size, high) + shapes(MONO) + '</g>'), size)
    r, _, _, a = stencil.split()
    alpha = Image.composite(r, Image.new('L', stencil.size, 0), a)
    out = Image.new('RGBA', stencil.size, (255, 255, 255, 0))
    out.putalpha(alpha)
    return out


S = 1024
draw(svg(S, sun(S) + turtle(S, 0.76, 0.02) + shapes(PAINT) + '</g>'), S).convert('RGB').save(OUT / 'icon.png')
draw(svg(S, sun(S)), S).convert('RGB').save(OUT / 'adaptive-background.png')
# Android cuts a circle of two thirds out of it, so he stays inside that.
draw(svg(S, turtle(S, 0.58) + shapes(PAINT) + '</g>'), S).save(OUT / 'adaptive-icon.png')
mono(S, 0.56).save(OUT / 'monochrome-icon.png')
mono(256, 0.94).save(OUT / 'notification-icon.png')
draw(svg(S, turtle(S, 0.6) + shapes(PAINT) + '</g>'), S).save(OUT / 'splash.png')
brand = OUT / 'brand'
brand.mkdir(exist_ok=True)
(brand / 'mark.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{shapes(PAINT)}</svg>\n')
(brand / 'icon.svg').write_text(svg(S, sun(S) + turtle(S, 0.76, 0.02) + shapes(PAINT) + '</g>') + '\n')
mono(S, 0.92).save(brand / 'mono.png')
print('icon, start screen, message and brand pictures made')


# ---- for the pill next to the clock (ClockPill.kt): the same turtle as an Android drawing, on a square
def vector():
    side = max(W, H)
    dx, dy = (side - W) / 2, (side - H) / 2
    rows = []
    for color, path, *rest in PEEK['p']:
        ink = rest[0] if rest else 0
        only_line = len(rest) > 1 or (color == 'none' and ink)
        fill = '' if only_line or color == 'none' else f' android:fillColor="{PAINT[color]}"'
        stroke = f' android:strokeColor="{INK if color == "none" or not only_line else PAINT[color]}" android:strokeWidth="{ink}" android:strokeLineCap="round" android:strokeLineJoin="round"' if ink else ''
        rows.append(f'    <path android:pathData="{path}"{fill}{stroke} />')
    return (
        '<!-- Made by tools/turtle/icons.py -->\n'
        f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="{side}" android:viewportHeight="{side}">\n'
        f'  <group android:translateX="{dx:g}" android:translateY="{dy:g}">\n' + '\n'.join(rows) + '\n  </group>\n</vector>\n'
    )


drawable = HERE / 'modules/pauseloop-native/android/src/main/res/drawable'
drawable.mkdir(parents=True, exist_ok=True)
(drawable / 'turtle_peek.xml').write_text(vector())
print('drawing for the pill made')
