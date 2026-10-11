import { NEEDS } from '@/data/goals';
import { language, tr, trCount, type Language } from '@/i18n';

import { formatDecimal, formatDelta, weekdayName } from './format';
import { armTrials, LAB_ARM_META, posteriorMean, type LabArm } from './lab';
import { yearsWonBack } from './years';

/**
 * A7 — the weekly report (SPEC.md §4).
 *
 * Built entirely from local rows. The rule this file follows: never claim more
 * than the data supports. A section with too little behind it says so instead of
 * showing a confident-looking number, and correlations are labelled as patterns,
 * not proof.
 */
export type WeeklyReportInput = {
  weekStart: string;
  /** Minutes per day in the chosen apps, Monday first. */
  dailyMinutes: number[];
  previousWeekDailyMinutes: number[];
  /**
   * Per day: was the phone used at all? When given, a day counts as measured
   * even if `dailyMinutes` is 0 — which, for the chosen apps, is a perfect day,
   * not a missing one. Without it, a 0 is read as "no data".
   */
  phoneUsed?: boolean[];
  previousPhoneUsed?: boolean[];
  /** Minutes per package over the week. */
  perPackage: Record<string, number>;
  previousPerPackage: Record<string, number>;
  /** Display names per package; a package without one is shown as is. */
  labels?: Record<string, string>;
  budgetMin: number;
  pauses: { total: number; letGo: number };
  previousPauses: { total: number; letGo: number };
  needs: Record<string, number>;
  aiMoments: { total: number; thoughtFirst: number; solvedAlone: number };
  labArms: LabArm[];
  age: number;
  /** Minutes a day in the user's very first week, the baseline for "time back". */
  firstWeekDailyAverage: number;
  /** Modules this build ships without (src/config/features.ts): their sections are left out. Default: all in. */
  include?: { ai?: boolean; lab?: boolean };
};

export type ReportSection = {
  id: string;
  title: string;
  /** The one number this section is about, if it has one. */
  headline?: string;
  detail?: string;
  /** Set when there is not enough data yet to say anything honest. */
  insufficientData?: boolean;
};

export type WeeklyReport = {
  weekStart: string;
  /** The language its text was written in; a saved report in another one is rebuilt. */
  language?: Language;
  headline: string;
  daysWithData: number;
  sections: ReportSection[];
  suggestion: string;
};

/** Below this many days of data, the week is a sketch and we say so. */
const MIN_DAYS_FOR_REPORT = 3;
/** Below this many pauses per arm, the lab has not learned anything yet. */
const MIN_TRIALS_PER_ARM = 8;

export function buildWeeklyReport(input: WeeklyReportInput): WeeklyReport {
  const days = measured(input.dailyMinutes, input.phoneUsed);
  const daysWithData = days.length;
  const average = daysWithData === 0 ? 0 : Math.round(sum(days) / daysWithData);

  const prevDays = measured(input.previousWeekDailyMinutes, input.previousPhoneUsed);
  const prevAverage = prevDays.length === 0 ? 0 : Math.round(sum(prevDays) / prevDays.length);

  const thin = daysWithData < MIN_DAYS_FOR_REPORT;

  const sections: ReportSection[] = [
    {
      id: 'screen-time',
      // Counted for the apps the user chose — the same apps the budget covers.
      title: tr('Your chosen apps'),
      headline: tr('{minutes} min a day', { minutes: average }),
      ...(prevAverage > 0
        ? { detail: tr('{change} vs last week', { change: formatDelta(average, prevAverage) }) }
        : { detail: tr('No week to compare with yet') }),
      insufficientData: thin,
    },
    appsSection(input, daysWithData),
    timeOfDaySection(input),
    pausesSection(input),
    timeBackSection(input, average, daysWithData),
    needsSection(input),
    ...(input.include?.ai === false ? [] : [aiSection(input)]),
    budgetSection(input),
    ...(input.include?.lab === false ? [] : [labSection(input)]),
  ];

  return {
    weekStart: input.weekStart,
    language: language(),
    headline: headlineFor(average, prevAverage, thin),
    daysWithData,
    sections,
    suggestion: suggestionFor(input),
  };
}

