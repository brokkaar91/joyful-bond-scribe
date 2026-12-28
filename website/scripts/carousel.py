#!/usr/bin/env python3
"""ScreenLimit carousels (TikTok / Instagram, 1080x1350) in the Aurora Glass style, straight from code.

No Canva: the colors, fonts (Bricolage Grotesque, DM Sans) and the shield logo come from
docs/brand/BRAND.md and can't drift. Write a spec, run the script, get PNGs.

    pip install --break-system-packages fonttools brotli pillow pyyaml cairosvg
    python3 scripts/carousel.py path/to/spec.yaml            # writes PNGs next to the spec
    python3 scripts/carousel.py spec.yaml --out some/folder

Spec (YAML):

    title: Nog één video                  # used for the file names
    slides:
      - type: hook                        # big headline, optional sub line, a phone with the pause
        title: "Nog één video."
        sub: "...zei je om 23:40."
        phone: "Even een korte pauze..."  # optional
      - type: stat                        # eyebrow, big number, unit, body, source
        eyebrow: Op schooldagen
        number: "50"
        unit: minuten
        body: Zoveel zitten tieners gemiddeld op hun telefoon tussen 22:00 en 06:00.
        source: "Bron: Sleep Health, UCSF (Nagata e.a.), 2026 · 626 tieners"
      - type: statement                   # headline and a line under it
        title: "Dat is geen gebrek aan *wilskracht.*"
        body: Een feed heeft geen einde. Dat is precies hoe hij gemaakt is.
      - type: list
        title: 3 dingen voor vanavond
        items: [Laad je telefoon buiten je slaapkamer., Gebruik een gewone wekker.]
      - type: cta                         # the name, what it is, the slogan, the button
        title: "*ScreenLimit:* Screen Time Guard"
        sub: "Blokkeer apps, Scroll limit & Focus"
        slogan: Minder scherm. Meer leven.
        button: "Zet je op de wachtlijst: getscreenlimit.com"
      - type: fact                        # one fact from src/data/facts.json, with its badge
        eyebrow: Feit van de dag
        text: "Twee weken zonder mobiel internet verbeterde de aandacht *evenveel als 10 jaar jonger zijn.*"
        badge: Sterk · gerandomiseerd onderzoek
        source: PNAS Nexus, 2025

A hook can show a real app screen instead of the drawn phone (product demo, since 2026-12-28):
"screen: website/src/assets/screens/en/doomscroll.jpg" (path from the repo root; the shots come from
tools/preview/site-shots.js, so they are the app itself). The headline then sits above the phone,
at most two lines. A no-break space ("15\u00a0minutes" in a double-quoted YAML string) keeps two
words together on one line.

A statement can have a source line too. Add "format: story" at the top of a spec for an
Instagram Story (1080x1920): the logo and the card then stay out of the top and bottom 250 px
that Instagram covers with its own buttons.

The cta always says what the app is, the same way the Play Store does (docs/brand/BRAND.md,
"Name and line"): "ScreenLimit: Screen Time Guard", then "Block apps, Scroll limit & Focus"
(NL "Blokkeer apps, …", DE "Apps sperren, …", FR "Bloque tes apps, …").

Words between *stars* are drawn in emerald. Every slide gets the dark background with the
three glows, the shield wordmark top left and a slide counter top right.
"""
from __future__ import annotations

import argparse
import importlib.util
import re
from pathlib import Path

import yaml
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("brand", ROOT / "scripts/brand-assets.py")
brand = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(brand)
og = brand.og

W, H = 1080, 1350
PAD = 96
# Where the logo sits, where content may start and how much room stays free at the bottom.
# render() switches these for "format: story".
HEADER_Y, TOP, BOTTOM = 84, 190, 90
SHOW_HEADER = True  # "header: false" in a spec hides wordmark and counter (native-looking Reels)
FEED = (1350, 84, 190, 90)
STORY = (1920, 270, 400, 300)
TEXT, SECONDARY, EMERALD, ON_ACCENT = brand.TEXT, brand.SECONDARY, brand.EMERALD, brand.ON_ACCENT
MUTED = (142, 151, 174)  # #8E97AE

_fonts: dict = {}


