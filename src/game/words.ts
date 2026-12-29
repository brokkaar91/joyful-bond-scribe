import { tr, trCount } from '@/i18n';
import type { Tone } from '@/theme/colors';
import type { Pose, SkinId, ThingName } from '@/turtle';

import type { BadgeId, QuestId, QuestNow, RankId, RivalId, Runner } from './rules';

/** The game in words and pictures (docs/TURTLE.md). */

export const shellsWord = (n: number): string => trCount(n, '{n} shell', '{n} shells');
export const daysInRow = (n: number): string => trCount(n, '{n} day', '{n} days');

// ------------------------------------------------------------------ ranks and shells to wear

export function rankName(id: RankId): string {
  return {
    egg: tr('Little egg'),
    hatchling: tr('Hatchling'),
    beach: tr('Beachcomber'),
    wave: tr('Wave rider'),
    reef: tr('Reef guard'),
    current: tr('Current swimmer'),
    guard: tr('Shield keeper'),
    deep: tr('Deep-sea hero'),
    island: tr('Island chief'),
    legend: tr('Legend'),
  }[id];
}

export function skinName(id: SkinId): string {
  return {
    classic: tr('Sea green'),
    sand: tr('Sand'),
    coral: tr('Coral'),
    ocean: tr('Ocean'),
    sunset: tr('Sunset'),
    forest: tr('Forest'),
    berry: tr('Blackberry'),
    night: tr('Starry night'),
    rose: tr('Rose'),
    gold: tr('Gold'),
  }[id];
}

// ------------------------------------------------------------------ quests

export const QUEST_LOOK: Record<QuestId, { thing: ThingName; tone: Tone }> = {
  walk2: { thing: 'footsteps', tone: 'mint' },
  walk4: { thing: 'footsteps', tone: 'mint' },
  idea: { thing: 'heart', tone: 'coral' },
  shield15: { thing: 'shield', tone: 'sky' },
  shield30: { thing: 'shield', tone: 'sky' },
  morning: { thing: 'sun', tone: 'gold' },
  evening: { thing: 'moon', tone: 'sky' },
  spare10: { thing: 'hourglass', tone: 'gold' },
};

export function questText(id: QuestId): string {
  switch (id) {
    case 'walk2':
    case 'walk4':
      return tr('Choose something else {n} times', { n: id === 'walk2' ? 2 : 4 });
    case 'idea':
      return tr('Do one thing from your own list');
    case 'shield15':
    case 'shield30':
      return tr('Shield up for {n} minutes', { n: id === 'shield15' ? 15 : 30 });
    case 'morning':
      return tr('No apps before 9 in the morning');
    case 'evening':
      return tr('No apps after 9 in the evening');
    case 'spare10':
      return tr('Keep 10 minutes for yourself');
  }
}

/** Behind it: how far, or how it stands. */
export function questState(q: QuestNow): string {
  if (q.done) return tr('Done');
  if (q.lost) return tr('Tomorrow again');
  if (q.night) return q.id === 'morning' ? tr('So far so good') : tr('Going well. You’ll know tomorrow');
  return tr('{at} of {goal}', { at: q.at, goal: q.goal });
}

// ------------------------------------------------------------------ the race

export function rivalName(id: RivalId): string {
  return {
    whale: tr('Wendy the whale'),
    hare: tr('Hugo the hare'),
    puffer: tr('Pip the pufferfish'),
    crab: tr('Karl the crab'),
    snail: tr('Sam the snail'),
    octopus: tr('Otto the octopus'),
  }[id];
}

/** What he is up to: who keeps going wins from who sprints. */
export function rivalLine(id: RivalId, mood: 'run' | 'sleep'): string {
  return {
    whale: tr('Deep, calm, and never in a hurry'),
    hare: mood === 'sleep' ? tr('Is taking a nap. Now is your chance!') : tr('Is sprinting. He’ll be tired soon'),
    puffer: tr('Puffs up, and rests for a day'),
    crab: tr('Two steps forward, one step sideways'),
    snail: tr('Slow, but every single day'),
    octopus: tr('Eight arms, eight phones'),
  }[id];
}

export function runnerName(id: Runner['id'], me: string): string {
  return id === 'me' ? me : id === 'ghost' ? tr('You, last week') : rivalName(id);
}

/** "1st", "2nd". */
export function placeWord(n: number): string {
  if (n === 1) return tr('1st');
  if (n === 2) return tr('2nd');
  if (n === 3) return tr('3rd');
  return tr('{n}th', { n });
}

// ------------------------------------------------------------------ prizes

export const BADGE_LOOK: Record<BadgeId, { thing: ThingName; tone: Tone }> = {
  streak: { thing: 'flame', tone: 'coral' },
  kept: { thing: 'shield', tone: 'mint' },
  walked: { thing: 'footsteps', tone: 'mint' },
  back: { thing: 'clock', tone: 'sky' },
  hare: { thing: 'flag', tone: 'lime' },
  cups: { thing: 'trophy', tone: 'gold' },
  shield: { thing: 'lock', tone: 'gold' },
  nights: { thing: 'moon', tone: 'sky' },
  ideas: { thing: 'heart', tone: 'coral' },
  quests: { thing: 'target', tone: 'coral' },
  perfect: { thing: 'crown', tone: 'gold' },
  sundays: { thing: 'calendar', tone: 'mint' },
};

export function badgeName(id: BadgeId): string {
  return {
    streak: tr('In a row'),
    kept: tr('Kept your word'),
    walked: tr('Walked away'),
    back: tr('Time back'),
    hare: tr('Faster than the hare'),
    cups: tr('Winner'),
    shield: tr('Shield up'),
    nights: tr('Quiet nights'),
    ideas: tr('Own ideas'),
    quests: tr('Quest hunter'),
    perfect: tr('Perfect day'),
    sundays: tr('Sunday talk'),
  }[id];
}

/** What it takes, for this many. */
export function badgeGoal(id: BadgeId, n: number): string {
  return {
    streak: trCount(n, 'Keep to it {n} day in a row', 'Keep to it {n} days in a row'),
    kept: trCount(n, 'Keep to your agreement on {n} day', 'Keep to your agreement on {n} days'),
    walked: trCount(n, 'Choose something else {n} time', 'Choose something else {n} times'),
    back: trCount(n, 'Win back {n} hour', 'Win back {n} hours'),
    hare: trCount(n, 'Beat the hare {n} week', 'Beat the hare {n} weeks'),
    cups: trCount(n, 'Come first {n} time', 'Come first {n} times'),
    shield: trCount(n, 'Shield up for {n} hour in all', 'Shield up for {n} hours in all'),
    nights: trCount(n, 'No apps after 9 on {n} evening', 'No apps after 9 on {n} evenings'),
    ideas: trCount(n, 'Do {n} thing from your own list', 'Do {n} things from your own list'),
    quests: trCount(n, 'Finish {n} quest', 'Finish {n} quests'),
    perfect: trCount(n, 'All three quests on {n} day', 'All three quests on {n} days'),
    sundays: trCount(n, 'Answer the question of {n} Sunday', 'Answer the question of {n} Sundays'),
  }[id];
}

// ------------------------------------------------------------------ the turtle himself

/** What he does instead, on the screen after walking away. */
export function poseFor(instead: string | null): Pose {
  if (instead === null) return 'joy';
  if (instead === 'read') return 'read';
  if (instead === 'music') return 'music';
  if (instead === 'tea') return 'tea';
  if (instead === 'sleep') return 'sleep';
  if (instead === 'walk' || instead === 'sport') return 'run';
  return 'joy';
}