function headlineFor(average: number, prevAverage: number, thin: boolean): string {
  if (thin) return tr('Too early to call.');
  if (prevAverage === 0) return tr('Your first full week.');
  if (average < prevAverage * 0.9) return tr('Your calmest week so far.');
  if (average > prevAverage * 1.1) return tr('A busier week than last.');
  return tr('A steady week.');
}

function appsSection(input: WeeklyReportInput, daysWithData: number): ReportSection {
  const entries = Object.entries(input.perPackage).sort((a, b) => b[1] - a[1]);
  const top = entries[0];
  if (!top) {
    return { id: 'apps', title: tr('Your apps'), insufficientData: true, detail: tr('Nothing measured yet') };
  }
  const prev = input.previousPerPackage[top[0]] ?? 0;
  return {
    id: 'apps',
    title: tr('Your apps'),
    headline: tr('{app} · {minutes} min/day', { app: input.labels?.[top[0]] ?? top[0], minutes: Math.round(top[1] / Math.max(1, daysWithData)) }),
    ...(prev > 0 ? { detail: tr('{change} vs last week', { change: formatDelta(top[1], prev) }) } : {}),
  };
}

function timeOfDaySection(input: WeeklyReportInput): ReportSection {
  const total = sum(input.dailyMinutes);
  if (total === 0) {
    return { id: 'time-of-day', title: tr('Time of day'), insufficientData: true };
  }
  // Monday first, so Monday is getDay() 1.
  const busiest = input.dailyMinutes.indexOf(Math.max(...input.dailyMinutes));
  return {
    id: 'time-of-day',
    title: tr('Time of day'),
    headline: busiest >= 0 ? capitalise(weekdayName((busiest + 1) % 7)) : tr('No clear pattern'),
    detail: tr('Your heaviest day this week'),
  };
}

function pausesSection(input: WeeklyReportInput): ReportSection {
  const { total, letGo } = input.pauses;
  if (total === 0) {
    return { id: 'pauses', title: tr('Pauses'), insufficientData: true, detail: tr('No pauses this week') };
  }
  const rate = Math.round((letGo / total) * 100);
  const prevRate =
    input.previousPauses.total === 0
      ? null
      : Math.round((input.previousPauses.letGo / input.previousPauses.total) * 100);
  return {
    id: 'pauses',
    title: tr('Pauses & let go'),
    headline: trCount(total, '{letGo}× let go · {rate}% of {n} pause', '{letGo}× let go · {rate}% of {n} pauses', {
      letGo,
      rate,
    }),
    ...(prevRate !== null ? { detail: tr('last week {rate}%', { rate: prevRate }) } : {}),
  };
}

function timeBackSection(input: WeeklyReportInput, average: number, daysWithData: number): ReportSection {
  if (input.firstWeekDailyAverage === 0) {
    return {
      id: 'time-back',
      title: tr('Time back'),
      insufficientData: true,
      detail: tr('We need your first full week as a baseline'),
    };
  }
  const savedPerDay = Math.max(0, input.firstWeekDailyAverage - average);
  const years = yearsWonBack(savedPerDay / 60, input.age);
  return {
    id: 'time-back',
    title: tr('Time back'),
    // Only the measured days: a day without data won nothing back.
    headline: tr('{minutes} min this week', { minutes: savedPerDay * daysWithData }),
    detail:
      savedPerDay > 0
        ? tr('About {years} years by age 80, if this pace holds', { years: formatDecimal(years) })
        : tr('Level with your first week'),
  };
}

function needsSection(input: WeeklyReportInput): ReportSection {
  const entries = Object.entries(input.needs).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  const top = entries[0];
  if (!top || total < 5) {
    return {
      id: 'needs',
      title: tr('Why you reached'),
      insufficientData: true,
      detail: tr('A handful of answers is not a pattern yet'),
    };
  }
  const need = NEEDS.find((n) => n.key === top[0])?.label ?? top[0];
  return {
    id: 'needs',
    title: tr('Why you reached'),
    headline: `${need} · ${Math.round((top[1] / total) * 100)}%`,
    detail: tr('From your own one-tap answers'),
  };
}

