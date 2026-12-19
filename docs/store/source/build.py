"""Builds the Play Store screenshot panorama and feature graphic as plain HTML,
in English, Dutch, German and French, for export to exact-size images by export.js."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('FONTS_DIR', os.path.join(HERE, 'node_modules', '@fontsource'))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

SHIELD = 'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z'
MOON = '<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'
CAL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6EE7B7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>'
HOUSE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7DD3FC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V7l8-4 8 4v12M9 19v-6h6v6"/></svg>'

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
.card{border-radius:14px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.10)}
.row{display:flex;align-items:center}
.col{display:flex;flex-direction:column}
.bar{height:6px;border-radius:3px;background:rgba(255,255,255,0.06)}
.bar>div{height:6px;border-radius:3px;background:#7DD3FC}
.btn{height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}
.chip{position:absolute;transform:translate(-50%%,-50%%);padding:12px 18px;border-radius:99px;background:rgba(20,26,43,0.94);display:flex;align-items:baseline;gap:8px;white-space:nowrap;box-shadow:0 18px 40px rgba(0,0,0,0.45)}
.chip .n{font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:26px}
.chip .l{font-size:15px;color:#C9D1E6}
.cap{position:absolute;margin:0;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:44px;line-height:48px;letter-spacing:-0.5px;color:#F3F6FF}
</style></head><body>""" % {'f': FONTS}