def font(kind: str, size: int, weight: int):
    key = (kind, size, weight)
    if key not in _fonts:
        _fonts[key] = og.font("bricolage-grotesque" if kind == "head" else "dm-sans", size, weight)
    return _fonts[key]


def clean(text: str) -> str:
    # The self-hosted brand fonts have no arrow glyph.
    return str(text).replace("→", "›").strip()


def runs(text: str) -> list[tuple[str, bool]]:
    """Split "a *b* c" into words, each marked as highlighted (emerald) or not."""
    out = []
    for i, part in enumerate(re.split(r"\*", clean(text))):
        # Split on plain spaces only, so a no-break space ("15\u00a0minutes") keeps two words on one line.
        for word in re.split(r"[ \t\n]+", part.strip()):
            if not word:
                continue
            if out and all(ch in ".,;:!?…)”’»" for ch in word):
                # Punctuation right after a highlighted word ("*ademen*.") sticks to that word.
                # A standalone "&" or "–" keeps its spaces ("Scroll limit & Focus").
                out[-1] = (out[-1][0] + word, out[-1][1])
                continue
            out.append((word.replace("\u00a0", " "), i % 2 == 1))
    return out


def layout(draw, text, f, width) -> list[list[tuple[str, bool]]]:
    lines, line = [], []
    for word, hi in runs(text):
        test = " ".join(w for w, _ in line + [(word, hi)])
        if line and draw.textlength(test, font=f) > width:
            lines.append(line)
            line = [(word, hi)]
        else:
            line.append((word, hi))
    if line:
        lines.append(line)
    return lines


def fit(draw, text, kind, weight, width, max_size, min_size, max_lines):
    """Largest font size at which the text fits in max_lines lines without breaking a word."""
    for size in range(max_size, min_size - 1, -4):
        f = font(kind, size, weight)
        lines = layout(draw, text, f, width)
        longest = max(draw.textlength(w, font=f) for w, _ in runs(text))
        if len(lines) <= max_lines and longest <= width:
            return f, lines
    f = font(kind, min_size, weight)
    return f, layout(draw, text, f, width)


def draw_lines(draw, lines, f, x, y, color=TEXT, leading=1.08, align="left", box_width=0) -> int:
    lh = int(f.size * leading)
    space = draw.textlength(" ", font=f)
    for line in lines:
        total = sum(draw.textlength(w, font=f) for w, _ in line) + space * (len(line) - 1)
        cx = x + (box_width - total) / 2 if align == "center" else x
        for word, hi in line:
            draw.text((cx, y), word, font=f, fill=EMERALD if hi else color)
            cx += draw.textlength(word, font=f) + space
        y += lh
    return y


def glass(img, box, radius=48):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(box, radius=radius, fill=(255, 255, 255, 15), outline=(255, 255, 255, 34), width=3)
    img.alpha_composite(layer)


def base(index: int, total: int) -> Image.Image:
    img = brand.slide_background(W, H).convert("RGBA")
    if not SHOW_HEADER:
        return img
    img.alpha_composite(brand.wordmark(56), (PAD, HEADER_Y))
    if total > 1:
        d = ImageDraw.Draw(img)
        d.text((W - PAD, HEADER_Y + 28), f"{index}/{total}", font=font("body", 30, 500), fill=MUTED, anchor="rm")
    return img


def phone(img, caption: str):
    d = ImageDraw.Draw(img)
    x0, y0, w = 330, H - 530, 420
    d.rounded_rectangle((x0, y0, x0 + w, H + 80), radius=64, fill=(20, 26, 42), outline=(42, 50, 71), width=6)
    d.rounded_rectangle((x0 + w / 2 - 60, y0 + 30, x0 + w / 2 + 60, y0 + 44), radius=7, fill=(42, 50, 71))
    card = (x0 + 40, y0 + 120, x0 + w - 40, y0 + 400)
    d.rounded_rectangle(card, radius=36, fill=(30, 38, 56), outline=(52, 64, 90), width=3)
    cx, cy = x0 + w / 2, y0 + 200
    d.ellipse((cx - 48, cy - 48, cx + 48, cy + 48), fill=EMERALD)
    for dx in (-12, 12):
        d.rounded_rectangle((cx + dx - 7, cy - 20, cx + dx + 7, cy + 20), radius=7, fill=ON_ACCENT)
    f, lines = fit(d, caption, "body", 600, w - 120, 34, 24, 2)
    draw_lines(d, lines, f, x0 + 60, cy + 76, align="center", box_width=w - 120, leading=1.2)


