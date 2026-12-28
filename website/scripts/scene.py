"""Render an animated scene (HTML) to a vertical video: 1080x1920, 30 fps, H.264, with its own sound.

    python3 scripts/scene.py ../content/scenes/<name>.html --out ../content/carousels/<folder>/reel.mp4

For the format test of 2026-12-28 (docs/social/FORMAT-TEST.md): videos that move and look different from
each other, instead of text slides (reel.py). A scene is one HTML file next to `base.css` that sets:

    window.DUR = 11.5;                 // seconds
    window.frame = t => { ... };       // draw the picture at time t; no CSS animations, no timers
    window.SOUNDS = [[0.4, 'pop'], …]; // pop, tick, ding, thud, whoosh (made here, no licensed music)
    window.PAD = true;                 // the quiet ambient pad underneath

Every frame is drawn from t alone, so the result is the same on every run. Needs Playwright (Python), numpy, ffmpeg.
"""
from __future__ import annotations

import argparse
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

FPS, SR = 30, 44100


def tone(f0: float, f1: float, d: float, decay: float, vol: float) -> np.ndarray:
    t = np.arange(int(d * SR)) / SR
    f = f0 + (f1 - f0) * t / d
    return vol * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * decay) * np.minimum(1, t / 0.004)


def noise(d: float, vol: float) -> np.ndarray:
    n = int(d * SR)
    x = np.convolve(np.random.default_rng(7).normal(size=n), np.ones(24) / 24, "same")
    return vol * x * np.sin(np.pi * np.arange(n) / n) ** 2


def sound(kind: str) -> np.ndarray:
    if kind == "pop":
        return tone(420, 760, 0.12, 28, 0.32)
    if kind == "tick":
        return tone(1300, 1200, 0.05, 80, 0.16)
    if kind == "ding":
        a, b = tone(880, 880, 0.7, 6, 0.16), tone(1318.5, 1318.5, 0.7, 6, 0.13)
        return a + np.concatenate([np.zeros(int(0.09 * SR)), b])[: len(a)]
    if kind == "thud":
        return tone(120, 48, 0.5, 9, 0.7)
    if kind == "whoosh":
        return noise(0.35, 0.9)
    raise ValueError(kind)


def mix(dur: float, events: list, pad: bool, out: Path) -> None:
    n = int(dur * SR)
    a = np.zeros(n)
    if pad:
        t = np.arange(n) / SR
        for i, f in enumerate([130.81, 196.0, 246.94, 329.63, 392.0]):
            v = 0.03 if f < 300 else 0.016
            a += v * (0.7 + 0.3 * np.sin(2 * np.pi * (0.11 + 0.03 * i) * t + i)) * (
                np.sin(2 * np.pi * f * t) + np.sin(2 * np.pi * f * 1.003 * t))
        a *= np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.8)
    for at, kind in events:
        s, i = sound(kind), int(at * SR)
        if i < n:
            a[i:i + len(s)] += s[: n - i]
    pcm = (np.clip(a, -0.95, 0.95) * 32767).astype("<i2")
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def build(scene: Path, out: Path) -> Path:
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td, sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        page = b.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=2)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(scene.resolve().as_uri())
        page.evaluate("async () => { await document.fonts.ready;"
                      " await Promise.all([...document.images].map(i => i.decode())); }")
        dur = page.evaluate("window.DUR")
        wav = Path(td) / "a.wav"
        mix(dur, page.evaluate("window.SOUNDS || []"), page.evaluate("window.PAD !== false"), wav)
        ff = subprocess.Popen(
            ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-",
             "-i", str(wav), "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(out)], stdin=subprocess.PIPE)
        for i in range(round(dur * FPS)):
            page.evaluate("t => window.frame(t)", i / FPS)
            ff.stdin.write(page.screenshot(type="jpeg", quality=95))
        ff.stdin.close()
        if ff.wait() or errors:
            raise SystemExit(f"failed: {errors}")
        b.close()
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("scene", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    print(build(a.scene, a.out))