T = {
    'en': dict(
        cap1='Block the apps that pull you in.', cap3='Take back your screen time.',
        cap4='Stop doomscrolling, right mid&#8209;scroll.', cap5='One breath before every app.',
        cap6='Focus, and App block on a schedule.', cap7='Scroll less at night. Sleep more.',
        cap8='See your screen time go down.',
        h='h', protected='Protected', evening='Good evening', ontrack='You’re on track for your goal today.',
        timeback='Time back this week', goal='Goal: 5h a week', todayapps='Today in your apps', opened='Opened',
        fewer='▼ 9 fewer than yesterday', letgo='Let go', pausestoday='pauses today', shield='Shield up.',
        distr='Distractions out.', shieldbtn='Shield up', upnext='Up next', bedtime='Bedtime', deep='Deep work',
        tomorrow='tomorrow 09:00', tools='Your tools', doomlimit='Scroll limit', doomon='On · after 15 min',
        timers='App limit', perday='1h a day',
        pausebefore='A pause before Instagram', nth='2nd time today, so this pause takes 16 s. Breathe along, then you choose.',
        bout='Breathe out…', bin='Breathe in', bout2='Breathe out', naps='1h 12m on Instagram today. As long as 3 power naps.',
        fact='About a third of social media use comes from habit, not free choice.', strong='STRONG', early='EARLY',
        letitgo='Do something else', openany='Open anyway · 9 s',
        nobreak='15 minutes without a break · 84 m scrolled', seconds='seconds',
        longer='The longer you keep going, the longer this pause gets.', feel='Feel better than when you started?',
        better='Better', same='The same', worse='Worse', stopscroll='Stop scrolling', more12='5 more minutes · 12 s',
        blocks='Blocks', schedules='App block', apps='Apps', websites='Site block', glance='Today at a glance', now='now 22:07',
        onnow='22:00 – 07:00 · on now', everyday='Every day', apps3='3 apps', monfri='Mon – Fri', apps4='4 apps',
        study='Study', newblock='+ New block',
        alarm='Your alarm goes off at 07:30', stopnow='Stop now', ofsleep='of sleep', another='Another 10 minutes',
        sleepfact='Students who put their phone away 30 min before bed fell asleep about 12 min faster.',
        goodnight='Good night — stop scrolling', more10='5 more minutes · 10 s',
        yourweek='Your week', dates='1 – 7 Dec', compared='compared with your week before ScreenLimit',
        where='Where your time went', other='Other', opensday='Opens a day', pauseslet='Pauses let go', share='Share your week',
        c_pause='pause before TikTok', c_scroll='paused mid-scroll', c_letgo='let go today', c_bed='bedtime block',
        c_focus='focus', c_sleep='sleep', c_back='back this week',
        k4n='84 m', k4='scrolled in 15 min', k5n='8 → 16 → 24 s', k5='a little longer each time', k6n='30 min', k6='focus, one tap',
        k7='sleep if you stop now', k8='No ads · No tracking · Stays on your phone',
        fg='Block apps,<br>Scroll limit &amp; Focus.',
    ),
    'nl': dict(
        cap1='Blokkeer de apps die je meetrekken.', cap3='Pak je schermtijd terug.',
        cap4='Stop doomscrollen, midden in de scroll.', cap5='Eén ademhaling vóór elke app.',
        cap6='Focus, en App block op vaste tijden.', cap7='Minder scrollen, meer slapen.',
        cap8='Zie je schermtijd dalen.',
        h='u', protected='Beschermd', evening='Goedenavond', ontrack='Je ligt vandaag op koers voor je doel.',
        timeback='Tijd terug deze week', goal='Doel: 5u per week', todayapps='Vandaag in je apps', opened='Geopend',
        fewer='▼ 9 minder dan gisteren', letgo='Losgelaten', pausestoday='pauzes vandaag', shield='Schild omhoog.',
        distr='Afleiding eruit.', shieldbtn='Schild omhoog', upnext='Hierna', bedtime='Bedtijd', deep='Diep werk',
        tomorrow='morgen 09:00', tools='Je hulpmiddelen', doomlimit='Scroll limit', doomon='Aan · na 15 min',
        timers='App limit', perday='1u per dag',
        pausebefore='Even pauze vóór Instagram', nth='2e keer vandaag, dus deze pauze duurt 16 s. Adem mee, daarna kies jij.',
        bout='Adem uit…', bin='Adem in', bout2='Adem uit', naps='1u 12m op Instagram vandaag. Zo lang als 3 powernaps.',
        fact='Ongeveer een derde van het gebruik van sociale media komt door gewoonte, niet door vrije keuze.', strong='STERK', early='VROEG',
        letitgo='Iets anders doen', openany='Toch openen · 9 s',
        nobreak='15 minuten zonder pauze · 84 m gescrold', seconds='seconden',
        longer='Hoe langer je doorgaat, hoe langer deze pauze wordt.', feel='Voel je je beter dan toen je begon?',
        better='Beter', same='Hetzelfde', worse='Slechter', stopscroll='Stop met scrollen', more12='Nog 5 minuten · 12 s',
        blocks='Blocks', schedules='App block', apps='Apps', websites='Site block', glance='Vandaag in één oogopslag', now='nu 22:07',
        onnow='22:00 – 07:00 · nu aan', everyday='Elke dag', apps3='3 apps', monfri='ma – vr', apps4='4 apps',
        study='Studeren', newblock='+ Nieuw blok',
        alarm='Je wekker gaat om 07:30', stopnow='Stop je nu', ofsleep='slaap', another='Nog 10 minuten',
        sleepfact='Studenten die hun telefoon 30 min voor het slapen weglegden, vielen ongeveer 12 min sneller in slaap.',
        goodnight='Welterusten — stop met scrollen', more10='Nog 5 minuten · 10 s',
        yourweek='Jouw week', dates='1 – 7 dec', compared='vergeleken met je week vóór ScreenLimit',
        where='Waar je tijd heen ging', other='Overig', opensday='Keer geopend per dag', pauseslet='Pauzes losgelaten', share='Deel je week',
        c_pause='pauze vóór TikTok', c_scroll='gestopt midden in de scroll', c_letgo='vandaag losgelaten', c_bed='bedtijdblok',
        c_focus='focus', c_sleep='slaap', c_back='terug deze week',
        k4n='84 m', k4='gescrold in 15 min', k5n='8 → 16 → 24 s', k5='elke keer iets langer', k6n='30 min', k6='focus, één tik',
        k7='slaap als je nu stopt', k8='Geen advertenties · Geen tracking · Blijft op je telefoon',
        fg='Blokkeer apps,<br>Scroll limit &amp; Focus.',
    ),
    'de': dict(
        cap1='Sperr die Apps, die dich reinziehen.', cap3='Hol dir deine Bildschirmzeit zurück.',
        cap4='Stopp Doomscrolling, mitten im Scrollen.', cap5='Ein Atemzug vor jeder App.',
        cap6='Focus und App block nach Plan.', cap7='Weniger scrollen, mehr schlafen.',
        cap8='Weniger Handyzeit, jede Woche.',
        h='h', protected='Geschützt', evening='Guten Abend', ontrack='Du liegst heute gut im Rennen.',
        timeback='Zeit zurück diese Woche', goal='Ziel: 5h pro Woche', todayapps='Heute in deinen Apps', opened='Geöffnet',
        fewer='▼ 9 weniger als gestern', letgo='Gut sein lassen', pausestoday='Pausen heute', shield='Schild hoch.',
        distr='Ablenkung raus.', shieldbtn='Schild hoch', upnext='Als Nächstes', bedtime='Schlafenszeit', deep='Konzentriert arbeiten',
        tomorrow='morgen 09:00', tools='Deine Werkzeuge', doomlimit='Scroll limit', doomon='An · nach 15 Min.',
        timers='App limit', perday='1h pro Tag',
        pausebefore='Eine Pause vor Instagram', nth='Zum 2. Mal heute, deshalb dauert diese Pause 16 s. Atme mit, dann entscheidest du.',
        bout='Ausatmen …', bin='Einatmen', bout2='Ausatmen', naps='Heute 1h 12m auf Instagram. So lang wie 3 Powernaps.',
        fact='Etwa ein Drittel der Social-Media-Nutzung kommt aus Gewohnheit, nicht aus freier Wahl.', strong='STARK', early='FRÜH',
        letitgo='Was anderes machen', openany='Trotzdem öffnen · 9 s',
        nobreak='15 Minuten ohne Pause · 84 m gescrollt', seconds='Sekunden',
        longer='Je länger du weitermachst, desto länger wird diese Pause.', feel='Fühlst du dich besser als am Anfang?',
        better='Besser', same='Gleich', worse='Schlechter', stopscroll='Aufhören zu scrollen', more12='5 Minuten mehr · 12 s',
        blocks='Blocks', schedules='App block', apps='Apps', websites='Site block', glance='Heute auf einen Blick', now='jetzt 22:07',
        onnow='22:00 – 07:00 · läuft gerade', everyday='Jeden Tag', apps3='3 Apps', monfri='Mo – Fr', apps4='4 Apps',
        study='Lernen', newblock='+ Neue Sperre',
        alarm='Dein Wecker klingelt um 07:30', stopnow='Jetzt aufhören', ofsleep='Schlaf', another='Noch 10 Minuten',
        sleepfact='Studierende, die ihr Handy 30 Min. vor dem Schlafen weglegten, schliefen etwa 12 Min. schneller ein.',
        goodnight='Gute Nacht – hör auf zu scrollen', more10='5 Minuten mehr · 10 s',
        yourweek='Deine Woche', dates='1. – 7. Dez.', compared='im Vergleich zu deiner Woche vor ScreenLimit',
        where='Wohin deine Zeit ging', other='Sonstige', opensday='Geöffnet pro Tag', pauseslet='Pausen gut sein lassen', share='Teil deine Woche',
        c_pause='Pause vor TikTok', c_scroll='mitten im Scrollen gestoppt', c_letgo='heute gut sein lassen', c_bed='Schlafenszeit-Sperre',
        c_focus='Focus', c_sleep='Schlaf', c_back='zurück diese Woche',
        k4n='84 m', k4='gescrollt in 15 Min.', k5n='8 → 16 → 24 s', k5='jedes Mal etwas länger', k6n='30 Min.', k6='Focus, ein Tipp',
        k7='Schlaf, wenn du jetzt aufhörst', k8='Keine Werbung · Kein Tracking · Bleibt auf deinem Handy',
        fg='Apps sperren,<br>Scroll limit &amp; Focus.',
    ),
    'fr': dict(
        cap1='Bloque les apps qui t’aspirent.', cap3='Reprends ton temps d’écran.',
        cap4='Stoppe le doomscroll, en plein scroll.', cap5='Une respiration avant chaque app.',
        cap6='Focus, et App block à heures fixes.', cap7='Moins scroller la nuit. Mieux dormir.',
        cap8='Regarde ton temps d’écran baisser.',
        h='h', protected='Protégé', evening='Bonsoir', ontrack='Tu es en bonne voie pour ton objectif aujourd’hui.',
        timeback='Temps regagné cette semaine', goal='Objectif : 5h par semaine', todayapps='Aujourd’hui dans tes apps', opened='Ouvertures',
        fewer='▼ 9 de moins qu’hier', letgo='Laissé tomber', pausestoday='pauses aujourd’hui', shield='Bouclier levé.',
        distr='Distractions dehors.', shieldbtn='Bouclier levé', upnext='À venir', bedtime='Coucher', deep='Travail concentré',
        tomorrow='demain 09:00', tools='Tes outils', doomlimit='Scroll limit', doomon='Activée · après 15 min',
        timers='App limit', perday='1h par jour',
        pausebefore='Une pause avant Instagram', nth='2e fois aujourd’hui, alors cette pause dure 16 s. Respire avec elle, puis tu choisis.',
        bout='Expire…', bin='Inspire', bout2='Expire', naps='1h 12m sur Instagram aujourd’hui. Autant que 3 siestes éclair.',
        fact='Environ un tiers de l’usage des réseaux sociaux vient de l’habitude, pas d’un libre choix.', strong='SOLIDE', early='INDICE',
        letitgo='Faire autre chose', openany='Ouvrir quand même · 9 s',
        nobreak='15 minutes sans pause · 84 m scrollés', seconds='secondes',
        longer='Plus tu continues, plus cette pause s’allonge.', feel='Tu te sens mieux qu’au début ?',
        better='Mieux', same='Pareil', worse='Moins bien', stopscroll='Arrêter de scroller', more12='5 minutes de plus · 12 s',
        blocks='Blocks', schedules='App block', apps='Apps', websites='Site block', glance='Aujourd’hui en un coup d’œil', now='maintenant 22:07',
        onnow='22:00 – 07:00 · en cours', everyday='Tous les jours', apps3='3 apps', monfri='lun. – ven.', apps4='4 apps',
        study='Révisions', newblock='+ Nouveau blocage',
        alarm='Ton réveil sonne à 07:30', stopnow='Arrêter maintenant', ofsleep='de sommeil', another='Encore 10 minutes',
        sleepfact='Des étudiants qui posaient leur téléphone 30 min avant de dormir s’endormaient environ 12 min plus vite.',
        goodnight='Bonne nuit – arrête de scroller', more10='5 minutes de plus · 10 s',
        yourweek='Ta semaine', dates='1 – 7 déc.', compared='par rapport à ta semaine avant ScreenLimit',
        where='Où est passé ton temps', other='Autres', opensday='Ouvertures par jour', pauseslet='Pauses laissées tomber', share='Partager ta semaine',
        c_pause='pause avant TikTok', c_scroll='stoppé en plein scroll', c_letgo='laissées tomber aujourd’hui', c_bed='blocage coucher',
        c_focus='focus', c_sleep='de sommeil', c_back='regagnées cette semaine',
        k4n='84 m', k4='scrollés en 15 min', k5n='8 → 16 → 24 s', k5='un peu plus long à chaque fois', k6n='30 min', k6='focus, une touche',
        k7='de sommeil si tu arrêtes maintenant', k8='Pas de pub · Pas de pistage · Reste sur ton téléphone',
        fg='Bloque tes apps,<br>Scroll limit &amp; Focus.',
    ),
}