def screen(img, path: str, top: int):
    """A real app screen (from tools/preview/site-shots.js) in a simple phone frame, centered from top down."""
    shot = Image.open(ROOT.parent / path).convert("RGBA")
    room = H - top - BOTTOM + 40
    sh = min(room - 40, 1300)
    sw = round(shot.width * sh / shot.height)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw, sh), radius=44, fill=255)
    x = (W - sw) // 2
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((x - 18, top - 18, x + sw + 18, top + sh + 18), radius=60, fill=(20, 26, 42),
                        outline=(52, 64, 90), width=4)
    img.paste(shot, (x, top), mask)


def card_content(d, img, spec: dict, kind: str, y: int) -> int:
    """Draw the inside of a card from y down; return where the content ends."""
    inner = W - 2 * PAD - 80
    x = PAD + 40
    if kind == "stat":
        if spec.get("eyebrow"):
            d.text((x, y), clean(spec["eyebrow"]).upper(), font=font("body", 34, 700), fill=EMERALD)
            y += 70
        fnum, nl = fit(d, str(spec["number"]), "head", 800, inner, 330, 160, 1)
        y = draw_lines(d, nl, fnum, x - 6, y, leading=0.95)
        if spec.get("unit"):
            fu, ul = fit(d, spec["unit"], "head", 700, inner, 120, 70, 1)
            y = draw_lines(d, ul, fu, x, y - 10, color=EMERALD, leading=1.05)
        if spec.get("body"):
            fb, bl = fit(d, spec["body"], "body", 400, inner, 46, 34, 4)
            y = draw_lines(d, bl, fb, x, y + 30, color=SECONDARY, leading=1.35)
        if spec.get("source"):
            fs, sl = fit(d, spec["source"], "body", 400, inner, 26, 20, 2)
            y = draw_lines(d, sl, fs, x, y + 36, color=MUTED, leading=1.3)
    elif kind == "list":
        f, lines = fit(d, spec["title"], "head", 700, inner, 110, 64, 2)
        y = draw_lines(d, lines, f, x, y, leading=1.0) + 40
        for n, item in enumerate(spec["items"], 1):
            d.text((x, y), f"{n}.", font=font("head", 54, 700), fill=EMERALD)
            fi, il = fit(d, item, "body", 600, inner - 90, 50, 36, 3)
            y = draw_lines(d, il, fi, x + 90, y + 4, leading=1.2) + 36
        y -= 36
    elif kind == "cta":
        f, lines = fit(d, spec["title"], "head", 700, inner, 104, 60, 5)
        y = draw_lines(d, lines, f, x, y, align="center", box_width=inner, leading=1.08)
        if spec.get("sub"):
            fu, ul = fit(d, spec["sub"], "body", 600, inner, 44, 30, 2)
            y = draw_lines(d, ul, fu, x, y + 22, color=TEXT, align="center", box_width=inner)
        if spec.get("slogan"):
            fs, sl = fit(d, spec["slogan"], "body", 600, inner, 46, 32, 1)
            y = draw_lines(d, sl, fs, x, y + 30, color=SECONDARY, align="center", box_width=inner)
        if spec.get("button"):
            bw, bh = inner, 128
            by = y + 44
            if img is not None:
                img.alpha_composite(brand.gradient_pill(bw, bh), (x, by))
            fb, bl = fit(d, spec["button"], "body", 700, bw - 80, 40, 28, 2)
            th = len(bl) * int(fb.size * 1.15)
            draw_lines(d, bl, fb, x + 40, by + (bh - th) / 2, color=ON_ACCENT, align="center", box_width=bw - 80, leading=1.15)
            y = by + bh
    elif kind == "fact":
        d.text((x, y), clean(spec.get("eyebrow", "Feit van de dag")).upper(), font=font("body", 34, 700), fill=EMERALD)
        y += 76
        f, lines = fit(d, spec["text"], "head", 700, inner, 92, 56, 7)
        y = draw_lines(d, lines, f, x, y, leading=1.12)
        if spec.get("badge"):
            # The same evidence label the app shows under every fact, as a small emerald chip.
            fbadge = font("body", 30, 600)
            label = clean(spec["badge"])
            y += 44
            box = (x, y, x + d.textlength(label, font=fbadge) + 56, y + 64)
            if img is not None:
                chip = Image.new("RGBA", img.size, (0, 0, 0, 0))
                ImageDraw.Draw(chip).rounded_rectangle(box, radius=32, fill=(52, 211, 153, 34), outline=(52, 211, 153, 150), width=2)
                img.alpha_composite(chip)
            d.text((x + 28, y + 32), label, font=fbadge, fill=EMERALD, anchor="lm")
            y += 64
        if spec.get("source"):
            fs, sl = fit(d, spec["source"], "body", 400, inner, 30, 22, 2)
            y = draw_lines(d, sl, fs, x, y + 30, color=MUTED, leading=1.3)
    else:  # statement
        f, lines = fit(d, spec["title"], "head", 700, inner, 130, 72, 5)
        y = draw_lines(d, lines, f, x, y, leading=1.06)
        if spec.get("body"):
            fb, bl = fit(d, spec["body"], "body", 500, inner, 44, 32, 4)
            y = draw_lines(d, bl, fb, x, y + 40, color=SECONDARY, leading=1.35)
        if spec.get("source"):
            fs, sl = fit(d, spec["source"], "body", 400, inner, 26, 20, 2)
            y = draw_lines(d, sl, fs, x, y + 36, color=MUTED, leading=1.3)
    return y


