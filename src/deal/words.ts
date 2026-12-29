import { tr, trCount } from '@/i18n';
import { RULES, hasRule, ownMax, type Deal, type DealMoment, type Rule, type UsedUp } from '@/lib/deal';
import { formatClock, formatHour, formatLeft, formatMinutes } from '@/lib/format';
import { appsWord, closedNames, daysWord, type Plan } from '@/lib/plan';
import type { Tone } from '@/theme/colors';
import type { Pose, ThingName } from '@/turtle';

/**
 * The sentences in words (docs/TURTLE.md). The agreement: "I use my 3 apps /
 * 60 minutes a day together, / at most 10 minutes in one go," and then the rules
 * someone added: "closed from 22:30 to 07:00." A set time: "Study: / on weekdays
 * / from 9:00 to 12:00 / all my apps stay closed. / Stopping early is okay." The
 * words that can be changed have a color of their own.
 */

/** A piece of a sentence: loose text, or a word that can be changed. `pkg`: the app it is about. */
export type Part<W extends string = string> = { text: string; word?: W; pkg?: string };
export type Line<W extends string = string> = Part<W>[];

/** "closed from {from}." in pieces, with its words filled in. */
export function line<W extends string>(template: string, words: Partial<Record<string, string>>, as: Partial<Record<string, W>> = {}): Line<W> {
  return template
    .split(/\{(\w+)\}/)
    .map((piece, i): Part<W> => (i % 2 === 1 ? { text: words[piece] ?? '', word: as[piece] ?? (piece as W) } : { text: piece.trim() }))
    .filter((p) => p.text !== '');
}

/** A comma, a full stop or a colon belongs right behind the word before it. */
export const sticks = (part: Part | undefined): boolean => part !== undefined && /^[.,:]/.test(part.text);

/** The whole sentence as one text, for TalkBack. */
export function lineText(lines: Line[]): string {
  return lines.flat().reduce((text, part) => (text === '' || sticks(part) ? text + part.text : `${text} ${part.text}`), '');
}

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ------------------------------------------------------------------ the agreement

/** The words of the sentence: the three everyone has, one for each rule, and what they do then. */
export type Word = 'apps' | 'day' | 'stretch' | Rule | 'instead';

/** The color of each word, the same as on its row and on the shield it brings up. */
export const WORD_TONE: Record<Word, Tone> = { apps: 'mint', day: 'gold', stretch: 'lime', own: 'coral', night: 'sky', times: 'gold', lock: 'mint', instead: 'lime' };

/** An app of the agreement, with the name to call it. */
export type Named = { pkg: string; label: string };

/** The comma or full stop goes right behind the last word. */
function closed(parts: Line<Word>, stop: string): Line<Word> {
  const last = parts[parts.length - 1]!;
  return last.word ? [...parts, { text: stop }] : [...parts.slice(0, -1), { ...last, text: last.text + stop }];
}

/** `instead`: what they do then, in words; left out while there is nothing. */
export function sentence(apps: Named[], deal: Deal, instead: { text: string; does: boolean } | null = null): Line<Word>[] {
  const packages = apps.map((a) => a.pkg);
  const one = apps.length === 1;
  const day = deal.day === null ? tr('as long as I like') : minutesWord(deal.day);
  const lines: Line<Word>[] = [
    deal.day === null ? line('{day}', { day }) : line(one ? tr('{day} a day') : tr('{day} a day together'), { day }),
    line(tr('at most {stretch} in one go'), { stretch: minutesWord(deal.stretch) }),
    ...apps.flatMap(({ pkg, label }): Line<Word>[] => {
      const own = ownMax(deal, pkg);
      if (own === null) return [];
      const parts = own === 0 ? line<Word>(tr('{app} {own}'), { app: label, own: tr('stays closed') }) : line<Word>(tr('{app} at most {own} of those'), { app: label, own: minutesWord(own) });
      // The name of the app is no word to tap: its minutes are.
      return [parts.map((p) => ((p.word as string) === 'app' ? { text: p.text } : p.word ? { ...p, pkg } : p))];
    }),
    ...(hasRule(deal, 'night') ? [line<Word>(tr('closed from {from} to {till}'), { from: formatHour(deal.from!), till: formatHour(deal.till) }, { from: 'night', till: 'night' })] : []),
    ...(deal.times !== null ? [line<Word>(tr('open at most {times}'), { times: timesWord(deal.times) })] : []),
  ];
  return [
    one ? line(tr('I use {apps}'), { apps: apps[0]!.label }) : line(tr('I use {apps}'), { apps: trCount(apps.length, 'my {n} app', 'my {n} apps') }),
    ...lines.map((parts, i) => closed(parts, i < lines.length - 1 ? ',' : '.')),
    ...(hasRule(deal, 'lock', packages) ? [line<Word>(tr('Used up is {lock}.'), { lock: tr('used up') })] : []),
    ...(instead ? [line<Word>(instead.does ? tr('Then I’ll do {instead}.') : tr('Then I’ll {instead}.'), { instead: instead.text })] : []),
  ];
}

