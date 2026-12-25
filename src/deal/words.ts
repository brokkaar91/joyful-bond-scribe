import { tr, trCount } from '@/i18n';
import type { Deal, DealMoment, DealNow } from '@/lib/deal';
import { turnsLeft } from '@/lib/deal';
import { formatClock, formatHour, formatMinutes } from '@/lib/format';

/**
 * The sentence in words (docs/AFSPRAAK.md): "I open Instagram / 3 times a day, /
 * 10 minutes at a time, / not after 22:30. / After that, it stays closed." Each
 * line has one word that can be changed, and that word has the color of the
 * shield it brings up.
 */
export type Word = 'times' | 'minutes' | 'from' | 'lock';

export const WORD_COLOR: Record<Word, string> = { times: '#C4B5FD', minutes: '#6EE7B7', from: '#7DD3FC', lock: '#F3F6FF' };

export type Line = { word: Word; text: string; before: string; after: string };

/** A line with its word taken out: what comes before it and after it. */
function line(word: Word, template: string, text: string): Line {
  const [before = '', after = ''] = template.split('{word}');
  return { word, text, before: before.trim(), after: after.trim() };
}

export function sentence(app: string, deal: Deal): { first: string; lines: Line[] } {
  // {word} stays in: it is where the button goes.
  const word = '{word}';
  if (deal.times === 0) return { first: tr('I don’t open {app}', { app }), lines: [line('times', tr('{word}.', { word }), tr('anymore'))] };
  const often = deal.times === null;
  return {
    first: tr('I open {app}', { app }),
    lines: [
      often ? line('times', tr('{word},', { word }), tr('as often as I like')) : line('times', tr('{word} a day,', { word }), timesWord(deal.times!)),
      line('minutes', tr('{word} at a time,', { word }), trCount(deal.minutes, '{n} minute', '{n} minutes')),
      deal.from === null ? line('from', tr('also {word}.', { word }), tr('late at night')) : line('from', tr('not after {word}.', { word }), formatHour(deal.from)),
      ...(often ? [] : [deal.lock ? line('lock', tr('After that, {word}.', { word }), tr('it stays closed')) : line('lock', tr('Then {word}.', { word }), tr('one more is okay'))]),
    ],
  };
}

export const timesWord = (n: number): string => trCount(n, 'once', '{n} times');

/** The whole sentence as one text, for TalkBack. */
export function sentenceText(app: string, deal: Deal): string {
  const { first, lines } = sentence(app, deal);
  return [first, ...lines.map((l) => `${l.before} ${l.text}${/^[.,]/.test(l.after) ? '' : ' '}${l.after}`.trim())].join(' ');
}

/** What holds for an app in a few words, under its name on Today: "10 min, not after 22:30". One line on a small phone. */
export function shortDeal(deal: Deal): string {
  if (deal.times === 0) return tr('stays closed');
  const min = formatMinutes(deal.minutes);
  return deal.from === null ? tr('{min} at a time', { min }) : tr('{min}, not after {time}', { min, time: formatHour(deal.from) });
}

/** The same with how often in front: "3 times, 10 min at a time, not after 22:30". */
export function wholeDeal(deal: Deal): string {
  if (deal.times === 0) return shortDeal(deal);
  return `${deal.times === null ? tr('as often as you like') : timesWord(deal.times)}, ${shortDeal(deal)}`;
}

/** On the right of that row: what is left, or until when it is open or closed. */
export function leftText({ deal, record, state }: DealMoment, now: number): string {
  if (state.kind === 'open') return tr('{min} min left', { min: Math.max(1, Math.ceil((state.until - now) / 60_000)) });
  if (state.kind === 'closed' && state.why !== 'used') return state.until === null ? tr('closed') : tr('until {time}', { time: formatClock(new Date(state.until)) });
  if (state.kind === 'extra') return tr('used up');
  const left = turnsLeft(deal, record);
  return left === null ? tr('no maximum') : left === 0 ? tr('used up') : trCount(left, '{n} time left', '{n} times left');
}