def slide(spec: dict, index: int, total: int) -> Image.Image:
    img = base(index, total)
    d = ImageDraw.Draw(img)
    kind = spec.get("type", "statement")

    if kind == "hook" and spec.get("screen"):
        # Hook over a real app screen: a short headline, the phone right under it.
        f, lines = fit(d, spec["title"], "head", 800, W - 2 * PAD, 112, 72, 2)
        y = draw_lines(d, lines, f, PAD, TOP - 60, leading=1.0)
        screen(img, spec["screen"], y + 50)
        return img.convert("RGB")

    if kind == "hook":
        f, lines = fit(d, spec["title"], "head", 800, W - 2 * PAD, 210, 110, 3)
        y = draw_lines(d, lines, f, PAD, TOP + 40, leading=0.98)
        if spec.get("sub"):
            fs, sl = fit(d, spec["sub"], "head", 600, W - 2 * PAD, 64, 40, 2)
            draw_lines(d, sl, fs, PAD, y + 40, color=EMERALD)
        if spec.get("phone"):
            phone(img, spec["phone"])
        return img.convert("RGB")

    # Cards fit their content and sit in the middle of the space under the logo.
    pad_v = 70
    scratch = ImageDraw.Draw(Image.new("RGBA", (W, H)))
    height = card_content(scratch, None, spec, kind, 0) + 2 * pad_v
    top = TOP + max(0, (H - TOP - BOTTOM - height) // 2)
    glass(img, (PAD - 16, top, W - PAD + 16, top + height))
    card_content(d, img, spec, kind, top + pad_v)
    return img.convert("RGB")


def render(spec_path: Path, out: Path | None = None) -> list[Path]:
    global H, HEADER_Y, TOP, BOTTOM, SHOW_HEADER
    spec = yaml.safe_load(spec_path.read_text())
    SHOW_HEADER = spec.get("header", True)
    H, HEADER_Y, TOP, BOTTOM = STORY if spec.get("format") == "story" else FEED
    out = out or spec_path.parent
    out.mkdir(parents=True, exist_ok=True)
    slides = spec["slides"]
    paths = []
    for i, s in enumerate(slides, 1):
        p = out / f"{i:02d}.png"
        slide(s, i, len(slides)).save(p)
        paths.append(p)
    # One overview image, handy to check the whole carousel at a glance.
    th = round(270 * H / W)
    thumbs = [Image.open(p).resize((270, th)) for p in paths]
    sheet = Image.new("RGB", (len(thumbs) * 280 + 10, th + 20), (7, 10, 18))
    for i, t in enumerate(thumbs):
        sheet.paste(t, (10 + i * 280, 10))
    sheet.save(out / "overview.png")
    return paths


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("spec", type=Path)
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    for p in render(a.spec, a.out):
        print(p)
