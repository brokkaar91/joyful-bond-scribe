#!/usr/bin/env python3
"""ScreenLimit demo video, 1080x1920, 30 fps, ~20 s, in Aurora Glass, from the real app screens.

    cd website && python3 ../content/videos/2026-12-14-demo/make.py
Writes screenlimit-demo-nl.mp4 next to this file. No sound: add a trending sound in TikTok/Instagram.
"""
import importlib.util
import os
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SITE = HERE.parent.parent.parent / "website"
spec = importlib.util.spec_from_file_location("carousel", SITE / "scripts/carousel.py")
car = importlib.util.module_from_spec(spec)
spec.loader.exec_module(car)
brand, og = car.brand, car.og

W, H, FPS = 1080, 1920, 30
TEXT, SEC, EM, ON = brand.TEXT, brand.SECONDARY, brand.EMERALD, brand.ON_ACCENT
SCREENS = SITE / "src/assets/screens/nl"

BG = brand.slide_background(W, H).convert("RGBA")
LOGO = brand.wordmark(54)
BG.alpha_composite(LOGO, (80, 110))


def ease(t):  # ease-out cubic, clamped
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def phone_image(name: str, width: int = 600) -> Image.Image:
    """App screen in a dark phone frame with rounded corners and a soft shadow."""
    shot = Image.open(SCREENS / f"{name}.jpg").convert("RGBA")
    h = round(shot.height * width / shot.width)
    shot = shot.resize((width, h), Image.LANCZOS)
    r, b = 64, 16
    frame = Image.new("RGBA", (width + 2 * b + 80, h + 2 * b + 80), (0, 0, 0, 0))
    sh = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((40, 60, 40 + width + 2 * b, 60 + h + 2 * b), radius=r + b, fill=(0, 0, 0, 150))
    frame.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))
    ImageDraw.Draw(frame).rounded_rectangle((40, 40, 40 + width + 2 * b, 40 + h + 2 * b), radius=r + b, fill=(20, 26, 42), outline=(52, 64, 90), width=3)
    mask = Image.new("L", (width, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, h - 1), radius=r, fill=255)
    frame.paste(shot, (40 + b, 40 + b), mask)
    return frame


def text_block(lines, f, color, y, alpha=1.0, dy=0.0, align="center"):
    """Render lines (each a list of (word, highlight)) onto a transparent layer."""
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    car.draw_lines(d, lines, f, 90, y + dy, color=color, align=align, box_width=W - 180, leading=1.08)
    if alpha < 1:
        a = layer.getchannel("A").point(lambda v: int(v * alpha))
        layer.putalpha(a)
    return layer


def fitted(text, kind, weight, max_size, min_size, max_lines, width=W - 180):
    d = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    return car.fit(d, text, kind, weight, width, max_size, min_size, max_lines)


def encode(name: str, frames, seconds: float):
    """Pipe frames into one H.264 file per scene; rename only when ffmpeg succeeds."""
    tmp, out = HERE / f".tmp-{name}.mp4", HERE / f"scene-{name}.mp4"
    p = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
         "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", str(tmp)],
        stdin=subprocess.PIPE,
    )
    n = round(seconds * FPS)
    for i in range(n):
        p.stdin.write(frames(i / FPS, seconds).convert("RGB").tobytes())
    p.stdin.close()
    if p.wait() == 0:
        os.replace(tmp, out)
    return out


# ---------- scenes ----------

def hook(t, dur):
    img = BG.copy()
    f1, l1 = fitted("Nog één video.", "head", 800, 190, 120, 2)
    a1 = ease(t / 0.5)
    img.alpha_composite(text_block(l1, f1, TEXT, 640, a1, 40 * (1 - a1)))
    f2, l2 = fitted("...zei je om 23:40.", "head", 600, 80, 50, 1)
    a2 = ease((t - 0.9) / 0.5)
    img.alpha_composite(text_block(l2, f2, EM, 1080, a2, 30 * (1 - a2)))
    f3, l3 = fitted("Het is nu 01:12.", "body", 600, 56, 40, 1)
    a3 = ease((t - 1.9) / 0.5)
    img.alpha_composite(text_block(l3, f3, SEC, 1230, a3, 30 * (1 - a3)))
    if t > dur - 0.25:  # quick fade to the next scene
        img = Image.blend(img, BG, (t - (dur - 0.25)) / 0.25)
    return img


