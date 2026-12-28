"""Turn a carousel spec into a vertical Reel / TikTok video (1080x1920, 30 fps, H.264).

    python3 scripts/reel.py ../content/carousels/<folder>/spec.yaml [--out reel.mp4] [--hook "Other hook"] [--hook-sub "Other line"]

The slides are rendered again in story format (same Aurora Glass design), each one held long
enough to read it (based on its word count) with a short crossfade. The first frame is the hook,
with no fade-in, because the first 1-2 seconds decide whether people keep watching. The video has
a silent audio track (native cuts: an ambient pad, see below) so every platform accepts it.

--native makes a short, native-looking cut (Geoff 2026-12-24: TikTok viewers left after ~2 s of
25-30 s slide videos): no wordmark or counter, hook 1.5 s, faster holds, and only the slides named in
--keep (1-based, e.g. "2,3"; the hook and the last slide always stay). Aim for 7-12 s.

Since 2026-12-27 a native cut also moves and sounds (TikTok held people only ~2.4 s on the first, silent
and completely still native video): every slide slowly pushes in (about 4%), and the video carries an
original, quiet ambient pad made here with ffmpeg (no licensed music, so no rights issue). --silent
turns the pad off; Instagram can still get a Buffer sound on top.

A hook with a real app screen ("screen:" in the spec, see carousel.py) is held 3.2 s in a native cut, so
people can take the screen in.

--hook (and --hook-sub) replace the title (and sub line) of slide 1, for an A/B test of two hooks on the same content.
"""
from __future__ import annotations

import argparse
import copy
import shutil
import subprocess
import tempfile
from pathlib import Path

import yaml

import carousel

FADE = 0.3
ZOOM = 0.04  # native: how far each slide pushes in over its hold


def pad(total: float) -> str:
    """An original, quiet ambient pad (Cmaj7 voicing, slightly detuned, slow swell) as an aevalsrc source."""
    notes = [130.81, 196.00, 246.94, 329.63, 392.00]
    parts = []
    for i, f in enumerate(notes):
        a = 0.05 if f < 300 else 0.03
        lfo = f"(0.7+0.3*sin(2*PI*{0.11 + i * 0.03:.2f}*t+{i}))"
        parts.append(f"{a}*{lfo}*(sin(2*PI*{f}*t)+sin(2*PI*{f * 1.003:.3f}*t))")
    expr = "+".join(parts)
    return (f"aevalsrc='{expr}|{expr}':s=44100:d={total:.2f},"
            f"lowpass=f=1600,afade=t=in:d=0.4,afade=t=out:st={max(0.0, total - 1.2):.2f}:d=1.2,volume=1.4")


def words(s) -> int:
    if isinstance(s, str):
        return len(s.split())
    if isinstance(s, dict):
        return sum(words(v) for k, v in s.items() if k not in ("type", "badge"))
    if isinstance(s, list):
        return sum(words(v) for v in s)
    return 0


def hold(s: dict, native: bool = False) -> float:
    if native:
        if s.get("screen"):
            return 3.2  # a real app screen needs a moment to be seen
        if s.get("type") == "hook":
            return 1.5
        if s.get("type") == "cta":
            return 2.0
        return max(1.5, min(3.0, 0.6 + words(s) * 0.2))
    if s.get("type") == "hook":
        return 2.2
    if s.get("type") == "cta":
        return 3.0
    # About 4 words a second, plus a moment to take it in.
    return max(1.8, min(4.0, 0.8 + words(s) * 0.22))


def build(spec_path: Path, out: Path, hook: str | None = None, hook_sub: str | None = None,
          native: bool = False, keep: str | None = None, silent: bool = False) -> Path:
    spec = yaml.safe_load(spec_path.read_text())
    spec = copy.deepcopy(spec)
    spec["format"] = "story"
    if native:
        spec["header"] = False
        sl = spec["slides"]
        idx = {int(i) for i in keep.split(",")} if keep else set()
        spec["slides"] = [sl[0]] + [s for i, s in enumerate(sl[1:-1], 2) if i in idx] + [sl[-1]]
    if hook:
        spec["slides"][0]["title"] = hook
    if hook_sub is not None:
        spec["slides"][0]["sub"] = hook_sub
    tmp = Path(tempfile.mkdtemp())
    try:
        tspec = tmp / "spec.yaml"
        tspec.write_text(yaml.safe_dump(spec, allow_unicode=True))
        pngs = carousel.render(tspec, tmp / "frames")
        durs = [hold(s, native) for s in spec["slides"]]
        args = ["ffmpeg", "-y", "-loglevel", "error"]
        for p, d in zip(pngs, durs):
            args += ["-loop", "1", "-framerate", "30", "-t", f"{d + FADE:.2f}", "-i", str(p)]
        total = sum(durs) + FADE
        src = pad(total) if native and not silent else "anullsrc=r=44100:cl=stereo"
        args += ["-f", "lavfi", "-t", f"{total:.2f}", "-i", src]
        chain = []
        if native:
            # Slow push-in per slide; upscaled first so the zoom moves in half pixels, not jumps.
            for i, d in enumerate(durs):
                n = round((d + FADE) * 30)
                chain.append(f"[{i}:v]scale=2160:3840:flags=lanczos,"
                             f"zoompan=z='1+{ZOOM}*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'"
                             f":d=1:s=1080x1920:fps=30,setsar=1[z{i}]")
            ins = [f"[z{i}]" for i in range(len(pngs))]
        else:
            ins = [f"[{i}:v]" for i in range(len(pngs))]
        prev, offset = ins[0], 0.0
        for i in range(1, len(pngs)):
            offset += durs[i - 1]
            lab = f"[v{i}]"
            chain.append(f"{prev}{ins[i]}xfade=transition=fade:duration={FADE}:offset={offset:.2f}{lab}")
            prev = lab
        chain.append(f"{prev}format=yuv420p[out]")
        out.parent.mkdir(parents=True, exist_ok=True)
        part = out.with_name(out.stem + ".part.mp4")
        args += ["-filter_complex", ";".join(chain), "-map", "[out]", "-map", f"{len(pngs)}:a",
                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30",
                 "-c:a", "aac", "-b:a", "128k" if native and not silent else "64k", "-shortest", "-movflags", "+faststart", str(part)]
        subprocess.run(args, check=True)
        part.rename(out)
        return out
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("spec", type=Path)
    ap.add_argument("--out", type=Path)
    ap.add_argument("--hook")
    ap.add_argument("--hook-sub")
    ap.add_argument("--native", action="store_true")
    ap.add_argument("--keep")
    ap.add_argument("--silent", action="store_true", help="native: no ambient pad")
    a = ap.parse_args()
    print(build(a.spec, a.out or a.spec.parent / "reel.mp4", a.hook, a.hook_sub, a.native, a.keep, a.silent))
