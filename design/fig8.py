"""Figure-8 loop helpers for PauseLoop8 (vertical lemniscate, top loop = breathe in, bottom loop = breathe out)."""
import math

GRAD_A, GRAD_B = "#FF9E80", "#7A5CFA"
ORB = "radial-gradient(circle at 35% 30%, #FFFFFF 0%, #FFE3D6 18%, #E4D4FF 52%, #A993F5 85%)"


def points(w, h, pad, n=240):
    """Vertical lemniscate of Bernoulli. Starts at the crossing, goes up (top loop) first, then the bottom loop."""
    cx, cy = w / 2, h / 2
    sx = (w / 2 - pad) / 0.35355
    sy = (h / 2 - pad)
    pts = []
    for i in range(n + 1):
        t = math.pi / 2 + 2 * math.pi * i / n
        d = 1 + math.sin(t) ** 2
        X = math.sin(t) * math.cos(t) / d
        Y = math.cos(t) / d
        pts.append((cx + X * sx, cy + Y * sy))
    return pts


def path(w, h, pad):
    pts = points(w, h, pad)
    return "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts[:-1]) + " Z"


CSS = """@keyframes f8-draw { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
@keyframes f8-move { from { offset-distance: 0%; } to { offset-distance: 100%; } }
@keyframes f8-top { 0% { opacity: 0.2; } 25% { opacity: 1; } 50%, 100% { opacity: 0.2; } }
@keyframes f8-bot { 0%, 50% { opacity: 0.2; } 75% { opacity: 1; } 100% { opacity: 0.2; } }
@keyframes f8-in { 0%, 47% { background-color: rgba(122,92,250,0.14); font-weight: 700; } 53%, 100% { background-color: rgba(122,92,250,0); font-weight: 400; } }
@keyframes f8-out { 0%, 47% { background-color: rgba(122,92,250,0); font-weight: 400; } 53%, 100% { background-color: rgba(122,92,250,0.14); font-weight: 700; } }
.f8-draw { animation: f8-draw 8s linear infinite; }
.f8-dot { offset-rotate: 0deg; animation: f8-move 8s linear infinite; }
.f8-top { animation: f8-top 8s ease-in-out infinite; }
.f8-bot { animation: f8-bot 8s ease-in-out infinite; }
.f8-in { animation: f8-in 8s linear infinite; }
.f8-out { animation: f8-out 8s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .f8-draw, .f8-dot, .f8-top, .f8-bot, .f8-in, .f8-out { animation: none; }
  .f8-draw { stroke-dashoffset: 0; }
}"""


def big(w, h, gid, pad=None, stroke=4, dot=20, dark=False, glow=True):
    """Animated 8: faint base track, a gradient stroke that draws itself in 8 s, a glowing orb-dot travelling the 8,
    and soft lobe glows (top = in, bottom = out)."""
    pad = pad if pad is not None else dot / 2 + 4
    d = path(w, h, pad)
    track = "rgba(255,255,255,0.14)" if dark else "rgba(46,42,61,0.08)"
    lobe_r = min(w * 0.9, h * 0.52)
    glows = ""
    if glow:
        for cls, cy in (("f8-top", h * 0.27), ("f8-bot", h * 0.73)):
            glows += (f'<div class="{cls}" aria-hidden="true" style="position: absolute; left: {w/2 - lobe_r/2:.0f}px; top: {cy - lobe_r/2:.0f}px; '
                      f'width: {lobe_r:.0f}px; height: {lobe_r:.0f}px; border-radius: 50%; '
                      f'background: radial-gradient(circle, {"rgba(169,147,245,0.55)" if dark else "rgba(228,212,255,0.95)"} 0%, rgba(228,212,255,0) 70%);"></div>')
    svg = (f'<svg aria-hidden="true" width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="position: absolute; left: 0; top: 0;">'
           f'<defs><linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{GRAD_A}"></stop><stop offset="1" stop-color="{GRAD_B}"></stop></linearGradient></defs>'
           f'<path d="{d}" fill="none" stroke="{track}" stroke-width="{stroke}" stroke-linejoin="round"></path>'
           f'<path d="{d}" pathLength="100" fill="none" stroke="url(#{gid})" stroke-width="{stroke}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="100 100" class="f8-draw"></path></svg>')
    dotdiv = (f'<div class="f8-dot" aria-hidden="true" style="position: absolute; left: 0; top: 0; width: {dot}px; height: {dot}px; border-radius: 50%; '
              f'background: {ORB}; box-shadow: 0 0 {dot}px rgba(122,92,250,0.55), 0 0 0 {max(2, dot//6)}px rgba(255,255,255,0.7); '
              f"offset-path: path('{d}'); offset-anchor: center;\"></div>")
    return (f'<div role="img" aria-label="A figure-8 loop: breathe in on the top loop, out on the bottom loop" '
            f'style="position: relative; width: {w}px; height: {h}px; flex-shrink: 0;">{glows}{svg}{dotdiv}</div>')


def mark(size, gid, stroke=None, dark=False):
    """Static logo mark: a small figure 8 with an orb-dot on the top loop."""
    h = size
    w = round(size * 0.62)
    stroke = stroke or max(2.2, size / 9)
    pad = stroke / 2 + 0.5
    d = path(w, h, pad)
    pts = points(w, h, pad)
    tx, ty = pts[60]  # top of the upper loop
    r = max(2.2, size / 8)
    return (f'<svg aria-hidden="true" width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="flex-shrink: 0; overflow: visible;">'
            f'<defs><linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{GRAD_A}"></stop><stop offset="1" stop-color="{GRAD_B}"></stop></linearGradient></defs>'
            f'<path d="{d}" fill="none" stroke="url(#{gid})" stroke-width="{stroke:.1f}" stroke-linejoin="round"></path>'
            f'<circle cx="{tx:.1f}" cy="{ty:.1f}" r="{r:.1f}" fill="{"#FFFFFF" if dark else "#FFFFFF"}" stroke="#7A5CFA" stroke-width="{max(1.2, r/2.2):.1f}"></circle></svg>')


def add_css(html):
    if "@keyframes f8-draw" in html:
        return html
    return html.replace("</helmet>", "<style>\n" + CSS + "\n</style>\n</helmet>", 1)


def find_block(html, start_marker):
    """Return (start, end) of the balanced <div> that starts at start_marker."""
    s = html.find(start_marker)
    if s < 0:
        raise ValueError("marker not found: " + start_marker[:60])
    i, depth = s, 0
    import re
    for m in __import__("re").finditer(r"<div\b|</div>", html[s:]):
        if m.group() == "</div>":
            depth -= 1
        else:
            depth += 1
        if depth == 0:
            return s, s + m.end()
    raise ValueError("unbalanced")