function aiSection(input: WeeklyReportInput): ReportSection {
  const { total, thoughtFirst, solvedAlone } = input.aiMoments;
  if (total === 0) {
    return { id: 'ai', title: tr('AI & your thinking'), insufficientData: true, detail: tr('No AI moments this week') };
  }
  return {
    id: 'ai',
    title: tr('AI & your thinking'),
    headline: trCount(total, '{thoughtFirst} of {n} time you thought first', '{thoughtFirst} of {n} times you thought first', {
      thoughtFirst,
    }),
    detail: tr('{solvedAlone}× you solved it yourself', { solvedAlone }),
  };
}

function budgetSection(input: WeeklyReportInput): ReportSection {
  if (input.budgetMin <= 0) {
    return {
      id: 'budget',
      title: tr('Days within your app timers'),
      insufficientData: true,
      detail: tr('No app timers set yet'),
    };
  }
  const withData = measured(input.dailyMinutes, input.phoneUsed);
  const kept = withData.filter((m) => m <= input.budgetMin).length;
  return {
    id: 'budget',
    title: tr('Days within your app timers'),
    headline: trCount(withData.length, '{kept} of {n} day under', '{kept} of {n} days under', { kept }),
    detail: tr('One day over does not undo a week'),
  };
}

function labSection(input: WeeklyReportInput): ReportSection {
  const tried = input.labArms.filter((a) => armTrials(a) >= MIN_TRIALS_PER_ARM);
  if (tried.length < 2) {
    return {
      id: 'lab',
      title: tr('What worked best'),
      insufficientData: true,
      detail: tr('The lab is still trying things out'),
    };
  }
  const best = tried.reduce((a, b) => (posteriorMean(b) > posteriorMean(a) ? b : a));
  return {
    id: 'lab',
    title: tr('What worked best'),
    headline: tr('{arm} · {rate}% let go', {
      arm: LAB_ARM_META[best.id].label,
      rate: Math.round(posteriorMean(best) * 100),
    }),
    detail: tr('Across {n} kinds of pause the lab tried', { n: tried.length }),
  };
}

/** One thing to try, aimed at whatever the data says the biggest lever is. */
function suggestionFor(input: WeeklyReportInput): string {
  const needs = Object.entries(input.needs).sort((a, b) => b[1] - a[1]);
  const topNeed = needs[0]?.[0];

  if (topNeed === 'tired') {
    return tr('Try evening mode half an hour earlier on weeknights. Tiredness is your biggest trigger.');
  }
  if (topNeed === 'bored') {
    return tr('Boredom is your biggest trigger. A scheduled block for the hour it hits most takes the choice away.');
  }
  if (topNeed === 'connection') {
    return tr('Put one first name in your nudges. A voice note beats another hour of feed.');
  }
  if (input.budgetMin > 0) {
    const over = input.dailyMinutes.filter((m) => m > input.budgetMin).length;
    if (over >= 3) return tr('Your app timers may be a little tight. Try half an hour more and keep it.');
  }
  if (input.include?.lab === false) return tr('Keep going. Every week shows a little more of what works for you.');
  return tr('Keep going. One more week gives the lab enough to pick your best pause.');
}

/** The days that were actually measured; see WeeklyReportInput.phoneUsed. */
function measured(minutes: number[], phoneUsed?: boolean[]): number[] {
  return phoneUsed ? minutes.filter((_, i) => phoneUsed[i]) : minutes.filter((m) => m > 0);
}

/** Dutch writes weekdays in lower case; as a headline it starts with a capital. */
function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * The shareable card (A7): totals only, never app names, needs or answers.
 * This is what leaves the phone if the user taps share — so it must be safe.
 */
export function shareableSummary(report: WeeklyReport): {
  headline: string;
  lines: string[];
} {
  const safeIds = ['screen-time', 'pauses', 'time-back'];
  return {
    headline: report.headline,
    lines: report.sections
      .filter((s) => safeIds.includes(s.id) && !s.insufficientData && s.headline)
      .map((s) => `${s.title}: ${s.headline}`),
  };
}