def dur(t, h, m):
    return '%d%s %02dm' % (h, t['h'], m) if h else '%dm' % m


def logo(size, fill='#F1EDFF', stroke='url(#lg)'):
    return ('<svg width="%d" height="%d" viewBox="0 0 272 326"><defs><linearGradient id="lg" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse">'
            '<stop offset="0" stop-color="#6F6BFF"/><stop offset="0.5" stop-color="#9A5CF6"/><stop offset="1" stop-color="#C77DFF"/></linearGradient></defs>'
            '<path d="%s" fill="rgba(124,108,255,0.14)" stroke="%s" stroke-width="30" stroke-linejoin="round"/>'
            '<rect x="95" y="116" width="32" height="98" rx="16" fill="%s"/><rect x="145" y="116" width="32" height="98" rx="16" fill="%s"/></svg>'
            % (size, round(size * 326 / 272), SHIELD, stroke, fill, fill))


def badge(text, bg='#34D399', fg='#04121A'):
    return '<span style="flex:none;font-size:8px;font-weight:800;color:%s;background:%s;border-radius:4px;padding:2px 5px">%s</span>' % (fg, bg, text)


def app_tile(letter, bg, size=24):
    return ('<span style="width:%dpx;height:%dpx;border-radius:7px;background:%s;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;'
            'justify-content:center;font-size:11px;font-weight:800">%s</span>' % (size, size, bg, letter))


