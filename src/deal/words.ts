import { tr, trCount } from '@/i18n';
import type { Deal, DealMoment, DealNow } from '@/lib/deal';
import { insteadWord } from '@/lib/instead';
import { turnsLeft, turnsToday } from '@/lib/deal';
import { formatClock, formatDuration, formatHour, formatMinutes } from '@/lib/format';
import { appsWord, closedNames, daysWord, type Plan } from '@/lib/plan';

/**
 * The sentences in words (docs/AFSPRAAK.md). The agreement of an app: "I open
 * Instagram / 3 times a day, / 10 minutes at a time, / not after 22:30. / After
 * that, it stays closed." A set time: "Study: / on weekdays / from 9:00 to
 * 12:00 / all my apps stay closed. / Stopping early is okay." The words that
 * can be changed have the color of the shield they bring up.
 */

/** A piece of a sentence: loose text, or a word that can be changed. */
export type Part<W extends string = string> = { text: string; word?: W };
export type Line<W extends string = string> = Part<W>[];

/** "not after {from}." in pieces, with its words filled in. */
export function line<W extends string>(template: string, words: Partial<Record<W, string>>): Line<W> {
  return template
    .split(/\{(\w+)\}/)
    .map((piece, i): Part<W> => (i % 2 === 1 ? { text: words[piece as W] ?? '', word: piece as W } : { text: piece.trim() }))
    .filter((p) => p.text !== '');
}

/** A comma, a full stop or a colon belongs right behind the word before it. */
export const sticks = (part: Part | undefined): boolean => part !== undefined && /^[.,:]/.test(part.text);

/** The whole sentence as one text, for TalkBack. */
export function lineText(lines: Line[]): string {
  return lines.flat().reduce((text, part) => (text === '' || sticks(part) ? text + part.text : `${text} ${part.text}`), '');
}

// ------------------------------------------------------------------ the agreement of one app

export type Word = 'times' | 'minutes' | 'from' | 'lock' | 'instead';

/** What they do instead is no shield but the first button on it, so it looks like that button (./Sentence). */
export const WORD_COLOR: Record<Word, string> = { times: '#C4B5FD', minutes: '#6EE7B7', from: '#7DD3FC', lock: '#F3F6FF', instead: '#36C9C3' };

/** `whole`: with "Then I'll do something else" too, to tap and change; on a shield only a plan they made says something. */
export function sentence(app: string, deal: Deal, whole = false): Line<Word>[] {
  const then = (plan: string, none: string): Line<Word>[] => (whole || deal.instead ? [line<Word>(deal.instead ? plan : none, { instead: insteadWord(deal.instead) })] : []);
  if (deal.times === 0) return [line(tr('I don’t open {app}', { app }), {}), line(tr('{times}.'), { times: tr('anymore') }), ...then(tr('I’d rather {instead}.'), tr('I’d rather do {instead}.'))];
  const often = deal.times === null;
  return [
    line(tr('I open {app}', { app }), {}),
    often ? line(tr('{times},'), { times: tr('as often as I like') }) : line(tr('{times} a day,'), { times: timesWord(deal.times!) }),
    line(tr('{minutes} at a time,'), { minutes: trCount(deal.minutes, '{n} minute', '{n} minutes') }),
    deal.from === null ? line(tr('also {from}.'), { from: tr('late at night') }) : line(tr('not after {from}.'), { from: formatHour(deal.from) }),
    ...(often ? [] : [deal.lock ? line<Word>(tr('After that, {lock}.'), { lock: tr('it stays closed') }) : line<Word>(tr('Then {lock}.'), { lock: tr('one more is okay') })]),
    ...(often ? then(tr('After that I’ll {instead}.'), tr('After that I’ll do {instead}.')) : then(tr('Then I’ll {instead}.'), tr('Then I’ll do {instead}.'))),
  ];
}

export const timesWord = (n: number): string => trCount(n, 'once', '{n} times');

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

/** On the right of that row: what is left, or until when it is open or closed. A look does not count, so then it is what is left. */
export function leftText({ deal, record, state }: DealMoment, now: number): string {
  if (state.kind === 'open' && state.why !== 'look') return tr('{min} min left', { min: Math.max(1, Math.ceil((state.until - now) / 60_000)) });
  if (state.kind === 'closed' && state.why !== 'used') return state.until === null ? tr('closed') : tr('until {time}', { time: formatClock(new Date(state.until)) });
  if (state.kind === 'extra') return tr('used up');
  const left = turnsLeft(deal, record);
  return left === null ? tr('no maximum') : left === 0 ? tr('used up') : trCount(left, '{n} time left', '{n} times left');
}

/** What the turns that are left come to together at the most, for the line under them. */
export function minutesLeft(rows: DealMoment[]): string {
  const min = rows.reduce((sum, row) => sum + (turnsToday(row) ?? 0) * row.deal.minutes, 0);
  return formatDuration(min);
}

