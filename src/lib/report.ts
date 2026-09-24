import { formatDelta } from './format';
import { armTrials, posteriorMean, type LabArm } from './lab';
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
      title: 'Your chosen apps',
      headline: `${average} min a day`,
      ...(prevAverage > 0
        ? { detail: `${formatDelta(average, prevAverage)} vs last week` }
        : { detail: 'No week to compare with yet' }),
      insufficientData: thin,
    },
    appsSection(input),
    timeOfDaySection(input),
    pausesSection(input),
    timeBackSection(input, average),
    needsSection(input),
    aiSection(input),
    budgetSection(input),
    labSection(input),
  ];

  return {
    weekStart: input.weekStart,
    headline: headlineFor(average, prevAverage, thin),
    daysWithData,
    sections,
    suggestion: suggestionFor(input),
  };
}

function headlineFor(average: number, prevAverage: number, thin: boolean): string {
  if (thin) return 'Too early to call.';
  if (prevAverage === 0) return 'Your first full week.';
  if (average < prevAverage * 0.9) return 'Your calmest week so far.';
  if (average > prevAverage * 1.1) return 'A busier week than last.';
  return 'A steady week.';
}

function appsSection(input: WeeklyReportInput): ReportSection {
  const entries = Object.entries(input.perPackage).sort((a, b) => b[1] - a[1]);
  const top = entries[0];
  if (!top) {
    return { id: 'apps', title: 'Your apps', insufficientData: true, detail: 'Nothing measured yet' };
  }
  const prev = input.previousPerPackage[top[0]] ?? 0;
  return {
    id: 'apps',
    title: 'Your apps',
    headline: `${input.labels?.[top[0]] ?? top[0]} · ${Math.round(top[1] / 7)} min/day`,
    ...(prev > 0 ? { detail: `${formatDelta(top[1], prev)} vs last week` } : {}),
  };
}

function timeOfDaySection(input: WeeklyReportInput): ReportSection {
  const total = sum(input.dailyMinutes);
  if (total === 0) {
    return { id: 'time-of-day', title: 'Time of day', insufficientData: true };
  }
  const busiest = input.dailyMinutes.indexOf(Math.max(...input.dailyMinutes));
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return {
    id: 'time-of-day',
    title: 'Time of day',
    headline: names[busiest] ?? 'No clear pattern',
    detail: 'Your heaviest day this week',
  };
}

function pausesSection(input: WeeklyReportInput): ReportSection {
  const { total, letGo } = input.pauses;
  if (total === 0) {
    return { id: 'pauses', title: 'Pauses', insufficientData: true, detail: 'No pauses this week' };
  }
  const rate = Math.round((letGo / total) * 100);
  const prevRate =
    input.previousPauses.total === 0
      ? null
      : Math.round((input.previousPauses.letGo / input.previousPauses.total) * 100);
  return {
    id: 'pauses',
    title: 'Pauses & let go',
    headline: `${letGo}× let go · ${rate}% of ${total} pauses`,
    ...(prevRate !== null ? { detail: `last week ${prevRate}%` } : {}),
  };
}

function timeBackSection(input: WeeklyReportInput, average: number): ReportSection {
  if (input.firstWeekDailyAverage === 0) {
    return {
      id: 'time-back',
      title: 'Time back',
      insufficientData: true,
      detail: 'We need your first full week as a baseline',
    };
  }
  const savedPerDay = Math.max(0, input.firstWeekDailyAverage - average);
  const years = yearsWonBack(savedPerDay / 60, input.age);
  return {
    id: 'time-back',
    title: 'Time back',
    headline: `${savedPerDay * 7} min this week`,
    detail:
      savedPerDay > 0
        ? `About ${years.toFixed(1)} years by age 80, if this pace holds`
        : 'Level with your first week',
  };
}

function needsSection(input: WeeklyReportInput): ReportSection {
  const entries = Object.entries(input.needs).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  const top = entries[0];
  if (!top || total < 5) {
    return {
      id: 'needs',
      title: 'Why you reached',
      insufficientData: true,
      detail: 'A handful of answers is not a pattern yet',
    };
  }
  return {
    id: 'needs',
    title: 'Why you reached',
    headline: `${top[0]} · ${Math.round((top[1] / total) * 100)}%`,
    detail: 'From your own one-tap answers',
  };
}

function aiSection(input: WeeklyReportInput): ReportSection {
  const { total, thoughtFirst, solvedAlone } = input.aiMoments;
  if (total === 0) {
    return { id: 'ai', title: 'AI & your thinking', insufficientData: true, detail: 'No AI moments this week' };
  }
  return {
    id: 'ai',
    title: 'AI & your thinking',
    headline: `${thoughtFirst} of ${total} times you thought first`,
    detail: `${solvedAlone}× you solved it yourself`,
  };
}

function budgetSection(input: WeeklyReportInput): ReportSection {
  if (input.budgetMin <= 0) {
    return {
      id: 'budget',
      title: 'Budget days kept',
      insufficientData: true,
      detail: 'No budget set yet',
    };
  }
  const withData = measured(input.dailyMinutes, input.phoneUsed);
  const kept = withData.filter((m) => m <= input.budgetMin).length;
  return {
    id: 'budget',
    title: 'Budget days kept',
    headline: `${kept} of ${withData.length} days under`,
    detail: 'One day over does not undo a week',
  };
}

function labSection(input: WeeklyReportInput): ReportSection {
  const tried = input.labArms.filter((a) => armTrials(a) >= MIN_TRIALS_PER_ARM);
  if (tried.length < 2) {
    return {
      id: 'lab',
      title: 'What worked best',
      insufficientData: true,
      detail: 'The lab is still trying things out',
    };
  }
  const best = tried.reduce((a, b) => (posteriorMean(b) > posteriorMean(a) ? b : a));
  return {
    id: 'lab',
    title: 'What worked best',
    headline: `${best.id} · ${Math.round(posteriorMean(best) * 100)}% let go`,
    detail: `Across ${tried.length} kinds of pause the lab tried`,
  };
}

/** One thing to try, aimed at whatever the data says the biggest lever is. */
function suggestionFor(input: WeeklyReportInput): string {
  const needs = Object.entries(input.needs).sort((a, b) => b[1] - a[1]);
  const topNeed = needs[0]?.[0];

  if (topNeed === 'tired') {
    return 'Try evening mode half an hour earlier on weeknights. Tiredness is your biggest trigger.';
  }
  if (topNeed === 'bored') {
    return 'Add one more two-minute alternative to your goals. Boredom is easiest to redirect.';
  }
  if (topNeed === 'connection') {
    return 'Put one first name in your nudges. A voice note beats another hour of feed.';
  }
  if (input.budgetMin > 0) {
    const over = input.dailyMinutes.filter((m) => m > input.budgetMin).length;
    if (over >= 3) return 'Your budget may be a little tight. Try half an hour more and keep it.';
  }
  return 'Keep going. One more week gives the lab enough to pick your best pause.';
}

/** The days that were actually measured; see WeeklyReportInput.phoneUsed. */
function measured(minutes: number[], phoneUsed?: boolean[]): number[] {
  return phoneUsed ? minutes.filter((_, i) => phoneUsed[i]) : minutes.filter((m) => m > 0);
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