def screen284(inner, bg='#070A12', glow='rgba(52,211,153,0.16)'):
    return ('<div style="width:284px;height:744px;overflow:hidden;background:radial-gradient(circle at 50%% 28%%,%s,rgba(0,0,0,0) 55%%),%s;'
            'font-family:\'DM Sans\',sans-serif;color:#F3F6FF;padding:22px 16px;display:flex;flex-direction:column;gap:10px">%s</div>' % (glow, bg, inner))


def bar_row(name, val, pct, dim=False):
    return ('<div class="col" style="gap:3px"><div class="row" style="justify-content:space-between;font-size:11px%s"><span>%s</span><span>%s</span></div>'
            '<div class="bar"><div style="width:%d%%%s"></div></div></div>' % (';color:#A7B0C8' if dim else '', name, val, pct, ';background:rgba(125,211,252,0.45)' if dim else ''))


def s_pause(t):
    return screen284(
        '<div class="row" style="gap:8px">%s<span style="flex:1;font-size:12px;color:#A7B0C8">Instagram</span><span style="font-size:10px;color:#8E97AE">ScreenLimit</span></div>' % app_tile('I', '#3B2A5C')
        + '<span class="b" style="font-size:21px;line-height:24px">%s</span>' % t['pausebefore']
        + '<span style="font-size:11px;line-height:16px;color:#A7B0C8">%s</span>' % t['nth']
        + '<div style="position:relative;width:104px;height:124px;align-self:center;margin-top:4px"><svg width="104" height="124" viewBox="0 0 272 326"><path d="%s" fill="rgba(124,108,255,0.14)" stroke="rgba(255,255,255,0.12)" stroke-width="26" stroke-linejoin="round"/>'
          '<path d="M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306" fill="none" stroke="#A78BFA" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/></svg>'
          '<span class="b" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px">9</span></div>' % SHIELD
        + '<span style="text-align:center;font-size:14px;font-weight:600">%s</span>' % t['bout']
        + '<div class="card" style="padding:10px 12px;font-size:11px;line-height:16px;color:#DCE2F2">%s</div>' % t['naps']
        + '<div class="card col" style="padding:10px 12px;gap:6px"><span style="font-size:11px;line-height:16px">%s</span><div class="row" style="gap:6px">%s<span style="font-size:10px;color:#8E97AE">Am. Econ. Review 2022</span></div></div>' % (t['fact'], badge(t['strong']))
        + '<div class="btn" style="background:#34D399;color:#04121A;margin-top:4px">%s</div>' % t['letitgo']
        + '<div class="btn" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.13);color:#8E97AE">%s</div>' % t['openany'],
        glow='rgba(124,108,255,0.18)')