export const timesWord = (n: number): string => trCount(n, 'once', '{n} times');
export const minutesWord = (n: number): string => (n < 100 ? trCount(n, '{n} minute', '{n} minutes') : formatMinutes(n));

/** Time in words, rounded up: a minute that is not over is still there. */
export const timeText = (ms: number): string => formatLeft(Math.ceil(ms / 60_000));

/** The same in whole words, for a title. */
const longTime = (ms: number): string => minutesWord(Math.ceil(ms / 60_000));

/** "22:30 – 07:00". */
export const nightWord = (deal: Deal): string => tr('{from} – {to}', { from: formatHour(deal.from ?? 0), to: formatHour(deal.till) });

/** All of it on one line, for what holds from tomorrow: "60 minutes a day together, at most 10 minutes in one go". */
export function wholeDeal(apps: Named[], deal: Deal): string {
  return lineText(sentence(apps, deal).slice(1)).replace(/\.$/, '');
}

/** The rules that are not in it yet. An own maximum only means something next to other apps. */
export function freeRules(deal: Deal, apps: Named[]): Rule[] {
  const packages = apps.map((a) => a.pkg);
  return RULES.filter((r) => (r === 'own' ? apps.length > 1 && apps.some((a) => ownMax(deal, a.pkg) === null) : r === 'lock' ? !deal.lock && (deal.day !== null || deal.times !== null) : !hasRule(deal, r, packages)));
}

// ------------------------------------------------------------------ a set time

export type PlanWord = 'name' | 'hours' | 'days' | 'apps' | 'lock';

export const PLAN_TONE: Record<PlanWord, Tone> = { name: 'sky', hours: 'sky', days: 'gold', apps: 'mint', lock: 'coral' };

/** `labels`: the apps that are really closed by it, by package. */
export function planSentence(plan: Plan, labels: Record<string, string>): Line<PlanWord>[] {
  const apps = appsWord(plan, labels);
  const one = closedNames(plan, labels).length === 1;
  return [
    line(tr('{name}:'), { name: plan.label }),
    [{ text: daysWord(plan.days), word: 'days' }],
    // Two words for one choice: the wheels for both are next to each other.
    line<PlanWord>(tr('from {from} to {to}'), { from: formatHour(plan.fromHour), to: formatHour(plan.toHour) }, { from: 'hours', to: 'hours' }),
    line(one ? tr('{apps} stays closed.') : tr('{apps} stay closed.'), { apps }),
    line(tr('Stopping early {lock}.'), { lock: plan.unbreakable ? tr('is not possible') : tr('is okay') }),
  ];
}

/** Under its name in a list: "On weekdays, 09:00 – 12:00". */
export function planWhen(plan: Plan): string {
  return tr('{days}, {from} – {to}', { days: capital(daysWord(plan.days)), from: formatHour(plan.fromHour), to: formatHour(plan.toHour) });
}

// ------------------------------------------------------------------ the shield

export type Shield = {
  /** Why it is here, at a glance: he breathes with you, guards, sleeps, or is in his shell because nothing is left. */
  pose: Pose;
  tone: Tone;
  /** Next to him, on what is closed. */
  thing: ThingName | null;
  /** Under the name of the app: what is left, or until when it is closed. */
  tag: string | null;
  title: string;
  sub: string;
  /** The word of the sentence this is about; null when it is not the sentence that closes it. */
  word: Word | null;
  /** The set time that closes it: then its sentence explains it. */
  plan?: Plan;
};