// ------------------------------------------------------------------ the shield

export type Shield = {
  tone: 'violet' | 'green' | 'blue';
  /** Breathe along before a choice, or shut with a sign in it. */
  mark: 'breathe' | 'lock' | 'moon' | 'pause';
  title: string;
  sub: string;
  /** Under a shut shield; a breathing one says to breathe. */
  caption: string;
  /** The word of the sentence this is about; null when it is not the sentence that closes it. */
  word: Word | null;
};

/**
 * What the shield says. Violet asks before a turn, green comes when one is over,
 * blue is a closed hour, and a lock means it stays closed. `over`: the app was
 * open until now.
 */
export function shieldFor(app: string, moment: { deal: Deal; record: { until: number }; state: DealNow }, over: boolean, now: number): Shield {
  const { deal, record, state } = moment;
  // Their own turn just ran out, not the ten minutes of the emergency open.
  const ended = over && now - record.until < 60_000;
  const up = ended ? trCount(deal.minutes, 'Your minute is up', 'Your {n} minutes are up') : tr('Your time is up');
  if (state.kind === 'extra') {
    return { tone: over ? 'green' : 'violet', mark: 'breathe', title: over ? up : tr('Your times are used up'), sub: tr('One more is okay, after waiting half a minute.'), caption: '', word: 'lock' };
  }
  if (state.kind !== 'closed') {
    const left = state.kind === 'ask' ? state.left : null;
    if (over) {
      const sub = left === null ? tr('You can stop here, or choose it once more.') : trCount(left + 1, 'You have {n} time left today.', 'You have {n} times left today.');
      return { tone: 'green', mark: 'breathe', title: up, sub, caption: '', word: 'minutes' };
    }
    if (left === null || state.kind !== 'ask') {
      return { tone: 'violet', mark: 'breathe', title: tr('Do you want {app} now?', { app }), sub: tr('Breathe along for a moment. Then you choose.'), caption: '', word: 'times' };
    }
    return {
      tone: 'violet',
      mark: 'breathe',
      title: tr('Time {n} of {total}', { n: state.turn, total: deal.times ?? 0 }),
      sub: left > 0 ? tr('After this you have {n} left today.', { n: left }) : tr('This is your last time today.'),
      caption: '',
      word: 'times',
    };
  }
  const until = state.until === null ? tr('Closed') : tr('Closed until {time}', { time: formatClock(new Date(state.until)) });
  const agreed = tr('That is what you agreed with yourself.');
  const again = trCount(deal.times ?? 1, 'Tomorrow you have your one time again.', 'Tomorrow you have your {n} times again.');
  switch (state.why) {
    case 'never':
      return { tone: 'violet', mark: 'lock', title: tr('{app} stays closed', { app }), sub: agreed, caption: until, word: 'times' };
    case 'quiet':
      return { tone: 'blue', mark: state.strict ? 'lock' : 'pause', title: tr('Quiet time'), sub: tr('All your apps are closed for a while. You chose that yourself.'), caption: until, word: null };
    case 'done':
      return { tone: 'blue', mark: 'pause', title: tr('Done for today'), sub: tr('You chose that yourself. Tomorrow you start fresh.'), caption: until, word: null };
    case 'late':
      return { tone: 'blue', mark: 'moon', title: tr('Closed after {time}', { time: deal.from === null ? '' : formatHour(deal.from) }), sub: agreed, caption: until, word: 'from' };
    case 'used':
      return over
        ? { tone: 'green', mark: 'lock', title: up, sub: tr('That was your last time today.'), caption: tr('Closed until tomorrow'), word: 'times' }
        : { tone: 'violet', mark: 'lock', title: deal.lock ? tr('That’s it for today') : tr('Your times are used up'), sub: again, caption: tr('Closed until tomorrow'), word: 'lock' };
  }
}
