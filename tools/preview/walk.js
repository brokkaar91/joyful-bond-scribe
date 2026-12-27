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

  async function walk(name, at, query, f, start = '/today') {
    if (only && !name.includes(only)) return;
    if (part && turn++ % Number(part[2]) !== Number(part[1]) - 1) return;
    const ctx = await b.newContext({ viewport: { width: 380, height: 900 }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.setDefaultTimeout(2500); const errs = [], log = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.clock.install({ time: new Date(at) });
    await p.goto(`${base}${start}?lang=nl&apps=3${query}`); await p.clock.runFor(2500); await p.waitForTimeout(900); await p.clock.runFor(500);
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
      async see(what, yes, not = []) { const t = await me.text(); me.ok(what, [yes].flat().every((r) => r.test(t)) && ![not].flat().some((r) => r.test(t)), t); },
      async open(pkg) { await p.evaluate((x) => window.phone.open(x), pkg); await settle(); },
      async home() { await p.evaluate(() => window.phone.home()); await settle(); },
      async wait(min) { await p.clock.runFor(Math.round(min * 60000)); await settle(); },
      async tap(label, role = 'button') { await p.getByRole(role, { name: label }).last().click().catch((e) => me.ok(`tikken op ${label}`, false, e.message)); await settle(); },
      /** The app's own router, as a link inside the running app. */
      async go(to) { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, to); await settle(); },
      messages: () => p.evaluate(() => Object.values(window.phone.messages).join(' | ')),
      where: () => new URL(p.url()).pathname,
    };
    try { await f(me); } catch (e) { me.ok('liep vast', false, e.message); }
    me.ok('geen foutmeldingen', errs.length === 0, errs.join(' ; '));
    console.log(`\n${name}\n  ${log.join('\n  ')}`); await ctx.close();
  }

  const day = '2026-12-21T'; // a Monday
  await Promise.all([
    walk('Een dag met Instagram', `${day}14:30:00+01:00`, '', async (m) => {
      await m.open(IG); await m.see('je opent Instagram: zoveel heb je nog', [/Nog 18 minuten vandaag/, /Adem even mee\. Dan kies je/]);
      await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.go('/today'); await m.see('het schild is weg', /Nog over vandaag/, /Nog 18 minuten vandaag/);
      await m.wait(0.4); await m.home(); await m.see('een halve minuut gekeken kost een halve minuut', [/Instagram \| 10 achter elkaar, niet na 22:30 \| nog 18 min/, /van de 1u 50m/]);
      await m.open(IG); await m.see('binnen een minuut terug: geen schild', /Nog over vandaag/, /Nog 18 minuten vandaag/);
      await m.wait(3); await m.home(); await m.see('en de tijd liep door', /niet na 22:30 \| nog 15 min/);
      await m.wait(25); await m.see('buiten de app staat hij stil', /niet na 22:30 \| nog 15 min/);
      await m.open(IG); await m.see('later weer openen: het schild vraagt opnieuw', /Nog 15 minuten vandaag/); await m.wait(0.15); await m.tap(/Open voor 10 min/);
      await m.wait(9); const say = await m.messages(); m.ok('een minuut voor het einde: het seintje', /Nog 1 minuut Instagram/.test(say), say);
      await m.see('en nog geen schild', /Nog over vandaag/, /achter elkaar \| Je hebt/);
      await m.wait(1); await m.see('dan komt het groene schild vanzelf', [/10 minuten achter elkaar/, /Je hebt vandaag nog 5 minuten/]);
      const gone = await m.messages(); m.ok('en het seintje is weg', !/Nog 1 minuut/.test(gone), gone);
      await m.wait(0.15); await m.tap(/Nog 5 min/); await m.wait(4.7); await m.see('op: toch nog vijf, maar eerst wachten', [/Je 30 minuten zijn op/, /Toch nog 5 minuten\? Wacht dan eerst een halve minuut/]);
      await m.wait(0.2); m.ok('de knop wacht mee', await m.p.getByRole('button', { name: /Toch nog 5 minuten/ }).last().isDisabled(), 'al te tikken');
      await m.wait(0.4); await m.tap(/Toch nog 5 minuten/); await m.wait(5.1); await m.see('de volgende keer duurt het wachten langer', /Wacht dan eerst 1 minuut/);
      await m.tap(/^Klaar$/); await m.go('/today'); await m.see('Vandaag klopt', /niet na 22:30 \| op/);
    }),
    walk('Op is op', `${day}14:30:00+01:00`, '', async (m) => {
      await m.open(TT); await m.see('TikTok: nog 13 minuten', /Nog 13 minuten vandaag/); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2);
      await m.see('na 10 minuten het schild', [/10 minuten achter elkaar/, /nog 3 minuten/]); await m.wait(0.15); await m.tap(/Nog 3 min/); await m.wait(3.2);
      await m.see('op, en op is op: het bordje', [/Je 20 minuten zijn op/, /Morgen heb je je 20 minuten weer/, /Gesloten/, /tot 06:00/], /Toch nog/);
      await m.tap(/^(Klaar|Iets anders doen)$/); await m.wait(3); await m.open(TT); await m.see('opnieuw openen: nog steeds dicht', /Je 20 minuten zijn op/, [/Toch nog/, /Open voor/]);
      await m.tap(/^Iets anders doen$/); await m.wait(60 * 17); await m.open(TT); await m.see('de volgende ochtend is alles er weer', /Nog 20 minuten vandaag/);
    }),
    walk('Regels met een plus', `${day}14:30:00+01:00`, '&used=0', async (m) => {
      await m.go(`/deal?pkg=${IG}`); await m.see('de afspraak begint klein', [/30 minuten \| per dag, \| hooguit \| 10 \| achter elkaar/, /Regel toevoegen/], [/op is op/, /hooguit \| 5 keer/]);
      await m.tap(/Regel toevoegen/); await m.see('zes regels, elk met waarvoor', [/Welke regel past bij jou/, /Niet voor 09:00/, /Hooguit 5 keer per dag/, /Het schild duurt steeds langer/, /Op is op/, /Dan ga ik/]);
      await m.tap(/Toevoegen: Op is op/); await m.see('op is op staat in de zin', /En \| op is op/);
      await m.tap(/Regel toevoegen/); await m.tap(/Toevoegen: Hooguit 5 keer/); await m.see('en je kiest meteen hoe vaak', [/hooguit \| 5 keer/, /Regel toevoegen/]);
      await m.tap(/Haal weg: En op is op|Haal weg: op is op/); await m.see('het kruisje haalt een regel weg', /5 keer/, /op is op/);
      await m.tap(/Minder minuten/); await m.see('minder minuten', /25 minuten/); await m.tap(/Zo doen we het/); await m.go('/today'); await m.see('Vandaag laat het zien', /Instagram \| 10 achter elkaar, 2 regels \| nog 25 min/);
      await m.open(IG); await m.see('het schild telt de keren', [/Nog 25 minuten vandaag/, /Keer 1 van 5/]);
    }),
    walk('Alle regels tegelijk', `${day}08:50:00+01:00`, '&rules=1&used=0&plans=0', async (m) => {
      await m.open(IG); await m.see('voor negen uur is het dicht', [/Niet voor 09:00/, /Dicht tot 09:00/]); await m.tap(/Iets anders doen/);
      await m.wait(11); await m.open(IG); await m.see('daarna open: keer 1 van 5', [/Nog 30 minuten vandaag/, /Keer 1 van 5/]); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(1); await m.home(); await m.wait(2);
      await m.open(IG); await m.wait(0.15); m.ok('het schild duurt nu langer', await m.p.getByRole('button', { name: /Open voor 10 min/ }).last().isDisabled(), 'al te tikken'); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.home(); await m.wait(2);
      for (const n of [3, 4, 5]) { await m.open(IG); await m.see(`keer ${n}`, new RegExp(`Keer ${n} van 5`)); await m.wait(0.45); await m.tap(/Open voor 10 min/); await m.home(); await m.wait(2); }
      await m.open(IG); await m.see('na vijf keer op slot, met minuten over', [/Je opende hem al 5 keer/, /Gesloten/], /Open voor/);
    }),
    walk('Het moment voor meldingen', `${day}14:30:00+01:00`, '&notif=0', async (m) => {
      await m.see('Vandaag vraagt er niet om', /Nog over vandaag/, /Ja, graag/);
      await m.open(IG); await m.see('het schild vooraf ook niet', /Nog 18 minuten vandaag/, /Volgende keer een seintje/); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2);
      await m.see('de eerste keer dat de tijd om is: een seintje de volgende keer?', [/10 minuten achter elkaar/, /Volgende keer een seintje\?/, /1 minuut voordat je schild terugkomt/, /Nog 8 min/], /Ik \| gebruik/);
      await m.tap(/Ja, graag/); await m.see('Android vraagt het, en het is geregeld', [/Geregeld/, /Nog 8 min/], /Ja, graag/);
      await m.tap(/Nog 8 min/); await m.wait(7.1); const say = await m.messages(); m.ok('en de volgende keer komt het', /Nog 1 minuut Instagram/.test(say), say);
      await m.wait(1.1); await m.see('daarna vraagt het nooit meer', /Je 30 minuten zijn op/, /Volgende keer een seintje/);
    }),
    walk('Geen meldingen willen', `${day}14:30:00+01:00`, '&notif=0&asked=no', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2); await m.tap(/Ja, graag/);
      await m.see('nee bij Android: de zin staat er weer', [/10 minuten achter elkaar/, /Ik \| gebruik/, /Nog 8 min/], /Volgende keer een seintje|Geregeld/);
      await m.tap(/Nog 8 min/); await m.wait(8.2); await m.see('en het begint er niet meer over', /Je 30 minuten zijn op/, /Volgende keer een seintje/);
    }),
    walk('Drie keer langs de vraag', `${day}14:30:00+01:00`, '&notif=0&used=0', async (m) => {
      const seen = []; for (const pkg of [IG, TT, IG, TT]) { await m.open(pkg); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2); seen.push(/Volgende keer een seintje/.test(await m.text())); await m.tap(/^(Klaar|Iets anders doen)$/); await m.home(); }
      m.ok('drie keer gevraagd, en dan is het goed zo', seen.join() === 'true,true,true,false', seen.join());
    }),
    walk('Android toont de vraag niet meer', `${day}14:30:00+01:00`, '&notif=0&asked=never', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(10.2); await m.see('dan vraagt het schild het ook niet', [/10 minuten achter elkaar/, /Ik \| gebruik/], /Volgende keer een seintje/);
    }),
    walk('Het schild gaat weer aan', `${day}14:30:00+01:00`, '&notif=0&detect=0&grant=1&consent=1', async (m) => {
      await m.see('het lampje zegt dat het uit staat', /staat uit/); await m.go('/health'); await m.tap(/Weer aanzetten/); await m.see('weer aan: een seintje als dit nog eens gebeurt?', [/weer beschermd/i, /Een seintje als dit weer gebeurt\?/]);
      await m.tap(/Ja, graag/); await m.see('geregeld', /Geregeld/, /Ja, graag/);
    }),
    walk('Vandaag niet meer en de noodknop', `${day}14:30:00+01:00`, '', async (m) => {
      await m.open(IG); await m.tap(/Vandaag niet meer/); await m.go('/today'); await m.see('dicht tot 06:00', /tot 06:00/);
      await m.open(IG); await m.see('het schild zegt het ook', [/Vandaag niet meer/, /Per ongeluk/]);
      await m.tap(/Per ongeluk/); await m.see('terugzetten: alles is er nog', /Nog 18 minuten vandaag/);
      await m.tap(/Noodopening/); const hold = m.p.getByRole('button', { name: /Houd/ }).last(); await hold.hover(); await m.p.mouse.down(); await m.p.clock.runFor(3400); await m.p.mouse.up(); await m.settle();
      await m.go('/today'); await m.see('ingedrukt houden: open', /Nog over vandaag/, /Noodgeval/);
      await m.wait(9.1); const say = await m.messages(); m.ok('ook dan een seintje', /Nog 1 minuut Instagram/.test(say), say);
      await m.wait(1.1); await m.see('na 10 minuten is het schild terug, en die minuten telden niet', [/Je tijd is om/, /30 minuten/]);
      await m.tap(/Noodopening/); await m.see('de noodknop is op voor vandaag', /vandaag al gebruikt|Morgen/, /Houd/);
      await m.p.keyboard.press('Escape'); await m.settle(); await m.go('/today'); await m.see('er is niets af', /niet na 22:30 \| nog 18 min/);
    }),
    walk('Een vaste tijd maken', `${day}14:30:00+01:00`, '&plans=0', async (m) => {
      await m.tap(/Of op vaste tijden/); await m.see('een nieuwe begint met Studeren', [/Studeren/, /op werkdagen/, /al mijn apps/]);
      await m.tap(/^Werk$/, 'radio'); await m.see('Werk vult de rest in', [/09:00/, /17:00/, /gaan meteen dicht, tot 17:00/]);
      await m.tap(/Zo doen we het/); await m.go('/today'); await m.see('op Vandaag loopt hij', [/Werk/, /Dicht tot 17:00/, /Al je apps\. Bellen en berichten werken gewoon/, /Toch weer openen/]);
      await m.open(TT); await m.see('TikTok: blauw schild met de zin', [/TikTok is nu dicht/, /Dicht tot 17:00/, /al mijn apps/]);
      await m.tap(/Toch weer openen/); await m.see('toch weer openen: de gewone vraag', /Nog 13 minuten vandaag/);
      await m.tap(/Iets anders doen/); await m.go('/today'); await m.see('en Vandaag is weer gewoon', [/Schild omhoog/, /15m/], /Dicht tot/);
      await m.go('/plans'); await m.see('hij staat in de lijst', [/Werk/, /Op werkdagen, 09:00 – 17:00/, /Al mijn apps/]);
      await m.wait(24 * 60 - 60 * 4); await m.open(IG); await m.see('morgen om half elf is hij er weer', [/Werk/, /Dicht tot 17:00/]);
    }),
    walk('Een vaste tijd op slot', `${day}14:30:00+01:00`, '&plans=nowlocked', async (m) => {
      await m.see('Vandaag: op slot, geen knop', [/Studeren/, /Het staat op slot/], /Toch weer openen/);
      await m.open(YT); await m.see('schild met slot, geen weg terug', [/YouTube is nu dicht/, /al mijn apps/, /kan niet/], /Toch weer openen/);
      await m.tap(/Noodopening/); const hold = m.p.getByRole('button', { name: /Houd/ }).last(); await hold.hover(); await m.p.mouse.down(); await m.p.clock.runFor(3400); await m.p.mouse.up(); await m.settle();
      await m.wait(10.2); await m.see('de noodknop geeft 10 minuten, dan is het schild terug', [/Studeren/, /Dicht tot/]);
      await m.tap(/^Klaar$/); await m.go('/plan?id=study'); await m.see('veranderen kan pas daarna', /op slot tot .* Daarna kun je hem veranderen/, [/Zo doen we het/, /Verwijderen/]);
    }),
    walk('Een vaste tijd begint terwijl je in een app zit', `${day}08:55:00+01:00`, '&used=0', async (m) => {
      await m.see('Vandaag kondigt hem aan', /Studeren \|.*09:00/);
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(3.7); const say = await m.messages(); m.ok('om 08:59 het seintje', /Nog 1 minuut Instagram/.test(say), say);
      await m.wait(1.3); await m.see('om 09:00 het blauwe schild', [/Studeren/, /Dicht tot 12:00/]);
      await m.tap(/^Klaar$/); await m.wait(60 * 3); await m.open(IG); await m.see('na 12:00 zijn de andere minuten er nog', /Nog 26 minuten vandaag/);
    }),
    walk('De avond', `${day}22:26:00+01:00`, '', async (m) => {
      await m.open(IG); await m.wait(0.15); await m.tap(/Open voor 10 min/); await m.wait(4.2); await m.see('om 22:30 de maan, ook halverwege', [/Na 22:30 is het dicht/, /Dicht tot 07:00/]);
      await m.tap(/^Klaar$/); await m.open(YT); await m.see('YouTube mag wel laat', /Nog 44 minuten vandaag/); await m.tap(/Iets anders doen/);
      await m.go(`/deal?pkg=${IG}`); await m.tap(/Meer minuten/); await m.see('meer ruimte wacht tot morgen', /Meer ruimte geldt vanaf morgen/);
      await m.tap(/Zo doen we het vanaf morgen/); await m.go('/today'); await m.see('Vandaag zegt het ook', /Vanaf morgen: 40 minuten/);
      await m.wait(60 * 8.6); await m.open(IG); await m.see('de volgende ochtend: 40 minuten', /Nog 40 minuten vandaag/);
    }),
    walk('Schild omhoog', `${day}14:30:00+01:00`, '', async (m) => {
      await m.tap(/Schild omhoog, voor 30m/); await m.see('alles dicht', [/Dicht tot 15:0/, /Schild omlaag/]);
      await m.open(IG); await m.see('blauw schild', [/Schild omhoog/, /Al je apps zijn even dicht/]); await m.tap(/Schild omlaag/); await m.see('schild omlaag: weer de gewone vraag', /Nog 18 minuten vandaag/);
      await m.tap(/Iets anders doen/); await m.go('/today'); await m.see('niets aan de hand', /1u 15m/, /Dicht tot/);
      await m.tap(/Schild omhoog, voor 1u/); await m.tap(/Zet het op slot/); await m.tap(/Ja, op slot/); await m.see('op slot', /Het staat op slot/, /Schild omlaag/);
      await m.open(TT); await m.see('schild zonder weg terug', /even dicht/, /Schild omlaag/); await m.tap(/Iets anders doen/);
      await m.wait(61); await m.open(TT); await m.see('na een uur weer gewoon', /Nog 13 minuten vandaag/);
    }),
    walk('Iemand met de vorige versie', `${day}14:30:00+01:00`, '&old=1&used=0', async (m) => {
      await m.see('ziet één keer wat er nieuw is', [/Nieuw in deze versie/, /Nog over vandaag/]); await m.tap(/Begrepen/); await m.see('en dan niet meer', /Nog over vandaag/, /Nieuw in deze versie/);
      await m.go('/plans'); await m.see('de bedtijd zit nu in de afspraken, het studeren bleef', /Studeren/, /Bedtijd/); await m.go(`/deal?pkg=${IG}`); await m.see('de afspraak lijkt op de oude limiet', [/niet na/, /22:30/, /60 minuten \| per dag/]);
    }),
    walk('Gratis', `${day}14:30:00+01:00`, '&free=1', async (m) => {
      await m.see('één app telt', [/18 min \| van de 30 min/, /Instagram is je gratis app/, /Een schild voor al mijn apps/]);
      await m.open(TT); await m.see('TikTok rust: geen schild', /Nog over vandaag/, /Nog \d+ minuten vandaag/); await m.open(IG); await m.see('Instagram wel', /Nog 18 minuten vandaag/); await m.tap(/Iets anders doen/);
      await m.go('/today'); await m.tap(/Prima zo/); await m.see('het kaartje is weg', /Premium/, /is je gratis app/);
      await m.go('/plans'); await m.see('een vaste tijd noemt je ene app', /Instagram/, /Al mijn apps/);
    }),
    walk('Een nieuwe klant', `${day}14:30:00+01:00`, '&onboarded=0&used=0&free=1', async (m) => {
      const steps = [
        ['welcome', /Je maakt één afspraak per app/, /Wat kost mijn telefoon me/], ['reveal', /4u 10m/, /Wat is dat bij elkaar/], ['years', /Dat is 14,6 jaar/, /Laat zien hoe/],
        ['moves', /Je schild zegt hoeveel je vandaag nog hebt/, /Zet het voor me klaar/], ['apps', /3 aan/, /Doorgaan/], ['deal', /Ik gebruik elke app \| \d+ minuten \| per dag/, /Zo doen we het/],
        ['shield', /Je schild staat aan/, /Doorgaan/], ['widget', /Zet je minuten op je beginscherm/, /Niet nu/], ['done', /Je bent beschermd/, /Doorgaan/],
      ];
      for (const [step, says, button] of steps) { m.ok(`stap ${step}`, m.where() === `/onboarding/${step}`, m.where()); await m.see(`  ${says.source}`, says); await m.tap(button); }
      await m.see('daarna gratis of Premium', [/Al je apps beschermen/, /1 app/, /Bespaar 52%/]); await m.tap(/Doorgaan met de gratis versie/);
      await m.see('en dan Vandaag, met één app', [/van de \d+ min die je afsprak/, /Instagram is je gratis app/]); await m.open(IG); await m.see('het eerste schild', /Nog \d+ minuten vandaag/);
    }, '/onboarding/welcome'),
    walk('Dan ga ik lezen', `${day}14:30:00+01:00`, '&instead=read,walk', async (m) => {
      await m.open(IG); await m.see('één idee, met een klein begin', [/Dan \| ga \| ik \| lezen/, /Ga lezen \| Drie bladzijden is genoeg/], /Ga wandelen/);
      await m.tap(/Een ander idee/); await m.see('de pijltjes geven een ander', /Ga wandelen \| Eén blokje om/, /Ga lezen/); await m.tap(/Ga wandelen/);
      await m.wait(2); await m.open(IG); await m.see('de volgende keer weer een ander, met een ander begin', /Ga lezen \| Tot het einde van je hoofdstuk/); await m.tap(/Ga lezen/);
      await m.go('/week'); await m.see('je maand telt mee', [/2 keer koos je voor iets anders/, /wandelen 1×/, /lezen 1×/]);
      await m.go(`/deal?pkg=${IG}`); await m.tap(/^lezen of wandelen/); await m.tap(/thee zetten/, 'checkbox'); await m.p.getByPlaceholder(/Zelf iets/).fill('Gitaar spelen.'); await m.settle(); await m.tap(/^Toevoegen$/);
      await m.see('er een paar aanvinken, en zelf iets erbij', [/een van mijn 4 dingen/, /gitaar spelen/]); await m.tap(/Zo doen we het/);
      await m.go(`/deal?pkg=${TT}`); await m.see('het lijstje geldt voor al je apps', /een van mijn 4 dingen/);
      await m.tap(/^een van mijn 4 dingen/); await m.p.getByPlaceholder(/Zelf iets/).fill('koken'); await m.settle(); await m.tap(/Zo doen we het/);
      await m.go(`/deal?pkg=${TT}`); await m.see('getypt en niet op de plus getikt telt ook', /een van mijn 5 dingen/);
      await m.wait(60 * 9); await m.open(IG); await m.see('om half twaalf geen wandeling', /Ga (lezen|thee zetten|gitaar spelen|koken)/, /Ga wandelen/);
    }),
    walk('Dan ga ik, met de plus', `${day}14:30:00+01:00`, '', async (m) => {
      await m.go(`/deal?pkg=${IG}`); await m.tap(/Regel toevoegen/); await m.tap(/Toevoegen: Dan ga ik/); await m.see('je kiest er een paar', [/Dan doe ik \| iets anders/, /Vink er een paar aan/]); await m.tap(/^Lezen$|^lezen$/, 'checkbox'); await m.tap(/Zo doen we het/);
      await m.open(IG); await m.see('en het schild zegt het', [/Dan \| ga \| ik \| lezen/, /Ga lezen/]);
    }),
    walk('De vraag op zondag', '2026-12-20T11:00:00+01:00', '&weeks=1&plans=0', async (m) => {
      await m.see('één vraag, over één app', [/Eén vraag over je week/i, /YouTube aan 45 van je 60 minuten genoeg/, /Nee, 60 minuten is goed/]);
      await m.tap(/Ja, 50 minuten/); await m.see('een ja geldt vanaf morgen', [/Vanaf morgen 50 minuten per dag/, /Vanaf morgen: 50 minuten/, /nog 44 min/]);
      await m.go('/week'); await m.see('bij Inzichten is hij ook weg, en staat je maand', [/dagen gelukt/, /noodknop/], /Eén vraag/i);
      await m.wait(24 * 60); await m.go('/today'); await m.see('maandag: 50 minuten, en geen nieuwe vraag', /YouTube/, [/Eén vraag/i, /Vanaf morgen/]); await m.open(YT); await m.see('en het schild weet het', /Nog 50 minuten vandaag/);
    }),
    walk('Vijf weken later, in de testapp', `${day}14:30:00+01:00`, '&days=0&used=0', async (m) => {
      await m.go('/week'); await m.see('op dag één nog geen schildje', /Je eerste schildje komt na je eerste hele dag/);
      await m.go('/more'); await m.tap(/Test: vijf weken later/, 'switch'); await m.go('/week'); await m.see('met de schakelaar een volle maand', [/dagen gelukt/, /Eén vraag/i, /koos je voor iets anders/]);
    }),
    walk('Een website', `${day}14:30:00+01:00`, '', async (m) => {
      await m.go('/settings/sites'); await m.p.getByPlaceholder('reddit.com').fill('reddit.com'); await m.tap(/Website toevoegen/); await m.see('hij staat op de lijst', /reddit\.com \| Altijd/);
      await m.open('com.android.chrome'); await m.p.evaluate(() => window.phone.browse('www.reddit.com')); await m.settle(); await m.see('blauw schild voor de site', [/reddit\.com blijft dicht/, /Noodgeval/]);
      await m.tap(/Iets anders doen/); await m.go('/settings/sites'); await m.tap(/reddit\.com weer openen/); await m.open('com.android.chrome'); await m.p.evaluate(() => window.phone.browse('www.reddit.com')); await m.settle(); await m.see('van de lijst: geen schild', /Een website dichtzetten/, /blijft dicht/);
    }),
  ]);
  await b.close(); srv.close(); console.log(`\n${bad ? `${bad} van de ${n} FOUT` : `alle ${n} goed`}`); process.exit(bad ? 1 : 0);
})();
