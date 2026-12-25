import { DEMOS, demoMoment } from '@/deal/demo';
import { leftText, sentence, sentenceText, shieldFor, shortDeal, wholeDeal } from '@/deal/words';
import { setLanguage } from '@/i18n';

import type { Deal } from '../deal';
import { focusLeft, timeLeft, type Turns } from '../timeLeft';

/** Numbers and their unit are kept together with a hard space. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const deal: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
const NOW = new Date(2027, 0, 14, 14, 0);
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

  it('has one word per line to tap', () => {
    expect(sentence('Instagram', deal).lines.map((l) => [l.word, l.before, l.text, l.after])).toEqual([
      ['times', '', '3 keer', 'per dag,'],
      ['minutes', '', '10 minuten', 'per keer,'],
      ['from', 'niet na', '22:30', '.'],
      ['lock', 'En', 'op is op', '.'],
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
});

describe('the shield', () => {
  const at = (key: (typeof DEMOS)[number]['key']) => shieldFor('Instagram', demoMoment(key, NOW), DEMOS.find((d) => d.key === key)?.over === true, NOW.getTime());
  it('has one color per kind of moment, and names the word it is about', () => {
    expect(DEMOS.map(({ key }) => [key, at(key).tone, at(key).mark, at(key).word])).toEqual([
      ['ask', 'violet', 'breathe', 'times'],
      ['last', 'violet', 'breathe', 'times'],
      ['over', 'green', 'breathe', 'minutes'],
      ['overLast', 'green', 'lock', 'times'],
      ['used', 'violet', 'lock', 'lock'],
      ['extra', 'violet', 'breathe', 'lock'],
      ['late', 'blue', 'moon', 'from'],
      ['quiet', 'blue', 'pause', null],
      ['done', 'blue', 'pause', null],
      ['never', 'violet', 'lock', 'times'],
      ['often', 'violet', 'breathe', 'times'],
    ]);
  });

  it('says in plain words what is going on', () => {
    expect([at('ask').title, at('ask').sub]).toEqual(['Keer 2 van 3', 'Daarna heb je er nog 1 over vandaag.']);
    expect([at('over').title, at('over').sub]).toEqual(['Je 10 minuten zijn om', 'Je hebt nog 2 keer over vandaag.']);
    expect([at('used').title, at('used').sub]).toEqual(['Op is op', 'Morgen heb je weer 3 keer.']);
    expect([at('late').title, at('late').caption]).toEqual(['Na 22:30 is het dicht', 'Dicht tot 07:00']);
  });

  it('does not call the emergency minutes a turn', () => {
    const moment = demoMoment('over', NOW);
    expect(shieldFor('Instagram', { ...moment, record: { until: 0 } }, true, NOW.getTime()).title).toBe('Je tijd is om');
  });
});

describe('the widget with turns', () => {
  const turns = (over: Partial<Turns> = {}): Turns => ({
    day: '2027-01-14',
    apps: [
      { pkg: 'ig', label: 'Instagram', deal, used: 1 },
      { pkg: 'tt', label: 'TikTok', deal: { ...deal, times: 2 }, used: 2 },
      { pkg: 'sc', label: 'Snapchat', deal: { ...deal, times: null }, used: 9 },
    ],
    ...over,
  });
  const view = (t: Turns, now = NOW) => timeLeft({ day: '', total: 0, kept: 88, apps: [], used: {}, turns: t }, now.getTime())!;

  it('adds up what is left, and shows each app', () => {
    const v = view(turns());
    expect(v).toMatchObject({ total: '2 keer', share: 2 / 5, tone: 'turns', kept: null });
    expect(v.apps.map((a) => [a.words?.short, a.share, a.tone])).toEqual([['2×', 2 / 3, 'turns'], ['op', 0, 'out'], ['∞', 1, 'turns']]);
  });
  it('gives every turn back on a new day, also when ScreenLimit did not run', () => {
    expect(view(turns(), new Date(2027, 0, 15, 8)).total).toBe('5 keer');
    // Not at midnight: the day starts at 06:00.
    expect(view(turns({ apps: [{ pkg: 'ig', label: 'Instagram', deal: { ...deal, from: null }, used: 3 }] }), new Date(2027, 0, 15, 1)).total).toBe('0 keer');
  });
  it('says until when it is closed at night', () => {
    expect(view(turns(), new Date(2027, 0, 14, 23))).toMatchObject({ total: 'Dicht', unit: 'tot 07:00', share: 0, tone: 'out' });
  });
  it('knows an app without a maximum only, and no app at all', () => {
    expect(view(turns({ apps: turns().apps.slice(2) }))).toMatchObject({ total: 'onbeperkt', share: 1, tone: 'turns' });
    expect(timeLeft({ day: '', total: 0, kept: null, apps: [], used: {}, turns: { day: '', apps: [] } })).toBeNull();
  });
  it('calls a Focus "closed"', () => {
    const at = NOW.getTime();
    expect(focusLeft({ startedAt: at, endsAt: at + 30 * 60_000 }, at, true)?.until).toBe('Dicht tot 14:30');
  });
});
