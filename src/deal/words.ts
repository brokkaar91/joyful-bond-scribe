import { tr, trCount } from '@/i18n';
import { RULES, hasRule, isUsedUp, leftMs, leftToday, type Deal, type DealMoment, type DealNow, type Rule } from '@/lib/deal';
import { formatClock, formatHour, formatMinutes } from '@/lib/format';
import { appsWord, closedNames, daysWord, type Plan } from '@/lib/plan';

/**
 * The sentences in words (docs/AFSPRAAK.md). The agreement of an app: "I use
 * Instagram / 30 minutes a day, / at most 10 in one go," and then the rules
 * someone added: "not after 22:30." A set time: "Study: / on weekdays / from 9:00
 * to 12:00 / all my apps stay closed. / Stopping early is okay." The words that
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

/** The words of the sentence: the two everyone has, and one for each rule that was added. */
export type Word = 'day' | 'stretch' | Rule | 'instead';

/** Whether this line was added with the +, so it can go again. */
export const isAdded = (word: Word): boolean => word !== 'day' && word !== 'stretch';

/** What they do instead is no shield but the first button on it, so it looks like that button (./Sentence). */
export const WORD_COLOR: Record<Word, string> = {
  day: '#C4B5FD', times: '#C4B5FD', stretch: '#6EE7B7', longer: '#6EE7B7', from: '#7DD3FC', early: '#7DD3FC', lock: '#F3F6FF', instead: '#36C9C3',
};

const RULE_LINE: Record<Exclude<Rule, 'lock'>, (deal: Deal) => Line<Word>> = {
  from: (d) => line(tr('not after {from}'), { from: formatHour(d.from!) }),
  early: (d) => line(tr('not before {early}'), { early: formatHour(d.early!) }),
  times: (d) => line(tr('at most {times}'), { times: timesWord(d.times!) }),
  longer: () => line(tr('the shield {longer}'), { longer: tr('takes longer each time') }),
};

/**
 * `instead`: what they do then, in words; left out while there is nothing.
 * `about`: only the two lines everyone has and the rule it is about, for the
 * shield; a sentence with every rule on it takes too long to read there.
 */
export function sentence(app: string, deal: Deal, { instead = null, about }: { instead?: { text: string; does: boolean } | null; about?: Word | null } = {}): Line<Word>[] {
  const then: Line<Word>[] = instead ? [line(instead.does ? tr('Then I’ll do {instead}.') : tr('Then I’ll {instead}.'), { instead: instead.text })] : [];
  if (deal.day === 0) return [line(tr('I don’t use {app}', { app }), {}), line('{day}.', { day: tr('anymore') }), ...then];
  const rules = RULES.filter((r) => hasRule(deal, r) && (about === undefined || r === about));
  const lines: Line<Word>[] = [
    line(deal.day === null ? '{day}' : tr('{day} a day'), { day: deal.day === null ? tr('as long as I like') : minutesWord(deal.day) }),
    line(tr('at most {stretch} in one go'), { stretch: String(deal.stretch) }),
    ...rules.flatMap((r) => (r === 'lock' ? [] : [RULE_LINE[r](deal)])),
  ];
  return [
    line(tr('I use {app}', { app }), {}),
    ...lines.map((parts, i) => closed(parts, i < lines.length - 1 ? ',' : '.')),
    ...(rules.includes('lock') ? [line<Word>(tr('After that, {lock}.'), { lock: tr('it stays closed') })] : []),
    ...then,
  ];
}

/** The comma or full stop goes right behind the last word. */
function closed(parts: Line<Word>, stop: string): Line<Word> {
  const last = parts[parts.length - 1]!;
  return last.word ? [...parts, { text: stop }] : [...parts.slice(0, -1), { ...last, text: last.text + stop }];
}

export const timesWord = (n: number): string => trCount(n, 'once', '{n} times');
export const minutesWord = (n: number): string => (n < 100 ? trCount(n, '{n} minute', '{n} minutes') : formatMinutes(n));

/** Time in words, rounded up: a minute that is not over is still there. */
export const timeText = (ms: number): string => formatMinutes(Math.ceil(ms / 60_000));

/** The same in whole words, for a title. */
const longTime = (ms: number): string => minutesWord(Math.ceil(ms / 60_000));

/** What holds for an app in a few words, under its name on Today: "10 in one go, not after 22:30". One line on a small phone. */
export function shortDeal(deal: Deal): string {
  if (deal.day === 0) return tr('stays closed');
  const go = tr('{n} in one go', { n: deal.stretch });
  const rules = RULES.filter((r) => hasRule(deal, r));
  return rules.length === 0 ? go : rules.length === 1 && deal.from !== null ? `${go}, ${tr('not after {from}', { from: formatHour(deal.from) })}` : trCount(rules.length, '{go}, {n} rule', '{go}, {n} rules', { go });
}

/** All of it on one line, for what holds until tomorrow: "30 minutes a day, at most 10 in one go, not after 22:30". */
export function wholeDeal(deal: Deal): string {
  if (deal.day === 0) return shortDeal(deal);
  return lineText(sentence('', deal).slice(1)).replace(/\.$/, '');
}