def s_doom(t):
    chip = lambda txt, on=False: ('<span style="height:32px;border-radius:10px;border:1px solid %s;background:%s;display:flex;align-items:center;justify-content:center;font-size:11px;color:%s">%s</span>'
                                  % ('rgba(52,211,153,0.5)' if on else 'rgba(255,255,255,0.14)', 'rgba(52,211,153,0.16)' if on else 'rgba(255,255,255,0.05)', '#F3F6FF' if on else '#A7B0C8', txt))
    return screen284(
        '<div class="row" style="gap:8px">%s<span style="flex:1;font-size:12px;color:#A7B0C8">TikTok</span><span style="font-size:10px;color:#8E97AE">%s</span></div>' % (app_tile('T', '#111'), t['doomlimit'])
        + '<span style="text-align:center;font-size:11px;color:#A7B0C8">%s</span>' % t['nobreak']
        + '<div style="position:relative;width:150px;height:150px;align-self:center"><svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="66" fill="rgba(52,211,153,0.06)" stroke="rgba(255,255,255,0.10)" stroke-width="8"/><circle cx="75" cy="75" r="66" fill="none" stroke="#34D399" stroke-width="8" stroke-linecap="round" stroke-dasharray="104 415" transform="rotate(-90 75 75)"/></svg>'
          '<div class="col" style="position:absolute;inset:0;align-items:center;justify-content:center"><span style="font-size:11px;font-weight:600;color:#A7F3D0">%s</span><span class="b" style="font-size:46px;line-height:50px">12</span><span style="font-size:10px;color:#A7B0C8">%s</span></div></div>' % (t['bin'], t['seconds'])
        + '<span style="text-align:center;font-size:11px;line-height:16px;color:#A7B0C8">%s</span>' % t['longer']
        + '<div class="card row" style="padding:10px 12px;gap:8px;align-items:flex-start">%s<span style="font-size:11px;line-height:16px">%s</span></div>' % (badge(t['strong']), t['fact'])
        + '<span style="font-size:12px;font-weight:700">%s</span>' % t['feel']
        + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">%s%s%s</div>' % (chip(t['better']), chip(t['same']), chip(t['worse'], True))
        + '<div class="btn" style="background:#34D399;color:#04121A;margin-top:4px">%s</div>' % t['stopscroll']
        + '<div class="btn" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.13);color:#8E97AE">%s</div>' % t['more12'])


def toggle(on=True):
    return ('<span style="width:34px;height:20px;border-radius:10px;background:%s;position:relative;flex:none"><span style="position:absolute;%s:2px;top:2px;width:16px;height:16px;border-radius:8px;background:%s"></span></span>'
            % ('#34D399' if on else 'rgba(255,255,255,0.14)', 'right' if on else 'left', '#04121A' if on else '#A7B0C8'))


def block_card(icon, ibg, name, sub, subc, foot_l, foot_r, on=True):
    return ('<div class="card col" style="padding:10px 12px;gap:8px"><div class="row" style="gap:8px"><span style="width:28px;height:28px;border-radius:8px;background:%s;display:flex;align-items:center;justify-content:center">%s</span>'
            '<div class="col" style="flex:1"><span style="font-size:13px;font-weight:700">%s</span><span style="font-size:10px;color:%s">%s</span></div>%s</div>'
            '<div class="row" style="font-size:10px;color:#A7B0C8"><span style="flex:1">%s</span><span>%s</span></div></div>' % (ibg, icon, name, subc, sub, toggle(on), foot_l, foot_r))


def s_blocks(t):
    tab = lambda txt, on=False: ('<span style="height:26px;border-radius:9px;%sdisplay:flex;align-items:center;justify-content:center;font-size:11px;%s">%s</span>'
                                 % ('background:#F3F6FF;color:#04121A;font-weight:700;' if on else 'color:#A7B0C8;', '', txt))
    return screen284(
        '<span class="b" style="font-size:20px">%s</span>' % t['blocks']
        + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:3px;border-radius:12px;background:rgba(255,255,255,0.06)">%s%s%s</div>' % (tab(t['schedules'], True), tab(t['apps']), tab(t['websites']))
        + '<div class="card col" style="padding:10px 12px;gap:6px"><div class="row" style="justify-content:space-between;font-size:10px"><span style="font-weight:700">%s</span><span style="color:#6EE7B7">%s</span></div>'
          '<div style="position:relative;height:12px;border-radius:6px;background:rgba(255,255,255,0.06)"><div style="position:absolute;left:0;width:29%%;height:12px;border-radius:6px;background:rgba(196,181,253,0.6)"></div><div style="position:absolute;left:37.5%%;width:12.5%%;height:12px;border-radius:6px;background:rgba(52,211,153,0.6)"></div><div style="position:absolute;left:91.6%%;right:0;height:12px;border-radius:6px;background:rgba(196,181,253,0.6)"></div><div style="position:absolute;left:92%%;top:-3px;width:2px;height:18px;background:#F3F6FF"></div></div>'
          '<div class="row" style="justify-content:space-between;font-size:9px;color:#8E97AE"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>' % (t['glance'], t['now'])
        + block_card(MOON.format(s=14, c='#C4B5FD'), 'rgba(196,181,253,0.16)', t['bedtime'], t['onnow'], '#6EE7B7', t['everyday'], t['apps3'])
        + block_card(CAL, 'rgba(52,211,153,0.16)', t['deep'], '09:00 – 12:00', '#A7B0C8', t['monfri'], t['apps4'])
        + '<div class="card row" style="padding:10px 12px;gap:8px"><span style="width:28px;height:28px;border-radius:8px;background:rgba(125,211,252,0.16);display:flex;align-items:center;justify-content:center">%s</span><div class="col" style="flex:1"><span style="font-size:13px;font-weight:700">%s</span><span style="font-size:10px;color:#A7B0C8">14:00 – 17:00</span></div>%s</div>' % (HOUSE, t['study'], toggle(False))
        + '<div style="height:38px;border-radius:14px;border:1px dashed rgba(255,255,255,0.25);color:#A7B0C8;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700">%s</div>' % t['newblock'],
        glow='rgba(196,181,253,0.12)')