def screen_scene(name, title, zoom_to=1.04, anchor_y=0.0):
    phone = phone_image(name)
    ft, lt = fitted(title, "head", 700, 76, 50, 3)

    def frames(t, dur):
        img = BG.copy()
        a = ease(t / 0.45)
        img.alpha_composite(text_block(lt, ft, TEXT, 250, a, 30 * (1 - a)))
        # Phone slides up, then zooms slowly toward anchor_y (0 = top of the phone).
        s = ease((t - 0.15) / 0.6)
        z = 1 + (zoom_to - 1) * ease((t - 0.8) / (dur - 0.8))
        pw, ph = round(phone.width * z), round(phone.height * z)
        p = phone.resize((pw, ph), Image.BILINEAR) if z != 1 else phone
        x = (W - pw) // 2
        y = 560 + round(260 * (1 - s)) - round((ph - phone.height) * anchor_y)
        if s < 1:
            p = p.copy()
            p.putalpha(p.getchannel("A").point(lambda v: int(v * s)))
        img.alpha_composite(p, (x, y))
        if t > dur - 0.2:
            img = Image.blend(img, BG, (t - (dur - 0.2)) / 0.2)
        return img

    return frames


def end(t, dur):
    img = brand.slide_background(W, H).convert("RGBA") if False else BG.copy()
    # cover the small top-left wordmark: the end card has its own big one
    clean = brand.slide_background(W, H).convert("RGBA")
    img = clean
    s = 0.85 + 0.15 * ease(t / 0.6)
    a = ease(t / 0.5)
    shield = og.logo(round(300 * s))
    sh = shield.copy()
    sh.putalpha(sh.getchannel("A").point(lambda v: int(v * a)))
    img.alpha_composite(sh, ((W - sh.width) // 2, 520 + (300 - sh.height) // 2))
    fw, lw = fitted("ScreenLimit", "head", 800, 120, 80, 1)
    a2 = ease((t - 0.4) / 0.5)
    img.alpha_composite(text_block(lw, fw, TEXT, 890, a2, 20 * (1 - a2)))
    fs, ls = fitted("Minder scherm. Meer leven.", "body", 600, 56, 40, 1)
    a3 = ease((t - 0.8) / 0.5)
    img.alpha_composite(text_block(ls, fs, SEC, 1040, a3, 20 * (1 - a3)))
    a4 = ease((t - 1.2) / 0.5)
    pill = brand.gradient_pill(820, 132)
    pd = ImageDraw.Draw(pill)
    fb = car.font("body", 44, 700)
    pd.text((410, 66), "Wachtlijst: getscreenlimit.com", font=fb, fill=ON, anchor="mm")
    pill.putalpha(pill.getchannel("A").point(lambda v: int(v * a4)))
    img.alpha_composite(pill, ((W - 820) // 2, 1210 + round(20 * (1 - a4))))
    fl, ll = fitted("Binnenkort op Android", "body", 500, 40, 30, 1)
    img.alpha_composite(text_block(ll, fl, car.MUTED, 1390, a4))
    return img


SCENES = [
    ("1-hook", hook, 3.2),
    ("2-pause", screen_scene("pause", "ScreenLimit zet een *pauze* vóór de apps die je kiest."), 4.0),
    ("3-scroll", screen_scene("doomscroll", "Te lang aan het scrollen? Dan even *ademen*."), 3.6),
    ("4-today", screen_scene("today", "En je ziet hoeveel tijd je *terugwint*.", zoom_to=1.22, anchor_y=0.0), 3.6),
    ("5-strict", screen_scene("strict", "Of zet een app echt *dicht*."), 3.2),
    ("6-end", end, 3.4),
]


def stills():
    """Full-size frames at the busiest moments, to check before rendering."""
    for name, fn, dur in SCENES:
        fn(dur * 0.75, dur).convert("RGB").save(HERE / f"still-{name}.jpg", quality=90)


def main():
    import sys

    if "--stills" in sys.argv:
        stills()
        return
    parts = [encode(name, fn, dur) for name, fn, dur in SCENES]
    lst = HERE / "scenes.txt"
    lst.write_text("".join(f"file '{p.name}'\n" for p in parts))
    out = HERE / "screenlimit-demo-nl.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy",
                    "-movflags", "+faststart", str(out)], check=True)
    print(out)


if __name__ == "__main__":
    main()
