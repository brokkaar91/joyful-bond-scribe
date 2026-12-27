import { DEMOS, demoMoment } from '@/deal/demo';
import { allLeft, isAdded, leftText, lineText, planSentence, planWhen, sentence, shieldFor, shortDeal, wholeDeal } from '@/deal/words';
import { setLanguage } from '@/i18n';

import { FIRST_DEAL, NOTHING_YET, type Deal, type DealMoment } from '../deal';
import { insteadInSentence } from '../instead';
import type { Plan } from '../plan';

/** Numbers and their unit are kept together with a hard space. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const deal: Deal = FIRST_DEAL;
const all: Deal = { ...deal, early: 9, times: 5, longer: true, lock: true };
const NOW = new Date(2027, 0, 14, 14, 0);
const MIN = 60_000;
const sentenceText = (app: string, d: Deal) => lineText(sentence(app, d));
beforeEach(() => setLanguage('nl'));
afterAll(() => setLanguage('en'));

describe('the sentence', () => {
  it('reads as one, whatever was chosen', () => {
    expect(sentenceText('Instagram', { ...deal, from: null })).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar.');
    expect(sentenceText('Instagram', deal)).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar, niet na 22:30.');
    expect(sentenceText('Instagram', all)).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar, niet na 22:30, niet voor 09:00, hooguit 5 keer, het schild duurt steeds langer. En op is op.');
    expect(sentenceText('Instagram', { ...deal, day: null })).toBe('Ik gebruik Instagram zo lang ik wil, hooguit 10 achter elkaar, niet na 22:30.');
    expect(sentenceText('Instagram', { ...all, day: 0 })).toBe('Ik gebruik Instagram niet meer.');
    setLanguage('en');
    expect(sentenceText('Instagram', { ...deal, lock: true })).toBe('I use Instagram 30 minutes a day, at most 10 in one go, not after 22:30. After that, it stays closed.');
    expect(sentenceText('Instagram', { ...deal, day: 0 })).toBe('I don’t use Instagram anymore.');
  });

  it('says nothing about "used up" when nothing can be', () => {
    const open: Deal = { ...deal, day: null, from: null, lock: true };
    expect(sentenceText('Instagram', open)).toBe('Ik gebruik Instagram zo lang ik wil, hooguit 10 achter elkaar.');
    expect(shortDeal(open)).toBe('10 achter elkaar');
    // With a number of times it can.
    expect(sentenceText('Instagram', { ...open, times: 5 })).toMatch(/hooguit 5 keer\. En op is op\.$/);
  });

  it('ends with what they do instead, once they added that', () => {
    const with1 = (d: Deal, list: string[]) => lineText(sentence('Instagram', d, { instead: insteadInSentence(list) }));
    expect(with1(deal, ['read'])).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar, niet na 22:30. Dan ga ik lezen.');
    expect(with1({ ...deal, day: 0 }, ['read'])).toBe('Ik gebruik Instagram niet meer. Dan ga ik lezen.');
    expect(with1({ ...deal, lock: true }, ['read', 'walk'])).toMatch(/En op is op\. Dan ga ik lezen of wandelen\.$/);
    expect(with1(deal, ['read', 'walk', 'own:gitaar spelen'])).toMatch(/Dan doe ik een van mijn 3 dingen\.$/);
  });

  it('has one word per line to tap, and only what was added can go', () => {
    const lines = sentence('Instagram', all);
    expect(lines.map((parts) => parts.map((x) => (x.word ? `[${x.word}: ${x.text}]` : x.text)).join(' '))).toEqual([
      'Ik gebruik Instagram', '[day: 30 minuten] per dag,', 'hooguit [stretch: 10] achter elkaar,', 'niet na [from: 22:30] ,', 'niet voor [early: 09:00] ,', 'hooguit [times: 5 keer] ,', 'het schild [longer: duurt steeds langer] .', 'En [lock: op is op] .',
    ]);
    expect(lines.flatMap((l) => l.flatMap((x) => (x.word ? [isAdded(x.word)] : [])))).toEqual([false, false, true, true, true, true, true]);
  });

  it('is short on the shield: two lines, and the rule it is about', () => {
    const about = (word: 'day' | 'times' | 'lock') => lineText(sentence('Instagram', all, { about: word }));
    expect(about('day')).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar.');
    expect(about('times')).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar, hooguit 5 keer.');
    expect(about('lock')).toBe('Ik gebruik Instagram 30 minuten per dag, hooguit 10 achter elkaar. En op is op.');
  });

  it('fits in a few words on Today', () => {
    expect(shortDeal({ ...deal, from: null })).toBe('10 achter elkaar');
    expect(shortDeal(deal)).toBe('10 achter elkaar, niet na 22:30');
    expect(shortDeal(all)).toBe('10 achter elkaar, 5 regels');
    expect(shortDeal({ ...deal, from: null, lock: true })).toBe('10 achter elkaar, 1 regel');
    expect(shortDeal({ ...deal, day: 0 })).toBe('blijft dicht');
    expect(wholeDeal(deal)).toBe('30 minuten per dag, hooguit 10 achter elkaar, niet na 22:30');
  });
});

describe('what is left, on Today', () => {
  const row = (state: DealMoment['state'], spent = 12, d = deal): DealMoment => ({ deal: d, record: { ...NOTHING_YET, spent: spent * MIN }, since: null, state });
  const ask = { kind: 'ask' as const, left: 0, more: false };
  const say = (...of: Parameters<typeof row>) => plain(leftText(row(...of), NOW.getTime()));
  it('is time, or until when it is closed', () => {
    expect(say(ask)).toBe('nog 18 min');
    // A minute that is not over is still there.
    expect(say(ask, 12.8)).toBe('nog 18 min');
    expect(say({ kind: 'closed', why: 'day', until: 1 }, 30)).toBe('op');
    expect(say({ kind: 'extra', of: 'day', wait: 30, more: false }, 30)).toBe('op');
    expect(say({ kind: 'closed', why: 'late', until: new Date(2027, 0, 15, 7).getTime() })).toBe('tot 07:00');
    expect(say({ kind: 'closed', why: 'never', until: null })).toBe('dicht');
    expect(say(ask, 90, { ...deal, day: null })).toBe('onbeperkt');
  });
  it('adds up, without the apps that are closed until tomorrow', () => {
    expect(allLeft([row(ask), row(ask, 5, { ...deal, day: 60 }), row({ kind: 'closed', why: 'done', until: 1 }), row(ask, 0, { ...deal, day: null })], NOW.getTime())).toBe(73 * MIN);
  });
});

describe('the shield', () => {
  const at = (key: (typeof DEMOS)[number]['key']) => shieldFor('Instagram', demoMoment(key, NOW), DEMOS.find((d) => d.key === key)!.over);
  it('has one color per kind of moment, and names the word it is about', () => {
    expect(DEMOS.map(({ key }) => [key, at(key).tone, at(key).mark, at(key).word])).toEqual([
      ['ask', 'violet', 'breathe', 'day'],
      ['moreFirst', 'green', 'breathe', 'stretch'],
      ['more', 'green', 'breathe', 'stretch'],
      ['extra', 'green', 'breathe', 'day'],
      ['used', 'violet', 'sign', 'lock'],
      ['times', 'violet', 'sign', 'times'],
      ['late', 'blue', 'moon', 'from'],
      ['early', 'blue', 'moon', 'early'],
      ['plan', 'blue', 'pause', null],
      ['quiet', 'blue', 'pause', null],
      ['done', 'blue', 'sign', null],
      ['never', 'violet', 'lock', 'day'],
      ['often', 'violet', 'breathe', 'day'],
    ]);
  });

  it('says in plain words what is going on', () => {
    const says = (key: Parameters<typeof at>[0]) => [at(key).title, at(key).sub];
    expect(says('ask')).toEqual(['Nog 18 minuten vandaag', 'Adem even mee. Dan kies je.']);
    expect(says('more')).toEqual(['10 minuten achter elkaar', 'Je hebt vandaag nog 8 minuten.']);
    expect(says('extra')).toEqual(['Je 30 minuten zijn op', 'Toch nog 5 minuten? Wacht dan eerst een halve minuut.']);
    expect(says('used')).toEqual(['Je 30 minuten zijn op', 'Morgen heb je je 30 minuten weer.']);
    expect(at('times').title).toBe('Je opende hem al 5 keer');
    expect([at('late').title, at('late').caption]).toEqual(['Na 22:30 is het dicht', 'Dicht tot 07:00']);
    expect([at('early').title, at('early').caption]).toEqual(['Niet voor 09:00', 'Dicht tot 09:00']);
    expect([at('plan').title, at('plan').caption, at('plan').plan?.label]).toEqual(['Studeren', 'Dicht tot 12:00', 'Studeren']);
    expect(at('quiet').title).toBe('Schild omhoog');
  });

  it('counts the times when that was agreed, and does not call the emergency minutes "in one go"', () => {
    const moment = demoMoment('ask', NOW);
    expect(shieldFor('Instagram', { ...moment, deal: { ...deal, times: 5 } }, false).sub).toMatch(/^Keer 2 van 5\. /);
    expect(shieldFor('Instagram', moment, true).title).toBe('Je tijd is om');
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