def s_night(t):
    tile = lambda lab, val, sub, on: ('<div class="col" style="padding:10px;border-radius:14px;gap:1px;%s"><span style="font-size:10px;font-weight:600;color:%s">%s</span><span class="b" style="font-size:19px;%s">%s</span><span style="font-size:10px;color:%s">%s</span></div>'
                                      % ('background:rgba(243,179,122,0.12);border:1px solid rgba(243,179,122,0.45)' if on else 'background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12)',
                                         '#F3B37A' if on else '#A7B0C8', lab, '' if on else 'color:#A7B0C8', val, '#A7B0C8' if on else '#8E97AE', sub))
    return screen284(
        '<div class="row" style="gap:8px">%s<span style="flex:1;font-size:12px;color:#A7B0C8">TikTok</span><span style="font-size:10px;color:#8E97AE">23:22</span></div>' % app_tile('T', '#111')
        + '<div class="row" style="justify-content:center;gap:6px;color:#F3B37A;font-size:11px;font-weight:600">%s%s</div>' % (MOON.format(s=13, c='#F3B37A'), t['alarm'])
        + '<div style="position:relative;width:150px;height:150px;align-self:center"><svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="66" fill="rgba(243,179,122,0.05)" stroke="rgba(255,255,255,0.08)" stroke-width="8"/><circle cx="75" cy="75" r="66" fill="none" stroke="#F3B37A" stroke-width="8" stroke-linecap="round" stroke-dasharray="155 415" transform="rotate(-90 75 75)"/></svg>'
          '<div class="col" style="position:absolute;inset:0;align-items:center;justify-content:center"><span style="font-size:11px;font-weight:600;color:#FCD9B8">%s</span><span class="b" style="font-size:46px;line-height:50px">10</span><span style="font-size:10px;color:#A7B0C8">%s</span></div></div>' % (t['bout2'], t['seconds'])
        + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">%s%s</div>' % (tile(t['stopnow'], dur(t, 7, 43), t['ofsleep'], True), tile(t['another'], dur(t, 7, 33), t['ofsleep'], False))
        + '<div class="row" style="padding:10px 12px;gap:8px;align-items:flex-start;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.10)">%s<span style="font-size:11px;line-height:16px">%s</span></div>' % (badge(t['early'], '#FCD9B8', '#0A0913'), t['sleepfact'])
        + '<div class="btn" style="background:#F3B37A;color:#1A0F05;margin-top:2px">%s</div>' % t['goodnight']
        + '<div class="btn" style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);color:#8E97AE">%s</div>' % t['more10'],
        bg='#0A0913', glow='rgba(243,179,122,0.14)')


def s_week(t):
    return screen284(
        '<div class="row" style="align-items:baseline;gap:8px"><span class="b" style="flex:1;font-size:20px">%s</span><span style="font-size:10px;color:#8E97AE">%s</span></div>' % (t['yourweek'], t['dates'])
        + '<div class="col" style="padding:12px;border-radius:16px;background:rgba(52,211,153,0.10);border:1px solid rgba(52,211,153,0.30);gap:2px"><span style="font-size:10px;font-weight:700;color:#A7F3D0">%s</span>'
          '<span class="b" style="font-size:36px;line-height:40px;color:#6EE7B7">%s</span><span style="font-size:10px;color:#A7B0C8">%s</span>'
          '<svg width="100%%" height="36" viewBox="0 0 240 40" preserveAspectRatio="none" style="margin-top:4px"><path d="M0 30 L40 26 L80 28 L120 18 L160 20 L200 10 L240 6" fill="none" stroke="#34D399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 30 L40 26 L80 28 L120 18 L160 20 L200 10 L240 6 L240 40 L0 40 Z" fill="rgba(52,211,153,0.14)"/></svg></div>' % (t['timeback'], dur(t, 7, 12), t['compared'])
        + '<div class="col" style="padding:12px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.10);gap:7px"><span style="font-size:10px;font-weight:700;color:#A7B0C8">%s</span>%s%s%s%s</div>'
          % (t['where'], bar_row('TikTok', dur(t, 3, 10), 100), bar_row('Instagram', dur(t, 2, 5), 66), bar_row('YouTube', dur(t, 1, 40), 53), bar_row(t['other'], '50m', 26, True))
        + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><div class="card col" style="padding:10px;gap:2px"><span style="font-size:10px;color:#A7B0C8">%s</span><span class="b" style="font-size:20px">38 → 29</span></div>'
          '<div class="card col" style="padding:10px;gap:2px"><span style="font-size:10px;color:#A7B0C8">%s</span><span class="b" style="font-size:20px;color:#C4B5FD">41%%</span></div></div>' % (t['opensday'], t['pauseslet'])
        + '<div class="btn" style="background:#34D399;color:#04121A;gap:8px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#04121A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg>%s</div>' % t['share'],
        glow='rgba(52,211,153,0.14)')


