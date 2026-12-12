#!/usr/bin/env python3
"""
Share images for blog articles (1200 x 630), one per article and language:
public/og/blog/<lang>/<slug>.png. WhatsApp, LinkedIn, X and Facebook show it
when someone shares the link. Run from website/:

    pip install --break-system-packages fonttools brotli pillow pyyaml cairosvg
    python3 scripts/blog-og.py            # only articles without an image
    python3 scripts/blog-og.py --all      # redo every image

Uses the site's own fonts (public/fonts) and Aurora colours, so the image
looks like the site. BlogPost.astro picks the image up automatically.
"""
import io
import re
import sys
from pathlib import Path

import yaml
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "src/content/blog"
OUT = ROOT / "public/og/blog"
PAGES = ROOT / "src/content/pages"
OUT_PAGES = ROOT / "public/og/pages"
KINDS = {
    "landing": ("Android", "Android"),
    "feature": ("Feature", "Functie"),
    "compare": ("Compare", "Vergelijken"),
    "tool": ("Calculator", "Rekentool"),
}
W, H = 1200, 630
BG = (7, 10, 18)
TEXT = (243, 246, 255)
MUTED = (167, 176, 200)
ACCENT = (52, 211, 153)
CLUSTERS = {
    "doomscrolling": ("Doomscrolling", "Doomscrollen"),
    "sleep": ("Sleep", "Slaap"),
    "focus": ("Focus", "Focus"),
    "study": ("Studying", "Studeren"),
    "apps": ("Apps & tools", "Apps & tools"),
    "wellbeing": ("Wellbeing", "Welzijn"),
    "parents": ("Parents", "Ouders"),
    "ai": ("AI & thinking", "AI & denken"),
}


LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="272" height="326" viewBox="0 0 272 326">
<defs><linearGradient id="g" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#6F6BFF"/><stop offset="0.5" stop-color="#9A5CF6"/><stop offset="1" stop-color="#C77DFF"/></linearGradient></defs>
<path d="M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z" fill="#7C6CFF" fill-opacity="0.12" stroke="url(#g)" stroke-width="30" stroke-linejoin="round"/>
<rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/><rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/></svg>"""
LIMIT = (169, 139, 255)


def logo(height: int) -> Image.Image | None:
    """The shield mark from src/components/site/Logo.astro, or None without cairosvg."""
    try:
        import cairosvg
    except ImportError:
        return None
    png = cairosvg.svg2png(bytestring=LOGO_SVG.encode(), output_height=height)
    return Image.open(io.BytesIO(png)).convert("RGBA")


def font(name: str, size: int, weight: int) -> ImageFont.FreeTypeFont:
    """The site's variable woff2 font, as a TrueType file Pillow can read, at one weight."""
    tt = TTFont(ROOT / f"public/fonts/{name}.woff2")
    tt.flavor = None
    buf = io.BytesIO()
    tt.save(buf)
    buf.seek(0)
    f = ImageFont.truetype(buf, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        test = f"{line} {word}".strip()
        if draw.textlength(test, font=f) <= width:
            line = test
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def background() -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    glow = Image.new("RGB", (W, H), BG)
    g = ImageDraw.Draw(glow)
    g.ellipse((780, -260, 1460, 380), fill=(20, 92, 84))
    g.ellipse((-300, 380, 420, 980), fill=(22, 60, 110))
    glow = glow.resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(40)).resize((W, H))
    return Image.blend(img, glow, 0.9)


def make(lang: str, slug: str, data: dict, out: Path | None = None, label: str | None = None, title: str | None = None, url: str | None = None) -> None:
    img = background()
    d = ImageDraw.Draw(img)
    pad = 80
    eyebrow = font("dm-sans", 26, 700)
    label = (label or CLUSTERS[data["cluster"]][0 if lang == "en" else 1]).upper()
    d.text((pad, 78), " ".join(label), font=eyebrow, fill=ACCENT)

    title = title or data["title"]
    size = 76
    while size > 44:
        tf = font("bricolage-grotesque", size, 800)
        lines = wrap(d, title, tf, W - 2 * pad)
        if len(lines) <= 4:
            break
        size -= 4
    y = 140
    for line in lines:
        d.text((pad, y), line, font=tf, fill=TEXT)
        y += int(size * 1.12)

    foot = font("dm-sans", 28, 600)
    mark = logo(52)
    x = pad
    if mark:
        img.paste(mark, (pad, H - 118), mark)
        x = pad + mark.width + 16
    else:
        d.rounded_rectangle((pad, H - 112, pad + 44, H - 68), radius=12, fill=ACCENT)
        x = pad + 62
    wf = font("bricolage-grotesque", 34, 800)
    d.text((x, H - 110), "Screen", font=wf, fill=TEXT)
    d.text((x + d.textlength("Screen", font=wf), H - 110), "Limit", font=wf, fill=LIMIT)
    url = url or ("getscreenlimit.com/nl/blog" if lang == "nl" else "getscreenlimit.com/blog")
    d.text((W - pad - d.textlength(url, font=foot), H - 104), url, font=foot, fill=MUTED)

    out = out or OUT / lang / f"{slug}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    print(f"made {out.relative_to(ROOT)}")


def main() -> None:
    redo = "--all" in sys.argv
    for md in sorted(CONTENT.glob("*/*.md")):
        lang, slug = md.parent.name, md.stem
        if not redo and (OUT / lang / f"{slug}.png").exists():
            continue
        m = re.match(r"^---\n(.*?)\n---\n", md.read_text(encoding="utf-8"), re.S)
        if not m:
            sys.exit(f"{md}: no frontmatter")
        make(lang, slug, yaml.safe_load(m.group(1)))
    # SEO pages (src/content/pages): title = h1, label = the kind of page.
    for md in sorted(PAGES.glob("*/**/*.md")):
        lang = md.relative_to(PAGES).parts[0]
        slug = "/".join(md.relative_to(PAGES / lang).with_suffix("").parts)
        out = OUT_PAGES / lang / f"{slug.replace('/', '-')}.png"
        if not redo and out.exists():
            continue
        m = re.match(r"^---\n(.*?)\n---\n", md.read_text(encoding="utf-8"), re.S)
        if not m:
            sys.exit(f"{md}: no frontmatter")
        data = yaml.safe_load(m.group(1))
        label = KINDS[data["kind"]][0 if lang == "en" else 1]
        url = "getscreenlimit.com" + ("/nl/" if lang == "nl" else "/") + slug
        make(lang, slug, data, out=out, label=label, title=data["h1"], url=url)


if __name__ == "__main__":
    main()