/** On the right of that row: what is left, or until when it is closed. */
export function leftText(moment: DealMoment, now: number): string {
  const { state } = moment;
  if (state.kind === 'extra' || isUsedUp(state)) return tr('used up');
  if (state.kind === 'closed') return state.until === null ? tr('closed') : tr('until {time}', { time: formatClock(new Date(state.until)) });
  const left = leftMs(moment, now);
  return left === null ? tr('no maximum') : tr('{time} left', { time: timeText(left) });
}

/** Everything that can still be used today together, in ms. */
export const allLeft = (rows: DealMoment[], now: number): number => rows.reduce((sum, row) => sum + (leftToday(row, now) ?? 0), 0);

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

/** "Half a minute", "2 minutes". */
const waitWord = (seconds: number): string => (seconds < 60 ? tr('half a minute') : minutesWord(Math.round(seconds / 60)));

/**
 * What the shield says. Violet asks before it opens, green comes after the
 * minutes in one go or when the day is used up, blue is a closed hour, a lock
 * means it stays closed, and when nothing is left for today the sign on the door
 * says so. `over`: the app was open until now.
 */
export function shieldFor(app: string, { deal, record, state }: Pick<DealMoment, 'deal' | 'record' | 'state'>, over: boolean): Shield {
  const daily = tr('Your {time} are used up', { time: minutesWord(deal.day ?? 0) });
  const often = trCount(deal.times ?? 1, 'You opened it once already', 'You opened it {n} times already');
  if (state.kind === 'extra') {
    const wait = waitWord(state.wait);
    return state.of === 'day'
      ? { tone: over ? 'green' : 'violet', mark: 'breathe', title: daily, sub: tr('5 more minutes after all? Then wait {wait} first.', { wait }), caption: '', word: 'day' }
      : { tone: 'violet', mark: 'breathe', title: often, sub: tr('Once more after all? Then wait {wait} first.', { wait }), caption: '', word: 'times' };
  }
  if (state.kind !== 'closed') {
    const left = state.kind === 'ask' ? state.left : null;
    if (over || (state.kind === 'ask' && state.more)) {
      // Not after the ten minutes of the emergency open: those are not in the sentence.
      const title = state.kind === 'ask' && state.more ? trCount(deal.stretch, 'One minute in one go', '{n} minutes in one go') : tr('Your time is up');
      const sub = left === null ? tr('You can stop here, or go on for a while.') : tr('You have {time} left today.', { time: longTime(left) });
      return { tone: 'green', mark: 'breathe', title, sub, caption: '', word: 'stretch' };
    }
    const breathe = tr('Breathe along for a moment. Then you choose.');
    if (left === null) return { tone: 'violet', mark: 'breathe', title: tr('Do you want {app} now?', { app }), sub: breathe, caption: '', word: 'day' };
    return {
      tone: 'violet',
      mark: 'breathe',
      title: tr('{time} left today', { time: longTime(left) }),
      sub: deal.times === null ? breathe : `${tr('Time {n} of {total}.', { n: record.opens + 1, total: deal.times })} ${breathe}`,
      caption: '',
      word: 'day',
    };
  }
  const until = state.until === null ? tr('Closed') : tr('Closed until {time}', { time: formatClock(new Date(state.until)) });
  // On the sign, under "Closed".
  const tomorrow = state.until === null ? '' : tr('until {time}', { time: formatClock(new Date(state.until)) });
  const agreed = tr('That is what you agreed with yourself.');
  switch (state.why) {
    case 'never':
      return { tone: 'violet', mark: 'lock', title: tr('{app} stays closed', { app }), sub: agreed, caption: until, word: 'day' };
    case 'quiet':
      return state.quiet.plan
        ? { tone: 'blue', mark: state.quiet.strict ? 'lock' : 'pause', title: state.quiet.plan.label, sub: tr('{app} is closed now. That is what you agreed with yourself.', { app }), caption: until, word: null, plan: state.quiet.plan }
        : { tone: 'blue', mark: state.quiet.strict ? 'lock' : 'pause', title: tr('Shield up'), sub: tr('All your apps are closed for a while. You chose that yourself.'), caption: until, word: null };
    case 'done':
      return { tone: 'blue', mark: 'sign', title: tr('Done for today'), sub: tr('You chose that yourself. Tomorrow you start fresh.'), caption: tomorrow, word: null };
    case 'late':
      return { tone: 'blue', mark: 'moon', title: tr('Closed after {time}', { time: formatHour(deal.from ?? 0) }), sub: agreed, caption: until, word: 'from' };
    case 'early':
      return { tone: 'blue', mark: 'moon', title: tr('Closed before {time}', { time: formatHour(deal.early ?? 0) }), sub: agreed, caption: until, word: 'early' };
    case 'day':
      return { tone: over ? 'green' : 'violet', mark: 'sign', title: daily, sub: tr('Tomorrow you have your {time} again.', { time: minutesWord(deal.day ?? 0) }), caption: tomorrow, word: 'lock' };
    case 'times':
      return { tone: 'violet', mark: 'sign', title: often, sub: tr('Tomorrow you start fresh.'), caption: tomorrow, word: 'times' };
  }
}
