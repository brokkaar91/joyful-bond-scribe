"""Builds the Play Store screenshot panorama and feature graphic as plain HTML,
in English, Dutch, German and French, for export to exact-size images by export.js."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('FONTS_DIR', os.path.join(HERE, 'node_modules', '@fontsource'))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

SHIELD = 'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z'

HEAD = """<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Bricolage Grotesque';font-weight:700;src:url('file://%(f)s/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2')}
@font-face{font-family:'Bricolage Grotesque';font-weight:800;src:url('file://%(f)s/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2')}
@font-face{font-family:'DM Sans';font-weight:400;src:url('file://%(f)s/dm-sans/files/dm-sans-latin-400-normal.woff2')}
@font-face{font-family:'DM Sans';font-weight:500;src:url('file://%(f)s/dm-sans/files/dm-sans-latin-500-normal.woff2')}
@font-face{font-family:'DM Sans';font-weight:600;src:url('file://%(f)s/dm-sans/files/dm-sans-latin-600-normal.woff2')}
@font-face{font-family:'DM Sans';font-weight:700;src:url('file://%(f)s/dm-sans/files/dm-sans-latin-700-normal.woff2')}
body{margin:0;background:#070A12}
*{box-sizing:border-box}
.b{font-family:'Bricolage Grotesque',sans-serif;font-weight:800}
.row{display:flex;align-items:center}
.col{display:flex;flex-direction:column}
.chip{position:absolute;transform:translate(-50%%,-50%%);padding:12px 18px;border-radius:99px;background:rgba(20,26,43,0.94);display:flex;align-items:baseline;gap:8px;white-space:nowrap;box-shadow:0 18px 40px rgba(0,0,0,0.45)}
.chip .n{font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:26px}
.chip .l{font-size:15px;color:#C9D1E6}
.cap{position:absolute;margin:0;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:44px;line-height:48px;letter-spacing:-0.5px;color:#F3F6FF}
</style></head><body>""" % {'f': FONTS}

# Every word around the phones. The phones themselves show the app (see shot()).
T = {
    'en': dict(
        dur='{h}h {m}m',
        cap1='Block the apps that pull you in.',
        cap3='Take back your screen time.',
        cap4='Stop doomscrolling, right mid&#8209;scroll.',
        cap5='One breath before every app.',
        cap6='Focus, and App block on a schedule.',
        cap7='Scroll less at night. Sleep more.',
        cap8='See your screen time go down.',
        c_pause='pause before TikTok',
        c_scroll='paused mid-scroll',
        c_letgo='not opened today',
        c_bed='bedtime block',
        c_focus='focus',
        c_sleep='sleep',
        c_back='back this week',
        k4n='84 m',
        k4='scrolled in 15 min',
        k5n='8 → 16 → 24 s',
        k5='a little longer each time',
        k6n='30 min',
        k6='focus, one tap',
        k7='sleep if you stop now',
        k8='No ads · No tracking · Stays on your phone',
        fg='Block apps,<br>Scroll limit &amp; Focus.',
    ),
    'nl': dict(
        dur='{h}u {m}m',
        cap1='Blokkeer de apps die je meetrekken.',
        cap3='Pak je schermtijd terug.',
        cap4='Stop doomscrollen, midden in de scroll.',
        cap5='Eén ademhaling vóór elke app.',
        cap6='Focus, en App block op vaste tijden.',
        cap7='Minder scrollen, meer slapen.',
        cap8='Zie je schermtijd dalen.',
        c_pause='pauze vóór TikTok',
        c_scroll='gestopt midden in de scroll',
        c_letgo='vandaag niet geopend',
        c_bed='bedtijdblok',
        c_focus='focus',
        c_sleep='slaap',
        c_back='terug deze week',
        k4n='84 m',
        k4='gescrold in 15 min',
        k5n='8 → 16 → 24 s',
        k5='elke keer iets langer',
        k6n='30 min',
        k6='focus, één tik',
        k7='slaap als je nu stopt',
        k8='Geen advertenties · Geen tracking · Blijft op je telefoon',
        fg='Blokkeer apps,<br>Scroll limit &amp; Focus.',
    ),
    'de': dict(
        dur='{h} h {m} min',
        cap1='Sperr die Apps, die dich reinziehen.',
        cap3='Hol dir deine Bildschirmzeit zurück.',
        cap4='Stopp Doomscrolling, mitten im Scrollen.',
        cap5='Ein Atemzug vor jeder App.',
        cap6='Focus und App block nach Plan.',
        cap7='Weniger scrollen, mehr schlafen.',
        cap8='Weniger Handyzeit, jede Woche.',
        c_pause='Pause vor TikTok',
        c_scroll='mitten im Scrollen gestoppt',
        c_letgo='heute nicht geöffnet',
        c_bed='Schlafenszeit-Sperre',
        c_focus='Focus',
        c_sleep='Schlaf',
        c_back='zurück diese Woche',
        k4n='84 m',
        k4='gescrollt in 15 Min.',
        k5n='8 → 16 → 24 s',
        k5='jedes Mal etwas länger',
        k6n='30 Min.',
        k6='Focus, ein Tipp',
        k7='Schlaf, wenn du jetzt aufhörst',
        k8='Keine Werbung · Kein Tracking · Bleibt auf deinem Handy',
        fg='Apps sperren,<br>Scroll limit &amp; Focus.',
    ),
    'fr': dict(
        dur='{h} h {m} min',
        cap1='Bloque les apps qui t’aspirent.',
        cap3='Reprends ton temps d’écran.',
        cap4='Stoppe le doomscroll, en plein scroll.',
        cap5='Une respiration avant chaque app.',
        cap6='Focus, et App block à heures fixes.',
        cap7='Moins scroller la nuit. Mieux dormir.',
        cap8='Regarde ton temps d’écran baisser.',
        c_pause='pause avant TikTok',
        c_scroll='stoppé en plein scroll',
        c_letgo='pas ouvert aujourd’hui',
        c_bed='blocage coucher',
        c_focus='focus',
        c_sleep='de sommeil',
        c_back='regagnées cette semaine',
        k4n='84 m',
        k4='scrollés en 15 min',
        k5n='8 → 16 → 24 s',
        k5='un peu plus long à chaque fois',
        k6n='30 min',
        k6='focus, une touche',
        k7='de sommeil si tu arrêtes maintenant',
        k8='Pas de pub · Pas de pistage · Reste sur ton téléphone',
        fg='Bloque tes apps,<br>Scroll limit &amp; Focus.',
    ),
}


def dur(t, h, m):
    return t['dur'].format(h=h, m=m)


def logo(size, fill='#F1EDFF', stroke='url(#lg)'):
    return ('<svg width="%d" height="%d" viewBox="0 0 272 326"><defs><linearGradient id="lg" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">'
            '<stop offset="0" stop-color="#6F6BFF"/><stop offset="0.5" stop-color="#9A5CF6"/><stop offset="1" stop-color="#C77DFF"/></linearGradient></defs>'
            '<path d="%s" fill="rgba(124,108,255,0.14)" stroke="%s" stroke-width="30" stroke-linejoin="round"/>'
            '<rect x="95" y="116" width="32" height="98" rx="16" fill="%s"/><rect x="145" y="116" width="32" height="98" rx="16" fill="%s"/></svg>'
            % (size, round(size * 326 / 272), SHIELD, stroke, fill, fill))


def shot(lang, name):
    """A screen of the app itself, 390 x 844, made by tools/preview/site-shots.js (README.md)."""
    f = os.path.join(OUT, 'shots', lang, name + '.jpg')
    if not os.path.exists(f):
        raise SystemExit('Missing %s: make the screens first, see README.md' % f)
    return '<img src="file://%s" style="display:block;width:390px;height:844px">' % f


def phone(screen, frame='#1C2234'):
    return ('<div style="width:414px;height:868px;border:12px solid %s;border-radius:56px;overflow:hidden;background:#070A12;'
            'box-shadow:0 0 0 1px rgba(255,255,255,0.10),0 40px 90px rgba(0,0,0,0.6)">%s</div>' % (frame, screen))


def chip(x, y, num, label, color='#6EE7B7', border='rgba(52,211,153,0.55)', bg=None, lc=None, align='center'):
    tf = {'center': '', 'left': ';transform:translate(0,-50%)', 'right': ';transform:translate(-100%,-50%)'}[align]
    return ('<div class="chip" style="left:%dpx;top:%dpx;border:1px solid %s%s%s"><span class="n" style="color:%s">%s</span><span class="l"%s>%s</span></div>'
            % (x, y, border, ';background:%s' % bg if bg else '', tf, color, num, ' style="color:%s"' % lc if lc else '', label))


def panorama(lang):
    t = T[lang]
    glows = [(270, 780, '52,211,153'), (810, 600, '124,108,255'), (1380, 260, '243,179,122'), (1890, 720, '52,211,153'),
             (2430, 300, '168,85,247'), (2970, 720, '125,211,252'), (3510, 300, '243,179,122'), (4050, 720, '52,211,153')]
    bg = ','.join('radial-gradient(440px 440px at %dpx %dpx,rgba(%s,0.24),rgba(0,0,0,0))' % g for g in glows)
    h = [HEAD, '<div style="width:4320px;height:960px;position:relative;overflow:hidden;background:%s,#070A12;font-family:\'DM Sans\',sans-serif;color:#F3F6FF">' % bg]
    # the orbit: three rings round the hero phone, then one path through the rest
    h.append('<svg width="4320" height="960" viewBox="0 0 4320 960" style="position:absolute;inset:0"><g transform="rotate(-8 560 560)">'
             '<ellipse cx="560" cy="560" rx="900" ry="420" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="2"/>'
             '<ellipse cx="560" cy="560" rx="760" ry="330" fill="none" stroke="rgba(196,181,253,0.32)" stroke-width="2"/>'
             '<ellipse cx="560" cy="560" rx="600" ry="250" fill="none" stroke="rgba(52,211,153,0.32)" stroke-width="2" stroke-dasharray="6 10"/></g>'
             '<path d="M 1480 300 C 1760 160, 1960 900, 2230 780 S 2700 160, 2970 300 S 3450 900, 3720 780 S 4200 240, 4400 360" fill="none" stroke="rgba(196,181,253,0.32)" stroke-width="2"/>'
             '<path d="M 1480 360 C 1760 220, 1960 960, 2230 840 S 2700 220, 2970 360 S 3450 960, 3720 840 S 4200 300, 4400 420" fill="none" stroke="rgba(52,211,153,0.32)" stroke-width="2" stroke-dasharray="6 10"/></svg>')
    # 1-3: one picture over three screenshots
    h.append('<div style="position:absolute;left:353px;top:150px;transform:rotate(-8deg) scale(1.42);transform-origin:50%% 0">%s</div>' % phone(shot(lang, 'today')))
    h.append('<h1 class="cap" style="left:40px;top:60px;width:460px">%s</h1>' % t['cap1'])
    h.append('<div class="row" style="position:absolute;left:540px;width:540px;top:52px;justify-content:center;gap:12px">%s<span class="b" style="font-size:34px;color:#F3F6FF">ScreenLimit</span></div>' % logo(34))
    h.append('<h1 class="cap" style="left:1120px;top:60px;width:460px;text-align:right">%s</h1>' % t['cap3'])
    h.append(chip(140, 380, '12×', t['c_letgo']))
    h.append(chip(140, 590, '16 s', t['c_pause'], '#F3F6FF', 'rgba(196,181,253,0.5)'))
    h.append(chip(26, 810, '84 m', t['c_scroll'], align='left'))
    h.append(chip(1260, 300, '22:30', t['c_bed'], '#C4B5FD', 'rgba(196,181,253,0.5)'))
    h.append(chip(1215, 520, '30 min', t['c_focus']))
    h.append(chip(1440, 650, dur(t, 8, 7), t['c_sleep'], '#F3B37A', 'rgba(243,179,122,0.6)', 'rgba(42,28,20,0.94)', '#DCC7B5'))
    h.append(chip(1300, 850, dur(t, 9, 18), t['c_back']))
    # 4-8: one screen each, the orbit running through; small enough to show both buttons
    rest = [('cap4', 'doomscroll', -5, (40, 200, t['k4n'], t['k4'], '#6EE7B7', 'rgba(52,211,153,0.55)', None, None)),
            ('cap5', 'pause', 5, (500, 200, t['k5n'], t['k5'], '#C4B5FD', 'rgba(196,181,253,0.55)', None, None)),
            ('cap6', 'blocks', -5, (40, 200, t['k6n'], t['k6'], '#6EE7B7', 'rgba(52,211,153,0.55)', None, None)),
            ('cap7', 'night', 5, (500, 200, dur(t, 8, 7), t['k7'], '#F3B37A', 'rgba(243,179,122,0.6)', 'rgba(42,28,20,0.94)', '#DCC7B5')),
            ('cap8', 'insights', -5, None)]
    for i, (cap, scr, rot, ch) in enumerate(rest):
        x0 = 1620 + 540 * i
        h.append('<div style="position:absolute;left:%dpx;top:236px;transform:rotate(%ddeg) scale(0.87);transform-origin:50%% 0">%s</div>' % (x0 + 63, rot, phone(shot(lang, scr))))
        h.append('<h1 class="cap" style="left:%dpx;top:60px;width:460px">%s</h1>' % (x0 + 40, t[cap]))
        if ch:
            x, y, num, lab, c, b, bgc, lc = ch
            h.append(chip(x0 + x, y, num, lab, c, b, bgc, lc, 'left' if rot < 0 else 'right'))
    # privacy promise on the last screenshot
    x0 = 1620 + 540 * 4
    h.append('<div class="chip" style="left:%dpx;top:200px;transform:translate(0,-50%%);border:1px solid rgba(52,211,153,0.55);align-items:center">%s<span class="l" style="font-size:14px;color:#DCE2F2">%s</span></div>' % (x0 + 40, logo(18), t['k8']))
    h.append('</div></body></html>')
    return ''.join(h)


def feature(lang):
    t = T[lang]
    return (HEAD + '<div style="width:1024px;height:500px;position:relative;overflow:hidden;background:radial-gradient(420px 360px at 74%% 62%%,rgba(124,108,255,0.32),rgba(0,0,0,0)),'
            'radial-gradient(360px 360px at 8%% 92%%,rgba(52,211,153,0.24),rgba(0,0,0,0)),radial-gradient(300px 300px at 100%% 0%%,rgba(243,179,122,0.20),rgba(0,0,0,0)),#070A12;font-family:\'DM Sans\',sans-serif;color:#F3F6FF">'
            '<svg width="1024" height="500" viewBox="0 0 1024 500" style="position:absolute;inset:0"><g transform="rotate(-8 760 330)">'
            '<ellipse cx="760" cy="330" rx="430" ry="210" fill="none" stroke="rgba(196,181,253,0.32)" stroke-width="2"/>'
            '<ellipse cx="760" cy="330" rx="330" ry="150" fill="none" stroke="rgba(52,211,153,0.32)" stroke-width="2" stroke-dasharray="6 10"/></g></svg>'
            '<div style="position:absolute;left:553px;top:70px;transform:rotate(-8deg) scale(0.74);transform-origin:50%% 0">%s</div>' % phone(shot(lang, 'today'))
            + '<div class="col" style="position:absolute;left:64px;top:0;bottom:0;width:430px;justify-content:center;gap:18px">'
              '<div class="row" style="gap:14px">%s<div class="col"><span class="b" style="font-size:58px;line-height:62px;letter-spacing:-1px">ScreenLimit</span>'
              '<span style="font-size:22px;line-height:28px;font-weight:700;color:#34D399;letter-spacing:0.2px">Screen Time Guard</span></div></div>'
              '<span class="b" style="font-size:34px;line-height:40px;letter-spacing:-0.4px;font-weight:700">%s</span></div>' % (logo(48), t['fg'])
            + chip(520, 150, '16 s', '', '#F3F6FF', 'rgba(196,181,253,0.5)').replace('<span class="l"></span>', '')
            + chip(965, 250, '84 m', '').replace('<span class="l"></span>', '')
            + chip(520, 400, dur(t, 9, 18), '').replace('<span class="l"></span>', '')
            + '</div></body></html>')


for lang in ('en', 'nl', 'de', 'fr'):
    open(os.path.join(OUT, 'panorama-%s.html' % lang), 'w').write(panorama(lang))
    open(os.path.join(OUT, 'feature-%s.html' % lang), 'w').write(feature(lang))
print('built', sorted(os.listdir(OUT)))
