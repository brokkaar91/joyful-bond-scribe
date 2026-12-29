/**
 * Walks through the app as someone with a phone would: opens apps, waits, taps the shield, and reads what is on screen.
 * The real watcher, rules, stores and screens run together on the made-up phone (shims/phone.js); the clock is ours.
 *   python3 tools/preview/build.py && NODE_PATH=$(npm root -g) node tools/preview/walk.js "$PREVIEW_DIR/dist" [part of a name, or 1/3]
 */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const DIST = process.argv[2], part = /^(\d)\/(\d)$/.exec(process.argv[3] ?? ''), only = part ? undefined : process.argv[3];
const types = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const IG = 'com.instagram.android', TT = 'com.zhiliaoapp.musically', YT = 'com.google.android.youtube';
let bad = 0, n = 0, turn = 0;

(async () => {
  await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch(), base = `http://localhost:${srv.address().port}`;

  const AT_ONCE = Number(process.env.AT_ONCE ?? 4), line = []; let busy = 0;
  const enter = async () => { if (busy >= AT_ONCE) await new Promise((go) => line.push(go)); else busy++; }, leave = () => { const next = line.shift(); if (next) next(); else busy--; };
  async function walk(name, at, query, f, start = '/today') {
    if (only && !name.includes(only)) return;
    if (part && turn++ % Number(part[2]) !== Number(part[1]) - 1) return;
    await enter();
    try { await once(name, at, query, f, start); } finally { leave(); }
  }
  async function once(name, at, query, f, start) {
    const ctx = await b.newContext({ viewport: { width: 380, height: 900 }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(Number(process.env.PATIENCE ?? 2500)); const errs = [], log = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.clock.install({ time: new Date(at) });
    await p.goto(`${base}${start}?lang=nl&apps=3${query}`, { timeout: 40000 }); await p.clock.runFor(2500); await p.waitForTimeout(900); await p.clock.runFor(500);
    const settle = async () => { await p.waitForTimeout(170); await p.clock.runFor(700); await p.waitForTimeout(170); await p.clock.runFor(300); await p.waitForTimeout(60); };
    const me = {
      p, settle,
      ok(what, yes, got) { n++; if (!yes) { bad++; log.push(`FOUT  ${what}  →  ${String(got).replace(/\s+/g, ' ').slice(0, 420)}`); } else log.push(`goed  ${what}`); },
      text: async () => (await p.evaluate(() => {
        const out = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) if (t.data.trim() && t.parentElement.checkVisibility() && t.parentElement.getBoundingClientRect().width > 0) out.push(t.data);
        return out.join(' | ');
      })).replace(/\u00a0/g, ' '),
      /** What is on screen must match all of these, and none of `not`. */
      async see(what, yes, not = []) { const t = await me.text(), all = [t, t.replace(/ \| /g, ' ')]; const has = (r) => all.some((x) => r.test(x)); if (/NaN|undefined|\[object|Infinity|\bnull\b/.test(t)) me.ok(`${what}: geen kapotte getallen`, false, t); me.ok(what, [yes].flat().every(has) && ![not].flat().some(has), t); },
      async open(pkg) { await p.evaluate((x) => window.phone.open(x), pkg); await settle(); },
      async home() { await p.evaluate(() => window.phone.home()); await settle(); },
      async wait(min) { await p.clock.runFor(Math.round(min * 60000)); await settle(); },
      async tap(label, role = 'button') { await p.getByRole(role, { name: label }).last().click().catch((e) => me.ok(`tikken op ${label}`, false, e.message)); await settle(); },
      /** The app's own router, as a link inside the running app. */
      async go(to) { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, to); await settle(); },
      /** Walks away: the turtle goes with them for a second and a half, and then the phone is home. */
      async leave(label) { await me.tap(label); await p.clock.runFor(1700); await settle(); },
      async hold() { const b2 = p.getByRole('button', { name: /Houd/ }).last(); await b2.hover(); await p.mouse.down(); await p.clock.runFor(3400); await p.mouse.up(); await settle(); },
      mine: async () => Number(/Dat ben jij \| (\d+)/.exec(await me.text())?.[1] ?? NaN),
      messages: () => p.evaluate(() => Object.values(window.phone.messages).join(' | ')),
      where: () => new URL(p.url()).pathname,
    };
    try { await f(me); } catch (e) { me.ok('liep vast', false, e.message); }
    me.ok('geen foutmeldingen', errs.length === 0, errs.join(' ; '));
    console.log(`\n${name}\n  ${log.join('\n  ')}`); await ctx.close();
  }

  const day = '2026-12-21T'; // a Monday
  // 90 minutes together; at half past two 28 of them went to Instagram, 16 to TikTok and 9 to YouTube.
  await Promise.all([
    walk('Een dag met drie apps', `${day}14:30:00+01:00`, '', async (m) => {
      await m.see('Vandaag: één getal voor alles samen', [/Nog over vandaag \| 37 min \| van je 90 minuten samen/, /Instagram \| 28 min/, /TikTok \| 16 min/]);
      await m.open(IG); await m.see('je opent Instagram: jullie halen adem', [/Haal even adem\./, /Nog 37 minuten vandaag/, /Adem in/]);
      m.ok('openen kan nog niet', await m.p.getByRole('button', { name: /Open voor 10 min/ }).last().isDisabled(), 'al te tikken');
      await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.go('/today'); await m.see('het schild is weg', /Nog over vandaag/, /Haal even adem/);
      await m.wait(0.4); await m.home(); await m.see('een halve minuut gekeken kost hooguit een minuut', [/Instagram \| (28|29) min/, /3[67] min \| van je 90/]);
      await m.open(IG); await m.see('binnen een minuut terug: geen schild', /Nog over vandaag/, /Haal even adem/);
      await m.wait(3); await m.home(); await m.see('de tijd liep door', /34 min \| van je 90/);
      await m.wait(25); await m.see('buiten de app staat hij stil', /34 min \| van je 90/);
      await m.open(TT); await m.see('TikTok put uit dezelfde minuten', [/Haal even adem/, /Nog 34 minuten vandaag/]); await m.wait(0.15); await m.tap(/Open voor 10 min/);
      await m.wait(9); const say = await m.messages(); m.ok('een minuut voor het einde: het seintje', /Nog 1 minuut/.test(say), say);
      await m.wait(1); await m.see('dan staat hij er vanzelf voor', [/10 minuten achter elkaar/, /Nog 24 minuten vandaag/, /Kijk even op/]);
      const gone = await m.messages(); m.ok('en het seintje is weg', !/Nog 1 minuut/.test(gone), gone);
      await m.wait(0.15); await m.tap(/Nog 10 min/); await m.wait(10.1); await m.wait(0.15); await m.tap(/Nog 10 min/); await m.wait(10.1); await m.wait(0.15); await m.tap(/Nog 4 min/); await m.wait(4.02);
      await m.see('alles op: toch nog vijf, maar eerst wachten', [/Je 90 minuten zijn op/, /Toch nog 5 minuten\? Wacht dan eerst een halve minuut/]);
      await m.wait(0.6); await m.tap(/Toch nog 5 minuten/); await m.wait(5.1); await m.see('de volgende keer duurt het langer', /Wacht dan eerst 1 minuut/);
      await m.leave(/^Klaar$/); await m.open(YT); await m.see('en YouTube is ook op', /Je 90 minuten zijn op/); await m.leave(/Iets anders doen/);
      await m.go('/today'); await m.see('Vandaag klopt', /Op voor vandaag|Voor vandaag op|Klaar!/);
    }),
    walk('Op, en dan eerst wachten', `${day}14:30:00+01:00`, '&plans=0&left=1', async (m) => {
      const shut = () => m.p.getByRole('button', { name: /Toch nog 5 minuten/ }).last().isDisabled();
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 1 min/); await m.wait(0.98); m.ok('de knop wacht mee', await shut(), 'al te tikken');
      await m.p.clock.runFor(18000); m.ok('na twintig tellen nog', await shut(), 'al te tikken'); await m.p.clock.runFor(14000); await m.settle(); m.ok('na een halve minuut niet meer', !(await shut()), 'nog dicht');
    }),
    walk('Weglopen wint schelpen', `${day}14:30:00+01:00`, '&instead=read,walk', async (m) => {
      await m.go('/race'); const before = await m.mine();
      await m.open(IG); await m.see('één idee, met een klein begin', [/Ga (lezen|wandelen)/], /Iets anders doen/);
      const first = /Ga lezen/.test(await m.text()) ? 'lezen' : 'wandelen', second = first === 'lezen' ? 'wandelen' : 'lezen';
      await m.tap(/Een ander idee/); await m.see('de pijltjes geven een ander', new RegExp(`Ga ${second}`), new RegExp(`Ga ${first}`));
      await m.p.getByRole('button', { name: new RegExp(`Ga ${second}`) }).last().click(); await m.p.waitForTimeout(120); await m.p.clock.runFor(500);
      await m.see('de schildpad gaat mee, en je krijgt schelpen', [/Veel leesplezier!|Lekker wandelen!/, /\+5/]);
      await m.p.clock.runFor(1500); await m.settle(); await m.go('/race'); const after = await m.mine(); m.ok('vijf schelpen erbij in de race', after === before + 5, `${before} → ${after}`);
      await m.go('/week'); await m.see('je maand telt mee', /\d+ keer koos je voor iets anders/);
      await m.wait(3); await m.open(IG); await m.see('de volgende keer weer een ander', new RegExp(`Ga ${first}`)); await m.leave(new RegExp(`Ga ${first}`));
    }),
    walk('Stoppen als de tijd om is telt ook', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.go('/race'); const before = await m.mine(); await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.1);
      await m.see('na tien minuten staat hij ervoor', /10 minuten achter elkaar/); await m.p.getByRole('button', { name: /^Klaar$/ }).last().click(); await m.p.waitForTimeout(120); await m.p.clock.runFor(500); await m.see('stoppen: vijf schelpen', /\+5/);
      await m.p.clock.runFor(1500); await m.settle(); await m.go('/race'); const after = await m.mine(); m.ok('en ze staan ook in de race', after === before + 5, `${before} → ${after}`);
    }),
    walk('Op is op, en één app krijgt minder', `${day}14:30:00+01:00`, '&own=20&plans=0', async (m) => {
      await m.see('TikTok heeft een eigen limiet', /TikTok \| 16 van 20 min/);
      await m.open(TT); await m.see('nog 4 van zijn 20', [/Haal even adem/, /Nog 4 minuten vandaag/]); await m.wait(0.15); await m.tap(/Open voor 4 min/); await m.wait(4.2);
      await m.see('zijn eigen minuten zijn op: het bordje', [/Je 20 minuten TikTok zijn op/, /Dicht \| tot 06:00/], /Toch nog/); await m.leave(/^Klaar$/);
      await m.wait(2); await m.open(IG); await m.see('Instagram mag nog', /Haal even adem/); await m.leave(/Iets anders doen/);
      await m.open(TT); await m.see('TikTok blijft dicht', /Je 20 minuten TikTok zijn op/, /Open voor/); await m.leave(/Iets anders doen/);
      await m.wait(60 * 17); await m.open(TT); await m.see('de volgende ochtend is alles er weer', /Nog 20 minuten vandaag/);
    }),
    walk('Hoe vaak', `${day}14:30:00+01:00`, '&rules=1&used=0&plans=0', async (m) => {
      for (let n = 1; n <= 8; n++) { await m.open(n % 2 ? IG : YT); if (n === 1 || n === 8) await m.see(`keer ${n}, van alle apps samen`, new RegExp(`Keer ${n} van 8 vandaag`)); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.home(); await m.wait(2); }
      await m.open(IG); await m.see('na acht keer dicht, met minuten over', [/Je opende je apps al 8 keer/, /Dicht/], /Open voor/);
    }),
    walk('Regels met een plus', `${day}14:30:00+01:00`, '&used=0&plans=0', async (m) => {
      await m.go('/deal'); await m.see('de afspraak is één zin', /Ik gebruik mijn 3 apps samen 90 minuten per dag, hooguit 10 minuten achter elkaar, dicht van 22:30 tot 07:00/);
      await m.tap(/\+ Regel toevoegen/); await m.see('elke regel met zijn vraag', [/Kies wat bij je past/, /Welke app\?/, /Hoe vaak\?/, /Hoe streng\?/, /En dan\?/], /Wanneer\?/);
      await m.tap(/Hoe streng\?/); await m.wait(0.02); await m.see('Op is op, met uitleg', /blijven ze dicht tot morgen/); await m.tap(/Deze regel toevoegen/); await m.see('het staat in de zin', [/tot 07:00 \. Op is op \./, /Afgesproken/]);
      await m.tap(/^Op is op/); await m.tap(/Deze regel weghalen/); await m.see('en net zo makkelijk weer weg', /mijn 3 apps/, /07:00 \. Op is op/);
      await m.tap(/90 minuten\. Tik/); await m.see('tik op een woord', /Samen per dag/); await m.tap(/^Minder$/); await m.see('een stap minder', /75 minuten/); await m.tap(/Afgesproken!/); await m.see('strenger geldt meteen', /samen 75 minuten per dag/);
      await m.go('/today'); await m.see('en Vandaag weet het', /75 min/);
    }),
    walk('Meer ruimte wacht tot morgen', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.go('/deal'); await m.tap(/90 minuten\. Tik/); await m.tap(/^Meer$/); await m.see('meer begint morgen', [/2u/, /meer ruimte begint morgen/i]); await m.tap(/Afgesproken, vanaf morgen/);
      await m.see('de zin is nieuw', [/samen 2u per dag/, /Afgesproken, vanaf morgen!/]); await m.wait(0.05); await m.see('en vandaag blijft het oude', /Dit geldt vanaf morgen\. Vandaag blijft het: samen 90 minuten/);
      await m.go('/today'); await m.see('vandaag nog 37', /37 min/); await m.wait(60 * 16.6); await m.open(IG); await m.see('morgen twee uur', /Nog 2u vandaag|Nog 120 minuten vandaag/);
    }),
    walk('Het moment voor meldingen', `${day}14:30:00+01:00`, '&notif=0', async (m) => {
      await m.see('Vandaag vraagt er niet om', /Nog over vandaag/, /Ja, graag/);
      await m.open(IG); await m.see('het schild vooraf ook niet', /Haal even adem/, /Volgende keer een seintje/); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2);
      await m.see('de eerste keer dat de tijd om is: een seintje de volgende keer?', [/10 minuten achter elkaar/, /Volgende keer een seintje\?/, /Nog 10 min/]);
      await m.tap(/Ja, graag/); await m.see('Android vraagt het, en het is geregeld', [/Geregeld/, /Nog 10 min/], /Ja, graag/);
      await m.tap(/Nog 10 min/); await m.wait(9.1); const say = await m.messages(); m.ok('en de volgende keer komt het', /Nog 1 minuut/.test(say), say);
      await m.wait(1.1); await m.see('daarna vraagt het nooit meer', /10 minuten achter elkaar/, /Volgende keer een seintje/);
    }),
    walk('Android toont de vraag niet meer', `${day}14:30:00+01:00`, '&notif=0&asked=never', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2); await m.see('dan vraagt het schild het ook niet', /10 minuten achter elkaar/, /Volgende keer een seintje/);
    }),
    walk('Het schild gaat weer aan', `${day}14:30:00+01:00`, '&notif=0&detect=0&grant=1&consent=1', async (m) => {
      await m.see('de schildpad roept om hulp', [/Staat uit/, /Help!/]); await m.go('/health'); await m.tap(/Weer aanzetten/); await m.see('weer aan: een seintje als dit nog eens gebeurt?', /Een seintje als dit weer gebeurt\?/);
      await m.tap(/Ja, graag/); await m.see('geregeld', /Geregeld/, /Ja, graag/);
    }),
    walk('Vandaag niet meer en de noodknop', `${day}14:30:00+01:00`, '', async (m) => {
      await m.open(IG); await m.tap(/Vandaag niet meer/); await m.go('/today'); await m.see('Instagram is dicht, de rest niet', [/Instagram \| .*dicht/, /TikTok \| 16 min/]);
      await m.open(IG); await m.see('hij slaapt', [/Klaar voor vandaag|Vandaag niet meer/, /Per ongeluk/]);
      await m.tap(/Per ongeluk/); await m.see('terugzetten: alles is er nog', /Nog 37 minuten vandaag/);
      await m.tap(/Noodopening/); await m.hold();
      await m.go('/today'); await m.see('ingedrukt houden: open', /Nog over vandaag/, /Noodgeval/);
      await m.wait(10.1); await m.see('na 10 minuten is het schild terug', [/Je tijd is om/, /Nog 37 minuten vandaag/]);
      await m.tap(/Noodopening/); await m.see('de noodknop is op voor vandaag', /vandaag al gebruikt|Morgen/, /Houd ingedrukt/);
      await m.p.keyboard.press('Escape'); await m.settle(); await m.go('/today'); await m.see('en er is niets af', /37 min \| van je 90/);
    }),
    walk('Een vaste tijd maken', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.go('/plan'); await m.see('een nieuwe is een zin', [/op werkdagen/, /al mijn apps/]);
      await m.tap(/^Werk$/, 'radio'); await m.see('Werk vult de rest in', [/09:00/, /17:00/, /gaan meteen dicht, tot 17:00/]);
      await m.tap(/Zo doen we het/); await m.go('/today'); await m.see('op Vandaag loopt hij', [/Werk/, /17:00/]);
      await m.open(TT); await m.see('TikTok: hij houdt de wacht, met de zin', [/Werk/, /Dicht tot 17:00/, /al mijn apps/]);
      await m.tap(/Toch weer openen/); await m.see('toch weer openen: de gewone vraag', /Nog 37 minuten vandaag/); await m.leave(/Iets anders doen/);
      await m.go('/today'); await m.see('en Vandaag is weer gewoon', /Nog over vandaag/, /Dicht tot 17:00/);
      await m.go('/plans'); await m.see('hij staat in de lijst', [/Werk/, /Op werkdagen, 09:00 – 17:00/, /Al mijn apps/]);
      await m.wait(24 * 60 - 60 * 4); await m.open(IG); await m.see('morgen om half elf is hij er weer', [/Werk/, /Dicht tot 17:00/]);
    }),
    walk('Een vaste tijd op slot', `${day}14:30:00+01:00`, '&plans=nowlocked', async (m) => {
      await m.open(YT); await m.see('schild met slot, geen weg terug', [/Studeren/, /Dicht tot/, /kan niet/], /Toch weer openen/);
      await m.tap(/Noodopening/); await m.hold(); await m.wait(10.2); await m.see('de noodknop geeft 10 minuten, dan is het schild terug', [/Studeren/, /Dicht tot/]);
      await m.leave(/^(Klaar|Iets anders doen)$/); await m.go('/plan?id=study'); await m.see('veranderen kan pas daarna', /op slot tot .* Daarna kun je hem veranderen/, [/Zo doen we het/, /Verwijderen/]);
    }),
    walk('Een vaste tijd begint terwijl je in een app zit', `${day}08:55:00+01:00`, '&used=0', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(3.7); const say = await m.messages(); m.ok('om 08:59 het seintje', /Nog 1 minuut/.test(say), say);
      await m.wait(1.3); await m.see('om 09:00 het schild', [/Studeren/, /Dicht tot 12:00/]);
      await m.leave(/^Klaar$/); await m.wait(60 * 3); await m.open(IG); await m.see('na 12:00 zijn de andere minuten er nog', /Nog 86 minuten vandaag/);
    }),
    walk('De avond', `${day}22:26:00+01:00`, '', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(4.2); await m.see('om 22:30 slaapt hij, ook halverwege', [/Welterusten/, /Dicht tot 07:00/, /Je apps slapen ook/]);
      await m.leave(/^Klaar$/); await m.go('/today'); await m.see('Vandaag slaapt mee', [/Welterusten/, /07:00/]);
      await m.wait(60 * 8.7); await m.open(YT); await m.see('om zeven uur is alles er weer', /Nog 90 minuten vandaag/);
    }),
    walk('Schild omhoog', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.tap(/^Schild omhoog$/); await m.see('hoelang, met de schelpen erbij', [/Hoelang\?/, /15m \| \+7/, /1u \| \+30/]); await m.tap(/^15m$/, 'radio'); await m.tap(/Schild 15m omhoog/);
      await m.see('alles dicht', /14:4[5-6]/); await m.open(IG); await m.see('hij houdt de wacht', [/Schild omhoog/, /Al je apps zijn even dicht/, /Dicht tot 14:4/]);
      await m.tap(/Schild omlaag/); await m.see('schild omlaag: weer de gewone vraag', /Nog 37 minuten vandaag/); await m.leave(/Iets anders doen/);
      await m.go('/today'); await m.tap(/^Schild omhoog$/); await m.tap(/^1u$/, 'radio'); await m.tap(/Zet het op slot/, 'switch'); await m.tap(/Schild 1u omhoog/); if (/Ja, op slot/.test(await m.text())) await m.tap(/Ja, op slot/);
      await m.open(TT); await m.see('op slot: geen weg terug', /even dicht/, /Schild omlaag/); await m.leave(/Iets anders doen/);
      await m.wait(61); await m.open(TT); await m.see('na een uur weer gewoon', /Nog 37 minuten vandaag/); await m.leave(/Iets anders doen/);
      await m.go('/today'); await m.see('en de opdracht is gelukt', /Schild (15|30) minuten omhoog/);
    }),
    // The made-up phone is on these apps for two hours every day: that fits in three.
    walk('De volgende ochtend', `${day}14:30:00+01:00`, '&plans=0&instead=read&agree=180', async (m) => {
      await m.see('33 dagen op rij', /33 dagen/); await m.open(IG); await m.leave(/Ga lezen/); await m.home();
      await m.wait(60 * 17.5); await m.go('/deal'); await m.go('/today'); await m.wait(0.05);
      await m.see('hij vertelt hoe het ging', [/Gisteren is gelukt!/, /Aan je afspraak gehouden \| \+50/, /Iets anders gedaan \| \+5/, /34 dagen op rij/]);
      await m.tap(/^(Op naar vandaag|Nieuw schild aandoen|Naar vandaag)/); await m.see('en dan de nieuwe dag', [/34 dagen/, /3u|180 min/], /Gisteren is gelukt/);
    }),
    walk('Een dag die uit de hand liep', `${day}14:30:00+01:00`, '&plans=0&agree=60&used=0', async (m) => {
      await m.wait(60 * 17.5); await m.go('/deal'); await m.go('/today'); await m.wait(0.05);
      await m.see('een reserveschild vangt het op, zonder verwijt', /Je reserveschild ving het op/); await m.tap(/^Op naar vandaag/); await m.see('en de rij blijft staan', /33 dagen/, /Je reserveschild/);
    }),
    walk('Iemand met losse limieten', `${day}14:30:00+01:00`, '&old=1&used=0', async (m) => {
      await m.see('ziet één keer wat er nieuw is', [/Hoi! Ik ben je schildpad/, /Nog over vandaag/]); await m.tap(/^Kom op$/); await m.see('en dan niet meer', /Nog over vandaag/, /Hoi! Ik ben je schildpad/);
      await m.go('/plans'); await m.see('de bedtijd zit nu in de afspraak, het studeren bleef', /Studeren/, /Bedtijd/); await m.go('/deal'); await m.see('de afspraak telt de oude limieten op', [/mijn 3 apps samen 2u 30m per dag/, /22:30/]);
    }),
    walk('Iemand met een afspraak per app', `${day}14:30:00+01:00`, '&old=2', async (m) => {
      await m.go('/deal'); await m.see('wordt één afspraak', /mijn 3 apps samen (\d+ minuten|\du)/);
    }),
    walk('Een oude dag met een getal te weinig', `${day}14:30:00+01:00`, '&old=2&broken=1', async (m) => {
      await m.see('Vandaag blijft kloppen', /Nog over vandaag/); await m.open(IG); await m.see('en het schild ook', /Haal even adem/); await m.leave(/Iets anders doen/); await m.go('/week'); await m.see('en Week', /Tijd terug/);
    }),
    walk('Gratis', `${day}14:30:00+01:00`, '&free=1', async (m) => {
      await m.see('één app telt', [/van je 90 minuten/, /Instagram is je gratis app/, /Bewaak al mijn apps/]);
      await m.open(TT); await m.see('TikTok rust: geen schild', /Nog over vandaag/, /Haal even adem/); await m.open(IG); await m.see('Instagram wel', /Haal even adem/); await m.leave(/Iets anders doen/);
      await m.go('/today'); await m.tap(/Prima zo/); await m.see('het kaartje is weg', /Nog over vandaag/, /is je gratis app/);
      await m.go('/plans'); await m.see('een vaste tijd noemt je ene app', /Instagram/, /Al mijn apps/);
    }),
    walk('Een nieuwe klant', `${day}14:30:00+01:00`, '&onboarded=0&used=0&free=1', async (m) => {
      const steps = [
        ['welcome', /Pak je leven terug/, /Kom op/], ['reveal', /per dag op je telefoon/, /Wat is dat bij elkaar/], ['years', /Dat is \d+,\d jaar/, /Laat zien hoe/],
        ['moves', /Zo speel je het/, /Mijn apps kiezen/], ['apps', /3 aan/, /Doorgaan/], ['deal', /Maak een afspraak met je schildpad/, /Afgesproken!/],
        ['shield', /Maak zijn schild vol|Zijn schild is vol/, /Doorgaan|Kom op|Verder/], ['widget', /Hij kan op je beginscherm wonen/, /Niet nu/], ['done', /Hoe heet hij/, /We gaan beginnen/],
      ];
      for (const [step, says, button] of steps) { m.ok(`stap ${step}`, m.where() === `/onboarding/${step}`, m.where()); await m.see(`  ${says.source}`, says); if (step === 'done') await m.tap(/^Sushi$/, 'radio'); await m.tap(button); }
      await m.see('daarna gratis of Premium, met de prijs bij de knop', [/Een bewaker voor al je apps/, /Vandaag \| Niets/, /€39,99, één keer per jaar/]); await m.tap(/Doorgaan met de gratis versie/);
      await m.see('en dan Vandaag, met één app', [/van je \d+ minuten/, /Instagram is je gratis app/]); await m.open(IG); await m.see('het eerste schild', /Haal even adem/); await m.leave(/Ga |Iets anders doen/);
      await m.go('/race'); await m.see('en Sushi doet mee met de race', /Sushi \| Dat ben jij \| 5/);
    }, '/onboarding/welcome'),
    walk('Eigen ideeën', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.go('/deal'); await m.tap(/\+ Regel toevoegen/); await m.tap(/En dan\?/); await m.wait(0.02); await m.tap(/^lezen$/, 'checkbox'); await m.p.getByPlaceholder(/Iets van jezelf/).fill('Gitaar spelen.'); await m.settle(); await m.tap(/Afgesproken!|Deze regel toevoegen/);
      await m.see('getypt en niet op de plus getikt telt ook', /Dan ga ik (lezen of gitaar spelen|gitaar spelen of lezen)/);
      await m.open(IG); await m.see('en het schild geeft het', /Ga (lezen|gitaar spelen)/);
    }),
    walk('De vraag op zondag', '2026-12-20T11:00:00+01:00', '&plans=0&agree=120&used=0', async (m) => {
      const t = await m.text(); m.ok('één vraag over je week', /Eén vraag over je week/i.test(t), t);
      await m.tap(/^(Ja|Nee|Dat klopt|Past)/); await m.see('beantwoord is beantwoord', /Vanaf morgen|Afgesproken|blijft/i); await m.go('/deal'); await m.go('/today'); await m.see('en dan is hij weg', /Nog over vandaag/, /Eén vraag over je week/i);
    }),
    walk('Vijf weken later, in de testapp', `${day}14:30:00+01:00`, '&days=0&used=0&game=0', async (m) => {
      await m.go('/week'); await m.see('op dag één nog geen schildje', /Je eerste schildje komt (morgen|na)/);
      await m.go('/more'); await m.tap(/Test: vijf weken later/, 'switch'); await m.go('/week'); await m.see('met de schakelaar een volle maand', [/dagen gelukt/, /koos je voor iets anders/]); await m.go('/race'); await m.see('en een race met prijzen', [/Rang \d+ van 10/, /Eerdere races/]);
    }),
    walk('Een website', `${day}14:30:00+01:00`, '', async (m) => {
      await m.go('/settings/sites'); await m.p.getByPlaceholder('reddit.com').fill('reddit.com'); await m.tap(/Website toevoegen/); await m.see('hij staat op de lijst', /reddit\.com \| De hele dag dicht/);
      await m.open('com.android.chrome'); await m.p.evaluate(() => window.phone.browse('www.reddit.com')); await m.settle(); await m.see('schild voor de site', [/reddit\.com/, /Haal even adem/, /Noodgeval/]);
      await m.leave(/Iets anders doen/); await m.go('/settings/sites'); await m.tap(/reddit\.com weer openen/); await m.open('com.android.chrome'); await m.p.evaluate(() => window.phone.browse('www.reddit.com')); await m.settle(); await m.see('van de lijst: geen schild', /Een website dichtzetten/, /Haal even adem/);
    }),
    walk('Alles verwijderen', `${day}14:30:00+01:00`, '&name=Flash&skin=coral', async (m) => {
      await m.go('/more'); await m.tap(/Alles verwijderen/); await m.settle(); const t = await m.text(); m.ok('weer bij het begin', /Pak je leven terug|Alles verwijderen/.test(t), t);
    }),
  ]);
  await b.close(); srv.close(); console.log(`\n${bad ? `${bad} van de ${n} FOUT` : `alle ${n} goed`}`); process.exit(bad ? 1 : 0);
})();
