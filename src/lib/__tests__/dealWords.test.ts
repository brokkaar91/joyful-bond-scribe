import { DEMOS, DEMO_APP, demoMoment } from '@/deal/demo';
import { freeRules, lineText, minutesWord, planSentence, planWhen, sentence, shieldFor, sticks, timeText, wholeDeal, type Named } from '@/deal/words';
import { setLanguage } from '@/i18n';

import { FIRST_DEAL, NO_OTHERS, type Deal } from '../deal';
import { insteadInSentence } from '../instead';
import type { Plan } from '../plan';

/** Numbers and their unit are kept together with a hard space. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const ig: Named = { pkg: DEMO_APP, label: 'Instagram' };
const tt: Named = { pkg: 'tt', label: 'TikTok' };
const yt: Named = { pkg: 'yt', label: 'YouTube' };
const three = [ig, tt, yt];
/** Sixty minutes together, ten in one go, closed from 22:30 to 07:00. */
const deal: Deal = FIRST_DEAL;
const bare: Deal = { ...deal, from: null };
const all: Deal = { ...deal, own: { tt: 20 }, times: 8, lock: true };
const NOW = new Date(2027, 0, 14, 14, 0);
const say = (apps: Named[], d: Deal, instead: string[] = []) => plain(lineText(sentence(apps, d, instead.length > 0 ? insteadInSentence(instead) : null)));
beforeEach(() => setLanguage('nl'));
afterAll(() => setLanguage('en'));

describe('the sentence', () => {
  it('reads as one, for one app and for more', () => {
    expect(say([ig], bare)).toBe('Ik gebruik Instagram 60 minuten per dag, hooguit 10 minuten achter elkaar.');
    expect(say(three, bare)).toBe('Ik gebruik mijn 3 apps samen 60 minuten per dag, hooguit 10 minuten achter elkaar.');
    expect(say(three, deal)).toBe('Ik gebruik mijn 3 apps samen 60 minuten per dag, hooguit 10 minuten achter elkaar, dicht van 22:30 tot 07:00.');
    setLanguage('en');
    expect(say([ig], bare)).toBe('I use Instagram 60 minutes a day, at most 10 minutes in one go.');
    expect(say(three, deal)).toBe('I use my 3 apps 60 minutes a day together, at most 10 minutes in one go, closed from 22:30 to 07:00.');
  });

  it('reads as one with every rule in it', () => {
    expect(say(three, all, ['read'])).toBe('Ik gebruik mijn 3 apps samen 60 minuten per dag, hooguit 10 minuten achter elkaar, TikTok hooguit 20 minuten daarvan, dicht van 22:30 tot 07:00, hooguit 8 keer openen. Op is op. Dan ga ik lezen.');
    setLanguage('en');
    expect(say(three, all, ['read'])).toBe('I use my 3 apps 60 minutes a day together, at most 10 minutes in one go, TikTok at most 20 minutes of those, closed from 22:30 to 07:00, open at most 8 times. Used up is used up. Then I’ll read a book.');
  });

  it('knows what to say without a maximum, with an app that stays closed, and once', () => {
    expect(say(three, { ...bare, day: null })).toMatch(/^Ik gebruik mijn 3 apps zo lang ik wil, hooguit 10 minuten achter elkaar\.$/);
    expect(say(three, { ...bare, own: { tt: 0 } })).toMatch(/, TikTok blijft dicht\.$/);
    expect(say(three, { ...bare, times: 1 })).toMatch(/, hooguit 1 keer openen\.$/);
    // Nothing can be used up: then "used up is used up" says nothing.
    expect(say(three, { ...bare, day: null, lock: true })).not.toMatch(/Op is op/);
    expect(say(three, { ...bare, day: null, times: 8, lock: true })).toMatch(/Op is op\.$/);
  });

  it('ends with what they do instead, once they added that', () => {
    expect(say([ig], bare, ['read', 'walk'])).toMatch(/\. Dan ga ik lezen of wandelen\.$/);
    expect(say([ig], bare, ['read', 'walk', 'own:gitaar spelen'])).toMatch(/\. Dan doe ik een van mijn 3 dingen\.$/);
  });

  it('has a word to tap for everything that can change, and knows whose minutes they are', () => {
    const words = sentence(three, all, insteadInSentence(['read'])).flat().filter((p) => p.word);
    expect(words.map((p) => [p.word, plain(p.text), p.pkg])).toEqual([
      ['apps', 'mijn 3 apps', undefined],
      ['day', '60 minuten', undefined],
      ['stretch', '10 minuten', undefined],
      ['own', '20 minuten', 'tt'],
      ['night', '22:30', undefined],
      ['night', '07:00', undefined],
      ['times', '8 keer', undefined],
      ['lock', 'op', undefined],
      ['instead', 'lezen', undefined],
    ]);
    // A comma or full stop is stuck to the word before it.
    expect([sticks({ text: ',' }), sticks({ text: '. ' }), sticks({ text: 'per dag,' })]).toEqual([true, true, false]);
  });

  it('is one line for what holds from tomorrow', () => {
    expect(plain(wholeDeal([ig], deal))).toBe('60 minuten per dag, hooguit 10 minuten achter elkaar, dicht van 22:30 tot 07:00');
  });
});

