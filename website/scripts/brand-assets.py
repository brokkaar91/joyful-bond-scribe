#!/usr/bin/env python3
"""Brand files for social content and Canva, in the Aurora Glass style (docs/brand/BRAND.md).

Writes to public/brand/, so they are online at https://getscreenlimit.com/brand/<file>:
  screenlimit-shield.png      the shield mark, transparent
  screenlimit-wordmark.png    shield + "ScreenLimit" in white, transparent (for dark backgrounds)
  screenlimit-app-icon.png    the app icon
  slide-background.png        an empty 1080x1350 slide background (dark with the three glows)
  slide-example.png           one finished example slide: what every slide must look like

    pip install --break-system-packages fonttools brotli pillow pyyaml cairosvg
    python3 scripts/brand-assets.py
"""
import importlib.util
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("og", ROOT / "scripts/blog-og.py")
og = importlib.util.module_from_spec(spec)
spec.loader.exec_module(og)
OUT = ROOT / "public/brand"

BG = (7, 10, 18)  # #070A12
TEXT = (243, 246, 255)  # #F3F6FF
SECONDARY = (167, 176, 200)  # #A7B0C8
EMERALD = (52, 211, 153)  # #34D399
SKY = (56, 189, 248)  # #38BDF8
ON_ACCENT = (4, 18, 26)  # #04121A


def slide_background(w: int = 1080, h: int = 1350) -> Image.Image:
    """Dark #070A12 with soft glows: sky top-left, violet right, emerald bottom (DECISIONS.md, Aurora Glass)."""
    base = Image.new("RGB", (w, h), BG)
    glow = Image.new("RGB", (w, h), BG)
    g = ImageDraw.Draw(glow)
    g.ellipse((-int(w * 0.45), -int(h * 0.3), int(w * 0.55), int(h * 0.35)), fill=(18, 64, 92))  # sky
    g.ellipse((int(w * 0.55), int(h * 0.25), int(w * 1.45), int(h * 0.8)), fill=(58, 30, 92))  # violet
    g.ellipse((-int(w * 0.2), int(h * 0.72), int(w * 0.8), int(h * 1.3)), fill=(10, 70, 56))  # emerald
    glow = glow.resize((w // 4, h // 4)).filter(ImageFilter.GaussianBlur(60)).resize((w, h))
    return Image.blend(base, glow, 0.85)


def wordmark(height: int = 120) -> Image.Image:
    shield = og.logo(height)
    f = og.font("bricolage-grotesque", int(height * 0.78), 700)
    tmp = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    tw = int(tmp.textlength("ScreenLimit", font=f))
    gap = int(height * 0.28)
    img = Image.new("RGBA", (shield.width + gap + tw + 4, height), (0, 0, 0, 0))
    img.alpha_composite(shield, (0, 0))
    ImageDraw.Draw(img).text((shield.width + gap, height * 0.5), "ScreenLimit", font=f, fill=TEXT, anchor="lm")
    return img


def gradient_pill(w: int, h: int) -> Image.Image:
    """The primary button: 135° gradient #34D399 → #38BDF8, fully rounded."""
    grad = Image.new("RGB", (w, h))
    px = grad.load()
    for x in range(w):
        for y in range(h):
            t = min(1, max(0, (x / w + y / h) / 2))
            px[x, y] = tuple(int(EMERALD[i] + (SKY[i] - EMERALD[i]) * t) for i in range(3))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 2, fill=255)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(grad, (0, 0), mask)
    return out


def example_slide() -> Image.Image:
    w, h = 1080, 1350
    img = slide_background(w, h).convert("RGBA")
    pad = 96
    wm = wordmark(64)
    img.alpha_composite(wm, (pad, 88))
    # Glass card
    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle((pad - 24, 300, w - pad + 24, 1080), radius=48, fill=(255, 255, 255, 15), outline=(255, 255, 255, 34), width=3)
    img.alpha_composite(card)
    d = ImageDraw.Draw(img)
    d.text((pad + 24, 360), "OP SCHOOLDAGEN", font=og.font("dm-sans", 34, 600), fill=EMERALD)
    d.text((pad + 16, 420), "50", font=og.font("bricolage-grotesque", 300, 800), fill=TEXT)
    d.text((pad + 24, 740), "minuten", font=og.font("bricolage-grotesque", 110, 700), fill=EMERALD)
    body = og.font("dm-sans", 44, 400)
    y = 900
    for line in ["Zoveel zitten tieners gemiddeld op hun", "telefoon tussen 22:00 en 06:00."]:
        d.text((pad + 24, y), line, font=body, fill=SECONDARY)
        y += 60
    pill = gradient_pill(w - 2 * pad, 120)
    img.alpha_composite(pill, (pad, 1150))
    d.text((w / 2, 1210), "Wachtlijst: getscreenlimit.com", font=og.font("dm-sans", 42, 700), fill=ON_ACCENT, anchor="mm")
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    og.logo(512).save(OUT / "screenlimit-shield.png")
    wordmark(160).save(OUT / "screenlimit-wordmark.png")
    import cairosvg

    cairosvg.svg2png(url=str(ROOT / "public/favicon.svg"), write_to=str(OUT / "screenlimit-app-icon.png"), output_width=1024)
    slide_background().save(OUT / "slide-background.png")
    example_slide().convert("RGB").save(OUT / "slide-example.png")
    print("written to", OUT)


if __name__ == "__main__":
    main()
