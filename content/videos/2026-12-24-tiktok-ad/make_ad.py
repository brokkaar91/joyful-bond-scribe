#!/usr/bin/env python3
"""Cut the 15 s TikTok ad from the three Flow clips + our Aurora Glass end card.

    cd website && python3 ../content/videos/2026-12-24-tiktok-ad/make_ad.py <shot1.mp4> <shot2.mp4> <shot3.mp4>
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path.cwd() / "scripts"))
import carousel  # noqa: E402  (brand fonts and colors)

HERE = Path(__file__).resolve().parent
WORK = HERE / "work"
WORK.mkdir(exist_ok=True)
W, H = 1080, 1920
WHITE, EMERALD = (243, 246, 255), (52, 211, 153)

# (clip index, start in clip, length, overlays: [(from, to, text)])
SHOTS = [
    (0, 0.0, 4.0, [(0.0, 2.0, "Opened it for|*one thing.*"), (2.0, 4.0, "That was|*2 hours ago.*")]),
    (1, 4.0, 4.0, [(0.0, 4.0, "Pause.|*Breathe.*")]),
    (2, 1.0, 4.0, [(0.0, 4.0, "Do something|*else.*")]),
]
END = 3.0


def text_png(text: str, path: Path):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    size = 104
    f = carousel.font("head", size, 800)
    # "|" forces a line break, so lines stay balanced (no orphan word).
    lines = []
    for chunk in text.split("|"):
        lines += carousel.layout(d, chunk, f, W - 2 * 80)
    # A soft dark gradient behind the text keeps it readable on bright shots (sun, sky).
    grad = Image.new("L", (1, 900))
    for gy in range(900):
        grad.putpixel((0, gy), int(225 * (1 - gy / 900) ** 1.3))
    y = 300  # upper third: clear of TikTok's bottom caption bar and right-side buttons
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    for pass_ in ("shadow", "text"):
        yy = y
        for line in lines:
            words = [w for w, _ in line]
            full = " ".join(words)
            x = (W - d.textlength(full, font=f)) / 2
            for word, hi in line:
                if pass_ == "shadow":
                    sd.text((x, yy + 4), word, font=f, fill=(0, 0, 0, 255))
                else:
                    d.text((x, yy), word, font=f, fill=EMERALD if hi else WHITE)
                x += d.textlength(word + " ", font=f)
            yy += int(size * 1.1)
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    base = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    base.paste((4, 6, 12, 255), (0, 0, W, 900), grad.resize((W, 900)))
    textonly = img.copy()
    out = Image.alpha_composite(Image.alpha_composite(base, shadow), textonly)
    out.save(path)


def run(cmd):
    subprocess.run(cmd, check=True)


def main(clips):
    parts = []
    for n, (ci, start, length, overlays) in enumerate(SHOTS):
        inputs = ["-ss", str(start), "-t", str(length), "-i", clips[ci]]
        chain = (f"[0:v]scale={W}:{H}:flags=lanczos,unsharp=5:5:0.6,fps=30,format=yuv420p[v0]")
        last = "v0"
        for k, (a, b, text) in enumerate(overlays):
            png = WORK / f"t{n}_{k}.png"
            text_png(text, png)
            inputs += ["-i", str(png)]
            chain += f";[{last}][{k + 1}:v]overlay=0:0:enable='between(t,{a},{b - 0.001})'[v{k + 1}]"
            last = f"v{k + 1}"
        out = WORK / f"part{n}.mp4"
        run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", chain, "-map", f"[{last}]",
             "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-r", "30", str(out)])
        parts.append(out)
    # End card: our Aurora Glass slide with a slow push-in.
    card = HERE / "endcard/01.png"
    out = WORK / "part_end.mp4"
    frames = int(END * 30)
    run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", str(card), "-filter_complex",
         f"[0:v]scale=2160:3840,zoompan=z='1+0.04*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps=30,format=yuv420p[v]",
         "-map", "[v]", "-frames:v", str(frames), "-c:v", "libx264", "-preset", "slow", "-crf", "17", str(out)])
    parts.append(out)
    lst = WORK / "parts.txt"
    lst.write_text("".join(f"file '{p}'\n" for p in parts))
    final = HERE / "screenlimit-tiktok-ad.mp4"
    # Silent stereo track so every platform accepts the file; the trending sound is added in TikTok.
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
         "-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", str(final)])
    print(final)


if __name__ == "__main__":
    main(sys.argv[1:4])