describe('the rules behind the +', () => {
  it('offers only what is not in it yet and would mean something', () => {
    expect(freeRules(bare, three)).toEqual(['own', 'night', 'times', 'lock']);
    expect(freeRules(deal, three)).toEqual(['own', 'times', 'lock']);
    // An own maximum says nothing with one app.
    expect(freeRules(bare, [ig])).toEqual(['night', 'times', 'lock']);
    expect(freeRules(all, three)).toEqual(['own']);
    expect(freeRules({ ...all, own: { tt: 20, yt: 10, [DEMO_APP]: 30 } }, three)).toEqual([]);
    expect(freeRules({ ...bare, day: null }, three)).toEqual(['own', 'night', 'times']);
  });
});

describe('the shield', () => {
  const at = (key: (typeof DEMOS)[number]['key']) => shieldFor('Instagram', demoMoment(key, NOW), DEMOS.find((d) => d.key === key)!.over);

  it('has one pose and color per kind of moment, and names the word it is about', () => {
    expect(DEMOS.map(({ key }) => [key, at(key).pose, at(key).tone, at(key).word])).toEqual([
      ['ask', 'breathe', 'mint', 'day'],
      ['moreFirst', 'guard', 'lime', 'stretch'],
      ['more', 'guard', 'lime', 'stretch'],
      ['extra', 'hidden', 'gold', 'day'],
      ['used', 'hidden', 'gold', 'day'],
      ['own', 'hidden', 'gold', 'own'],
      ['times', 'hidden', 'gold', 'times'],
      ['night', 'sleep', 'sky', 'night'],
      ['plan', 'guard', 'sky', null],
      ['quiet', 'guard', 'sky', null],
      ['done', 'sleep', 'gold', null],
      ['never', 'guard', 'coral', 'own'],
      ['often', 'breathe', 'mint', 'day'],
    ]);
  });

  it('says in plain words what is going on', () => {
    const says = (key: Parameters<typeof at>[0]) => [at(key).title, at(key).sub].map(plain);
    expect(says('ask')).toEqual(['Haal even adem.', '']);
    expect(plain(at('ask').tag!)).toBe('Nog 42 minuten vandaag');
    expect(says('more')).toEqual(['10 minuten achter elkaar', 'Kijk even op. Was dat genoeg?']);
    expect(says('extra')).toEqual(['Je 60 minuten zijn op', 'Toch nog 5 minuten? Wacht dan eerst een halve minuut.']);
    expect(says('used')).toEqual(['Je 60 minuten zijn op', 'Morgen heb je je 60 minuten weer.']);
    expect(says('own')).toEqual(['Je 20 minuten Instagram zijn op', 'Morgen heb je je 20 minuten weer.']);
    expect(at('times').title).toBe('Je opende je apps al 8 keer');
    expect([at('night').title, at('night').tag]).toEqual(['Welterusten', 'Dicht tot 07:00']);
    expect([at('plan').title, at('plan').tag, at('plan').plan?.label]).toEqual(['Studeren', 'Dicht tot 12:00', 'Studeren']);
    expect(at('quiet').title).toBe('Schild omhoog');
    expect(at('never').title).toBe('Instagram blijft dicht');
  });

  it('counts the times of all apps together when that was agreed', () => {
    const moment = demoMoment('ask', NOW);
    const counted = shieldFor('Instagram', { ...moment, deal: { ...deal, times: 8 }, others: { ...NO_OTHERS, opens: 3 } }, false);
    expect(counted.sub).toBe('Keer 5 van 8 vandaag.');
    // The minutes of the emergency open are not in the sentence.
    expect(shieldFor('Instagram', moment, true).title).toBe('Je tijd is om');
  });

  it('rounds up: a minute that is not over is still there', () => {
    expect(plain(timeText(12.2 * 60_000))).toBe('13 min');
    expect(plain(minutesWord(1))).toBe('1 minuut');
    expect(plain(minutesWord(150))).toBe('2u 30m');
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
