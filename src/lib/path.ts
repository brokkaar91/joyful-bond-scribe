import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

/**
 * A3 — Your path: the training wheels come off.
 *
 * ScreenLimit is meant to make itself less necessary. The phases are decided from
 * what the user actually does, not from how long they have had the app: someone
 * who lets go most of the time gets lighter pauses, and someone who stops does
 * not get quietly promoted.
 */
export type PathPhase = 'learn' | 'practice' | 'lighter' | 'checkin';

export const PHASE_META: Record<PathPhase, { label: string; description: string }> = {
  learn: {
    get label() { return tr('Start'); },
    get description() {
      return FEATURES.lab ? tr('Pauses on your chosen apps, the lab gets to know you') : tr('Pauses on your chosen apps, every time you open one');
    },
  },
  practice: {
    get label() { return tr('Practice'); },
    get description() { return tr('You let go more and more often'); },
  },
  lighter: {
    get label() { return tr('On your own'); },
    get description() { return tr('Lighter pauses, fewer apps watched'); },
  },
  checkin: {
    get label() { return tr('Free'); },
    get description() { return tr('Just a weekly check-in'); },
  },
};

export const PHASE_ORDER: PathPhase[] = ['learn', 'practice', 'lighter', 'checkin'];

export type PathInput = {
  daysSinceStart: number;
  /** Share of pauses that ended in "let it go", over the last two weeks. */
  letGoRate: number;
  /** Pauses in the last 7 days — a proxy for whether the app is still in use. */
  pausesLastWeek: number;
};

export type PathState = {
  phase: PathPhase;
  /** 0..1 towards the next phase. */
  progress: number;
  /** True when the let-go rate fell back and support comes back temporarily. */
  relapse: boolean;
  nextPhase: PathPhase | null;
};

const LEARN_DAYS = 14;
const PRACTICE_LET_GO = 0.35;
const LIGHTER_LET_GO = 0.5;
/** Below this, after having done better, we bring the support back. */
const RELAPSE_LET_GO = 0.2;

export function pathState(input: PathInput, previous?: PathPhase): PathState {
  const { daysSinceStart, letGoRate, pausesLastWeek } = input;

  // The lab needs its two weeks before any of this means anything.
  if (daysSinceStart < LEARN_DAYS) {
    return {
      phase: 'learn',
      progress: daysSinceStart / LEARN_DAYS,
      relapse: false,
      nextPhase: 'practice',
    };
  }

  const wasAhead = previous === 'lighter' || previous === 'checkin';
  if (wasAhead && letGoRate < RELAPSE_LET_GO && pausesLastWeek > 0) {
    // Relapse: back to Practice, with the full pause, until it settles again.
    return { phase: 'practice', progress: 0, relapse: true, nextPhase: 'lighter' };
  }

  if (letGoRate >= LIGHTER_LET_GO) {
    // Barely pausing at all any more, and letting go when it happens: done.
    if (pausesLastWeek <= 3) {
      return { phase: 'checkin', progress: 1, relapse: false, nextPhase: null };
    }
    return {
      phase: 'lighter',
      progress: Math.min(1, (letGoRate - LIGHTER_LET_GO) / 0.25),
      relapse: false,
      nextPhase: 'checkin',
    };
  }

  if (letGoRate >= PRACTICE_LET_GO) {
    return {
      phase: 'practice',
      progress: (letGoRate - PRACTICE_LET_GO) / (LIGHTER_LET_GO - PRACTICE_LET_GO),
      relapse: false,
      nextPhase: 'lighter',
    };
  }

  return {
    phase: 'practice',
    progress: letGoRate / PRACTICE_LET_GO,
    relapse: false,
    nextPhase: 'lighter',
  };
}

/** What the phase changes about the pause itself. */
export function phaseAdjustments(phase: PathPhase): { loopsDelta: number; weeklyOnly: boolean } {
  switch (phase) {
    case 'learn':
    case 'practice':
      return { loopsDelta: 0, weeklyOnly: false };
    case 'lighter':
      // One loop shorter, but never shorter than the 8 the app is named after.
      return { loopsDelta: -1, weeklyOnly: false };
    case 'checkin':
      return { loopsDelta: -1, weeklyOnly: true };
  }
}
