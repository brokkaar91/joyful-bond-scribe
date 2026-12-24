"""Turn a carousel spec into a vertical Reel / TikTok video (1080x1920, 30 fps, H.264).

    python3 scripts/reel.py ../content/carousels/<folder>/spec.yaml [--out reel.mp4] [--hook "Other hook"] [--hook-sub "Other line"]

The slides are rendered again in story format (same Aurora Glass design), each one held long
enough to read it (based on its word count) with a short crossfade. The first frame is the hook,
with no fade-in, because the first 1-2 seconds decide whether people keep watching. The video has
a silent audio track so every platform accepts it; trending audio can be added in the app.

--native makes a short, native-looking cut (Geoff 2026-12-24: TikTok viewers left after ~2 s of
25-30 s slide videos): no wordmark or counter, hook 1.5 s, faster holds, and only the slides named in
--keep (1-based, e.g. "2,3"; the hook and the last slide always stay). Aim for 7-12 s.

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
          native: bool = False, keep: str | None = None) -> Path:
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
        args += ["-f", "lavfi", "-t", f"{total:.2f}", "-i", "anullsrc=r=44100:cl=stereo"]
        chain, prev, offset = [], "[0:v]", 0.0
        for i in range(1, len(pngs)):
            offset += durs[i - 1]
            lab = f"[v{i}]"
            chain.append(f"{prev}[{i}:v]xfade=transition=fade:duration={FADE}:offset={offset:.2f}{lab}")
            prev = lab
        chain.append(f"{prev}format=yuv420p[out]")
        out.parent.mkdir(parents=True, exist_ok=True)
        part = out.with_name(out.stem + ".part.mp4")
        args += ["-filter_complex", ";".join(chain), "-map", "[out]", "-map", f"{len(pngs)}:a",
                 "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30",
                 "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart", str(part)]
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
    a = ap.parse_args()
    print(build(a.spec, a.out or a.spec.parent / "reel.mp4", a.hook, a.hook_sub, a.native, a.keep))
