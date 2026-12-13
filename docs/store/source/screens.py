"""Website phone screens (390 x 844, exported at 2x) from the same templates as
the store screenshots, so the site and the store always show the same app."""
import os
import build  # writes the store pages too; harmless

OUT = os.path.join(build.OUT, 'web')
os.makedirs(OUT, exist_ok=True)
SCREENS = {'pause': (build.s_pause, False), 'today': (build.s_home, True),
           'doomscroll': (build.s_doom, False), 'blocks': (build.s_blocks, False)}
for lang in ('en', 'nl', 'de', 'fr'):
    t = build.T[lang]
    for name, (fn, native) in SCREENS.items():
        inner = fn(t) if native else '<div style="transform:scale(1.3732);transform-origin:top left">%s</div>' % fn(t)
        page = build.HEAD + '<div style="width:390px;height:844px;overflow:hidden;background:#070A12">%s</div></body></html>' % inner
        open(os.path.join(OUT, '%s-%s.html' % (lang, name)), 'w').write(page)
print('screens', sorted(os.listdir(OUT)))