def s_home(t):
    return ('<div style="width:390px;height:844px;overflow:hidden;background:radial-gradient(circle at 15% 8%,rgba(52,211,153,0.16),rgba(0,0,0,0) 45%),radial-gradient(circle at 95% 40%,rgba(168,85,247,0.14),rgba(0,0,0,0) 45%),#070A12;'
            'font-family:\'DM Sans\',sans-serif;color:#F3F6FF;padding:26px 18px;display:flex;flex-direction:column;gap:12px">'
            + '<div class="row" style="gap:8px">%s<span style="flex:1;font-size:15px;font-weight:700">ScreenLimit</span><span style="font-size:11px;font-weight:700;color:#04121A;background:#34D399;border-radius:99px;padding:4px 10px">%s</span>'
              '<span style="width:30px;height:30px;border-radius:15px;background:rgba(168,85,247,0.18);display:flex;align-items:center;justify-content:center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C4B5FD" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12l4 6-10 12L2 9z"/></svg></span></div>' % (logo(22), t['protected'])
            + '<div class="col" style="gap:2px"><span class="b" style="font-size:28px;line-height:32px">%s</span><span style="font-size:13px;color:#A7B0C8">%s</span></div>' % (t['evening'], t['ontrack'])
            + '<div class="col" style="padding:14px;border-radius:20px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.10);gap:8px">'
              '<div class="row" style="justify-content:space-between;font-size:12px"><span style="font-weight:700;color:#A7F3D0">%s</span><span style="color:#8E97AE">%s</span></div>'
              '<span class="b" style="font-size:42px;line-height:44px;color:#6EE7B7">%s</span>'
              '<div style="height:8px;border-radius:4px;background:linear-gradient(90deg,#34D399,#6EE7B7)"></div>'
              '<span style="font-size:12px;font-weight:700;color:#A7B0C8;margin-top:6px">%s</span>%s%s%s'
              '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:4px">'
              '<div class="col" style="padding:10px;border-radius:14px;background:rgba(255,255,255,0.04);gap:1px"><span style="font-size:11px;color:#A7B0C8">%s</span><span class="b" style="font-size:20px">29×</span><span style="font-size:10px;color:#6EE7B7">%s</span></div>'
              '<div class="col" style="padding:10px;border-radius:14px;background:rgba(255,255,255,0.04);gap:1px"><span style="font-size:11px;color:#A7B0C8">%s</span><span class="b" style="font-size:20px;color:#C4B5FD">12</span><span style="font-size:10px;color:#A7B0C8">%s</span></div></div></div>'
              % (t['timeback'], t['goal'], dur(t, 7, 12), t['todayapps'], bar_row('TikTok', '42m', 100), bar_row('Instagram', '28m', 67), bar_row('YouTube', '19m', 45), t['opened'], t['fewer'], t['letgo'], t['pausestoday'])
            + '<div class="row" style="padding:14px;border-radius:20px;background:rgba(52,211,153,0.08);border:1px solid rgba(52,211,153,0.35);gap:12px"><div class="col" style="flex:1;gap:2px"><span class="b" style="font-size:18px;line-height:21px">%s<br><span style="color:#6EE7B7">%s</span></span><span style="font-size:11px;color:#A7B0C8">4 apps · 30 min</span></div>'
              '<span style="height:40px;padding:0 16px;border-radius:20px;background:#34D399;color:#04121A;display:flex;align-items:center;font-size:13px;font-weight:700;white-space:nowrap">%s</span></div>' % (t['shield'], t['distr'], t['shieldbtn'])
            + '<span style="font-size:12px;font-weight:700;color:#A7B0C8">%s</span>' % t['upnext']
            + '<div class="col" style="border-radius:18px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.10)">'
              '<div class="row" style="gap:10px;padding:11px 14px;border-bottom:1px solid rgba(255,255,255,0.07)"><span style="width:28px;height:28px;border-radius:8px;background:rgba(196,181,253,0.16);display:flex;align-items:center;justify-content:center">%s</span><span style="flex:1;font-size:13px;font-weight:700">%s</span><span style="font-size:12px;color:#A7B0C8">22:00 – 07:00</span></div>'
              '<div class="row" style="gap:10px;padding:11px 14px"><span style="width:28px;height:28px;border-radius:8px;background:rgba(52,211,153,0.16);display:flex;align-items:center;justify-content:center">%s</span><span style="flex:1;font-size:13px;font-weight:700">%s</span><span style="font-size:12px;color:#A7B0C8">%s</span></div></div>'
              % (MOON.format(s=14, c='#C4B5FD'), t['bedtime'], CAL, t['deep'], t['tomorrow'])
            + '<span style="font-size:12px;font-weight:700;color:#A7B0C8">%s</span>' % t['tools']
            + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><div class="card col" style="padding:10px 12px;gap:1px"><span style="font-size:12px;font-weight:700">%s</span><span style="font-size:11px;color:#6EE7B7">%s</span></div>'
              '<div class="card col" style="padding:10px 12px;gap:1px"><span style="font-size:12px;font-weight:700">%s</span><span style="font-size:11px;color:#A7B0C8">%s</span></div></div>' % (t['doomlimit'], t['doomon'], t['timers'], t['perday'])
            + '</div>')


