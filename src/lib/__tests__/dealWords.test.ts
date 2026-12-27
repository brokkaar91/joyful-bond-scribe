import { DEMOS, demoMoment } from '@/deal/demo';
import { leftText, lineText, minutesLeft, planSentence, planWhen, sentence, shieldFor, shortDeal, wholeDeal } from '@/deal/words';
import { setLanguage } from '@/i18n';

import type { Deal } from '../deal';
import { insteadInSentence } from '../instead';
import type { Plan } from '../plan';

/** Numbers and their unit are kept together with a hard space. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const deal: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
const NOW = new Date(2027, 0, 14, 14, 0);
const sentenceText = (app: string, d: Deal) => lineText(sentence(app, d));
beforeEach(() => setLanguage('nl'));
afterAll(() => setLanguage('en'));

describe('the sentence', () => {
  it('reads as one, whatever was chosen', () => {
    expect(sentenceText('Instagram', deal)).toBe('Ik open Instagram 3 keer per dag, 10 minuten per keer, niet na 22:30. En op is op.');
    expect(sentenceText('Instagram', { ...deal, lock: false, from: null })).toBe('Ik open Instagram 3 keer per dag, 10 minuten per keer, ook ’s avonds laat. Daarna mag er 1 bij.');
    expect(sentenceText('Instagram', { ...deal, times: null })).toBe('Ik open Instagram zo vaak ik wil, 10 minuten per keer, niet na 22:30.');
    expect(sentenceText('Instagram', { ...deal, times: 0 })).toBe('Ik open Instagram niet meer.');
    setLanguage('en');
    expect(sentenceText('Instagram', { ...deal, times: 1 })).toBe('I open Instagram once a day, 10 minutes at a time, not after 22:30. After that, it stays closed.');
    expect(sentenceText('Instagram', { ...deal, times: 0 })).toBe('I don’t open Instagram anymore.');
  });

  it('ends with what they do instead, once they said so; to change it, always', () => {
    const with1 = (d: Deal, list: string[]) => lineText(sentence('Instagram', d, insteadInSentence(list)));
    expect(with1(deal, ['read'])).toBe('Ik open Instagram 3 keer per dag, 10 minuten per keer, niet na 22:30. En op is op. Dan ga ik lezen.');
    expect(with1({ ...deal, times: null }, ['read'])).toBe('Ik open Instagram zo vaak ik wil, 10 minuten per keer, niet na 22:30. Daarna ga ik lezen.');
    expect(with1({ ...deal, times: 0 }, ['read'])).toBe('Ik open Instagram niet meer. Ik ga liever lezen.');
    expect(with1(deal, [])).toMatch(/En op is op\. Dan doe ik iets anders\.$/);
    expect(with1(deal, ['read', 'walk'])).toMatch(/Dan ga ik lezen of wandelen\.$/);
    expect(with1(deal, ['read', 'walk', 'own:gitaar spelen'])).toMatch(/Dan doe ik een van mijn 3 dingen\.$/);
    setLanguage('en');
    expect(with1(deal, ['own:play the guitar'])).toMatch(/After that, it stays closed\. Then I’ll play the guitar\.$/);
  });

  it('has one word per line to tap, and a full stop right behind it', () => {
    const lines = sentence('Instagram', deal);
    expect(lines.map((parts) => parts.map((x) => (x.word ? `[${x.word}: ${x.text}]` : x.text)).join(' '))).toEqual([
      'Ik open Instagram',
      '[times: 3 keer] per dag,',
      '[minutes: 10 minuten] per keer,',
      'niet na [from: 22:30] .',
      'En [lock: op is op] .',
    ]);
  });

  it('fits in a few words on Today', () => {
    expect(plain(shortDeal(deal))).toBe('10 min, niet na 22:30');
    expect(plain(shortDeal({ ...deal, from: null }))).toBe('10 min per keer');
    expect(plain(wholeDeal(deal))).toBe('3 keer, 10 min, niet na 22:30');
    expect(shortDeal({ ...deal, times: 0 })).toBe('blijft dicht');
  });
});

describe('what is left, on Today', () => {
  const record = { used: 1, extra: false, until: 0, times: 3 };
  const say = (state: Parameters<typeof leftText>[0]['state'], over: Partial<typeof record> = {}, d = deal) => plain(leftText({ deal: d, record: { ...record, ...over }, state }, NOW.getTime()));
  it('counts turns, or minutes while one runs', () => {
    expect(say({ kind: 'ask', turn: 2, left: 1 })).toBe('nog 2 keer');
    expect(say({ kind: 'open', why: 'turn', until: NOW.getTime() + 5.2 * 60_000 })).toBe('nog 6 min');
    expect(say({ kind: 'closed', why: 'used', until: 1 }, { used: 3 })).toBe('op');
    expect(say({ kind: 'closed', why: 'late', until: new Date(2027, 0, 15, 7).getTime() })).toBe('tot 07:00');
    expect(say({ kind: 'closed', why: 'never', until: null })).toBe('dicht');
    expect(say({ kind: 'ask', turn: 4, left: null }, {}, { ...deal, times: null })).toBe('onbeperkt');
  });
  it('does not count a look', () => {
    expect(say({ kind: 'open', why: 'look', until: NOW.getTime() + 60_000 })).toBe('nog 2 keer');
  });
  it('adds up what is left to minutes', () => {
    const row = (d: Deal, used: number) => ({ deal: d, record: { ...record, used }, state: { kind: 'ask' as const, turn: 1, left: 1 } });
    expect(plain(minutesLeft([row(deal, 1), row({ ...deal, times: 4, minutes: 15 }, 1)]))).toBe('1u 5m');
  });
});

describe('the shield', () => {
  const at = (key: (typeof DEMOS)[number]['key']) => shieldFor('Instagram', demoMoment(key, NOW), DEMOS.find((d) => d.key === key)?.over === true, NOW.getTime());
  it('has one color per kind of moment, and names the word it is about', () => {
    expect(DEMOS.map(({ key }) => [key, at(key).tone, at(key).mark, at(key).word])).toEqual([
      ['ask', 'violet', 'breathe', 'times'],
      ['last', 'violet', 'breathe', 'times'],
      ['overFirst', 'green', 'breathe', 'minutes'],
      ['over', 'green', 'breathe', 'minutes'],
      ['overLast', 'green', 'sign', 'times'],
      ['used', 'violet', 'sign', 'lock'],
      ['extra', 'violet', 'breathe', 'lock'],
      ['late', 'blue', 'moon', 'from'],
      ['plan', 'blue', 'pause', null],
      ['quiet', 'blue', 'pause', null],
      ['done', 'blue', 'sign', null],
      ['never', 'violet', 'lock', 'times'],
      ['often', 'violet', 'breathe', 'times'],
    ]);
  });

  it('says in plain words what is going on', () => {
    expect([at('ask').title, at('ask').sub]).toEqual(['Keer 2 van 3', 'Daarna heb je er nog 1. Binnen een minuut weer weg? Dan telt het niet.']);
    expect([at('plan').title, at('plan').caption, at('plan').plan?.label]).toEqual(['Studeren', 'Dicht tot 12:00', 'Studeren']);
    expect([at('over').title, at('over').sub]).toEqual(['Je 10 minuten zijn om', 'Je hebt nog 2 keer over vandaag.']);
    expect([at('used').title, at('used').sub]).toEqual(['Op is op', 'Morgen heb je weer 3 keer.']);
    expect([at('late').title, at('late').caption]).toEqual(['Na 22:30 is het dicht', 'Dicht tot 07:00']);
  });

  it('does not call the emergency minutes a turn', () => {
    const moment = demoMoment('over', NOW);
    expect(shieldFor('Instagram', { ...moment, record: { until: 0 } }, true, NOW.getTime()).title).toBe('Je tijd is om');
  });
});

describe('the sentence of a set time', () => {
  const plan: Plan = { id: 'p', label: 'Studeren', days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 12, packages: ['*'], unbreakable: false, enabled: true };
  const read = (over: Partial<Plan> = {}) => lineText(planSentence({ ...plan, ...over }, { ig: 'Instagram', tt: 'TikTok' }));
  it('reads as one, whatever was chosen', () => {
    expect(read()).toBe('Studeren: op werkdagen van 09:00 tot 12:00 blijven al mijn apps dicht. Eerder stoppen mag.');
    expect(read({ packages: ['ig'], days: [0], unbreakable: true })).toBe('Studeren: op zondag van 09:00 tot 12:00 blijft Instagram dicht. Eerder stoppen kan niet.');
    setLanguage('en');
    expect(read({ label: 'Study', packages: ['ig', 'tt'] })).toBe('Study: on weekdays from 09:00 to 12:00 Instagram and TikTok stay closed. Stopping early is okay.');
  });
  it('has both hours as one choice', () => {
    expect(planSentence(plan, {}).flat().filter((x) => x.word).map((x) => x.word)).toEqual(['name', 'days', 'hours', 'hours', 'apps', 'lock']);
  });
  it('fits on one line in the list', () => {
    expect(planWhen(plan)).toBe('Op werkdagen, 09:00 – 12:00');
  });
});