/** "Half a minute", "2 minutes". */
const waitWord = (seconds: number): string => (seconds < 60 ? tr('half a minute') : minutesWord(Math.round(seconds / 60)));

/**
 * What the shield says. He breathes along before an app opens, stands with his
 * shield after the minutes in one go or when you put it up yourself, is asleep
 * at night, and sits in his shell when nothing is left. `over`: the app was open
 * until now.
 */
export function shieldFor(app: string, { pkg, deal, record, others, state }: Pick<DealMoment, 'pkg' | 'deal' | 'record' | 'others' | 'state'>, over: boolean): Shield {
  const own = ownMax(deal, pkg);
  const usedUp = (of: UsedUp): string =>
    of === 'day'
      ? tr('Your {time} are used up', { time: minutesWord(deal.day ?? 0) })
      : of === 'own'
        ? tr('Your {time} of {app} are used up', { time: minutesWord(own ?? 0), app })
        : trCount(deal.times ?? 1, 'You opened your apps once already', 'You opened your apps {n} times already');
  if (state.kind === 'extra') {
    const wait = waitWord(state.wait);
    return {
      pose: 'hidden', tone: 'gold', thing: 'hourglass', tag: null, title: usedUp(state.of), word: state.of,
      sub: state.of === 'times' ? tr('Once more after all? Then wait {wait} first.', { wait }) : tr('5 more minutes after all? Then wait {wait} first.', { wait }),
    };
  }
  if (state.kind !== 'closed') {
    const left = state.kind === 'ask' ? state.left : null;
    const tag = left === null ? null : tr('{time} left today', { time: longTime(left) });
    if (over || (state.kind === 'ask' && state.more)) {
      // Not after the ten minutes of the emergency open: those are not in the sentence.
      const title = state.kind === 'ask' && state.more ? trCount(deal.stretch, 'One minute in one go', '{n} minutes in one go') : tr('Your time is up');
      return { pose: 'guard', tone: 'lime', thing: null, tag, title, sub: tr('Look up for a moment. Was that enough?'), word: 'stretch' };
    }
    return {
      pose: 'breathe', tone: 'mint', thing: null, tag, title: tr('Take a breath.'),
      sub: deal.times === null ? '' : tr('Time {n} of {total} today.', { n: record.opens + others.opens + 1, total: deal.times }),
      word: 'day',
    };
  }
  const until = state.until === null ? null : tr('Closed until {time}', { time: formatClock(new Date(state.until)) });
  const agreed = tr('That is what you agreed with yourself.');
  switch (state.why) {
    case 'never':
      return { pose: 'guard', tone: 'coral', thing: 'lock', tag: null, title: tr('{app} stays closed', { app }), sub: agreed, word: 'own' };
    case 'quiet':
      return state.quiet.plan
        ? { pose: 'guard', tone: 'sky', thing: state.quiet.strict ? 'lock' : null, tag: until, title: state.quiet.plan.label, sub: tr('{app} is closed now. That is what you agreed with yourself.', { app }), word: null, plan: state.quiet.plan }
        : { pose: 'guard', tone: 'sky', thing: state.quiet.strict ? 'lock' : null, tag: until, title: tr('Shield up'), sub: tr('All your apps are closed for a while. You chose that yourself.'), word: null };
    case 'done':
      return { pose: 'sleep', tone: 'gold', thing: null, tag: until, title: tr('Done for today'), sub: tr('You chose that yourself. Tomorrow you start fresh.'), word: null };
    case 'night':
      return { pose: 'sleep', tone: 'sky', thing: 'moon', tag: until, title: tr('Good night'), sub: tr('Your apps are asleep too. That is what you agreed with yourself.'), word: 'night' };
    case 'day':
    case 'own':
      return { pose: 'hidden', tone: 'gold', thing: null, tag: until, title: usedUp(state.why), sub: tr('Tomorrow you have your {time} again.', { time: minutesWord((state.why === 'day' ? deal.day : own) ?? 0) }), word: state.why };
    case 'times':
      return { pose: 'hidden', tone: 'gold', thing: null, tag: until, title: usedUp('times'), sub: tr('Tomorrow you start fresh.'), word: 'times' };
  }
}