def phone(screen, native=False, frame='#1C2234'):
    inner = screen if native else '<div style="transform:scale(1.3732);transform-origin:top left">%s</div>' % screen
    return ('<div style="width:414px;height:868px;border:12px solid %s;border-radius:56px;overflow:hidden;background:#070A12;'
            'box-shadow:0 0 0 1px rgba(255,255,255,0.10),0 40px 90px rgba(0,0,0,0.6)">%s</div>' % (frame, inner))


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
    h.append('<div style="position:absolute;left:353px;top:150px;transform:rotate(-8deg) scale(1.42);transform-origin:50%% 0">%s</div>' % phone(s_home(t), native=True))
    h.append('<h1 class="cap" style="left:40px;top:60px;width:460px">%s</h1>' % t['cap1'])
    h.append('<div class="row" style="position:absolute;left:540px;width:540px;top:52px;justify-content:center;gap:12px">%s<span class="b" style="font-size:34px;color:#F3F6FF">ScreenLimit</span></div>' % logo(34))
    h.append('<h1 class="cap" style="left:1120px;top:60px;width:460px;text-align:right">%s</h1>' % t['cap3'])
    h.append(chip(140, 380, '12×', t['c_letgo']))
    h.append(chip(140, 590, '16 s', t['c_pause'], '#F3F6FF', 'rgba(196,181,253,0.5)'))
    h.append(chip(150, 810, '84 m', t['c_scroll']))
    h.append(chip(1260, 300, '22:00', t['c_bed'], '#C4B5FD', 'rgba(196,181,253,0.5)'))
    h.append(chip(1215, 520, '30 min', t['c_focus']))
    h.append(chip(1440, 650, dur(t, 7, 43), t['c_sleep'], '#F3B37A', 'rgba(243,179,122,0.6)', 'rgba(42,28,20,0.94)', '#DCC7B5'))
    h.append(chip(1300, 850, dur(t, 7, 12), t['c_back']))
    # 4-8: one screen each, the orbit running through
    rest = [('cap4', s_doom, -5, (40, 200, t['k4n'], t['k4'], '#6EE7B7', 'rgba(52,211,153,0.55)', None, None)),
            ('cap5', s_pause, 5, (500, 200, t['k5n'], t['k5'], '#C4B5FD', 'rgba(196,181,253,0.55)', None, None)),
            ('cap6', s_blocks, -5, (40, 200, t['k6n'], t['k6'], '#6EE7B7', 'rgba(52,211,153,0.55)', None, None)),
            ('cap7', s_night, 5, (500, 200, dur(t, 7, 43), t['k7'], '#F3B37A', 'rgba(243,179,122,0.6)', 'rgba(42,28,20,0.94)', '#DCC7B5')),
            ('cap8', s_week, -5, None)]
    for i, (cap, scr, rot, ch) in enumerate(rest):
        x0 = 1620 + 540 * i
        h.append('<div style="position:absolute;left:%dpx;top:236px;transform:rotate(%ddeg);transform-origin:50%% 0">%s</div>' % (x0 + 63, rot, phone(scr(t))))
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
            '<div style="position:absolute;left:553px;top:70px;transform:rotate(-8deg) scale(0.74);transform-origin:50%% 0">%s</div>' % phone(s_home(t), native=True)
            + '<div class="col" style="position:absolute;left:64px;top:0;bottom:0;width:430px;justify-content:center;gap:18px">'
              '<div class="row" style="gap:14px">%s<div class="col"><span class="b" style="font-size:58px;line-height:62px;letter-spacing:-1px">ScreenLimit</span>'
              '<span style="font-size:22px;line-height:28px;font-weight:700;color:#34D399;letter-spacing:0.2px">Screen Time Guard</span></div></div>'
              '<span class="b" style="font-size:34px;line-height:40px;letter-spacing:-0.4px;font-weight:700">%s</span></div>' % (logo(48), t['fg'])
            + chip(520, 150, '16 s', '', '#F3F6FF', 'rgba(196,181,253,0.5)').replace('<span class="l"></span>', '')
            + chip(965, 250, '84 m', '').replace('<span class="l"></span>', '')
            + chip(520, 400, dur(t, 7, 12), '').replace('<span class="l"></span>', '')
            + '</div></body></html>')


for lang in ('en', 'nl', 'de', 'fr'):
    open(os.path.join(OUT, 'panorama-%s.html' % lang), 'w').write(panorama(lang))
    open(os.path.join(OUT, 'feature-%s.html' % lang), 'w').write(feature(lang))
print('built', sorted(os.listdir(OUT)))