// ------------------------------------------------------------------ a set time

export type PlanWord = 'name' | 'hours' | 'days' | 'apps' | 'lock';

/** A set time is a closed hour, so its words are blue, like that shield. */
export const planColor = (word: PlanWord): string => (word === 'lock' ? WORD_COLOR.lock : WORD_COLOR.from);

/** `labels`: the apps that are really closed by it, by package. */
export function planSentence(plan: Plan, labels: Record<string, string>): Line<PlanWord>[] {
  const from = formatHour(plan.fromHour);
  const to = formatHour(plan.toHour);
  const apps = appsWord(plan, labels);
  const one = closedNames(plan, labels).length === 1;
  return [
    line(tr('{name}:'), { name: plan.label }),
    [{ text: daysWord(plan.days), word: 'days' }],
    // Two words for one choice: the wheels for both are next to each other.
    tr('from {from} to {to}').split(/\{(\w+)\}/).map((piece, i): Part<PlanWord> => (i % 2 === 1 ? { text: piece === 'from' ? from : to, word: 'hours' } : { text: piece.trim() })).filter((x) => x.text !== ''),
    line(one ? tr('{apps} stays closed.') : tr('{apps} stay closed.'), { apps }),
    line(tr('Stopping early {lock}.'), { lock: plan.unbreakable ? tr('is not possible') : tr('is okay') }),
  ];
}

/** Under its name in a list: "on weekdays, 09:00 – 12:00". */
export function planWhen(plan: Plan): string {
  return tr('{days}, {from} – {to}', { days: capital(daysWord(plan.days)), from: formatHour(plan.fromHour), to: formatHour(plan.toHour) });
}

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ------------------------------------------------------------------ the shield

export type Shield = {
  tone: 'violet' | 'green' | 'blue';
  /** Breathe along before a choice, shut with something in it, or the sign on the door: closed for today. */
  mark: 'breathe' | 'lock' | 'moon' | 'pause' | 'sign';
  title: string;
  sub: string;
  /** Under a shut shield, or on the sign; a breathing one says to breathe. */
  caption: string;
  /** The word of the sentence this is about; null when it is not the sentence that closes it. */
  word: Word | null;
  /** The set time that closes it: then its sentence explains it. */
  plan?: Plan;
};

/**
 * What the shield says. Violet asks before a turn, green comes when one is over,
 * blue is a closed hour, a lock means it stays closed, and when nothing is left
 * for today the sign on the door says so. `over`: the app was open until now.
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
      // Knowing this is why some looks stay looks.
      sub: `${left > 0 ? tr('After this you have {n} left.', { n: left }) : tr('Your last time today.')} ${tr('Out again within a minute? Then it doesn’t count.')}`,
      caption: '',
      word: 'times',
    };
  }
  const until = state.until === null ? tr('Closed') : tr('Closed until {time}', { time: formatClock(new Date(state.until)) });
  // On the sign, under "Closed".
  const tomorrow = state.until === null ? '' : tr('until {time}', { time: formatClock(new Date(state.until)) });
  const agreed = tr('That is what you agreed with yourself.');
  const again = trCount(deal.times ?? 1, 'Tomorrow you have your one time again.', 'Tomorrow you have your {n} times again.');
  switch (state.why) {
    case 'never':
      return { tone: 'violet', mark: 'lock', title: tr('{app} stays closed', { app }), sub: agreed, caption: until, word: 'times' };
    case 'quiet':
      return state.quiet.plan
        ? { tone: 'blue', mark: state.quiet.strict ? 'lock' : 'pause', title: state.quiet.plan.label, sub: tr('{app} is closed now. That is what you agreed with yourself.', { app }), caption: until, word: null, plan: state.quiet.plan }
        : { tone: 'blue', mark: state.quiet.strict ? 'lock' : 'pause', title: tr('Quiet time'), sub: tr('All your apps are closed for a while. You chose that yourself.'), caption: until, word: null };
    case 'done':
      return { tone: 'blue', mark: 'sign', title: tr('Done for today'), sub: tr('You chose that yourself. Tomorrow you start fresh.'), caption: tomorrow, word: null };
    case 'late':
      return { tone: 'blue', mark: 'moon', title: tr('Closed after {time}', { time: deal.from === null ? '' : formatHour(deal.from) }), sub: agreed, caption: until, word: 'from' };
    case 'used':
      return over
        ? { tone: 'green', mark: 'sign', title: up, sub: tr('That was your last time today.'), caption: tomorrow, word: 'times' }
        : { tone: 'violet', mark: 'sign', title: deal.lock ? tr('That’s it for today') : tr('Your times are used up'), sub: again, caption: tomorrow, word: 'lock' };
  }
}
