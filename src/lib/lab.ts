import { LAB_EXPLORE_RATE, LAB_LEARN_DAYS } from '@/config/constants';
import { tr } from '@/i18n';

/**
 * The lab (SPEC.md §10): a personal experiment that runs entirely on the
 * device. Each arm is a different pause, and the outcome we reward is
 * "let go, or opened and left again within 2 minutes".
 *
 * Thompson sampling over Beta(alpha, beta) posteriors: sample a success rate
 * from each arm's posterior and play the arm that sampled highest. That
 * explores on its own while the evidence is thin and settles down as it grows.
 */
export type LabArmId = 'breathing8' | 'dark8' | 'double8' | 'needFirst' | 'factFirst';

export type LabArm = { id: LabArmId; alpha: number; beta: number };

export const LAB_ARM_META: Record<LabArmId, { label: string; description: string }> = {
  breathing8: {
    get label() { return tr('Breathe with the shield'); },
    get description() { return tr('The shield with In and Out cues, 8 s'); },
  },
  dark8: {
    get label() { return tr('The dimmed pause'); },
    get description() { return tr('The shield on a dimmed screen, 8 s'); },
  },
  double8: {
    get label() { return tr('A longer pause'); },
    get description() { return tr('Two loops, 16 s'); },
  },
  needFirst: {
    get label() { return tr('Need question first'); },
    get description() { return tr('What are you looking for, before the pause'); },
  },
  factFirst: {
    get label() { return tr('Fact first'); },
    get description() { return tr('The awareness fact before the pause'); },
  },
};

export const LAB_ARM_IDS: LabArmId[] = ['breathing8', 'dark8', 'double8', 'needFirst', 'factFirst'];

/** A fresh, uninformative prior: every arm starts equally plausible. */
export function initialArms(): LabArm[] {
  return LAB_ARM_IDS.map((id) => ({ id, alpha: 1, beta: 1 }));
}

/**
 * Sample from Beta(alpha, beta) using two Gamma draws:
 * X ~ Gamma(a), Y ~ Gamma(b) ⇒ X / (X + Y) ~ Beta(a, b).
 */
export function sampleBeta(alpha: number, beta: number, rand: () => number = Math.random): number {
  const x = sampleGamma(alpha, rand);
  const y = sampleGamma(beta, rand);
  return x + y === 0 ? 0.5 : x / (x + y);
}

/** Marsaglia–Tsang for shape ≥ 1, with Johnk's boost for shape < 1. */
function sampleGamma(shape: number, rand: () => number): number {
  if (shape < 1) {
    // Gamma(a) = Gamma(a + 1) · U^(1/a)
    return sampleGamma(shape + 1, rand) * Math.pow(rand(), 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      x = standardNormal(rand);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rand();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

/** Box–Muller. */
function standardNormal(rand: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Pick the arm for the next pause.
 *
 * During the learn phase (first 14 days) we always sample, which explores
 * freely. After that we mostly exploit — the best posterior mean — and sample
 * only `LAB_EXPLORE_RATE` of the time, so the app settles into what works.
 */
export function chooseArm(
  arms: LabArm[],
  daysSinceStart: number,
  rand: () => number = Math.random,
): LabArmId {
  if (arms.length === 0) return 'breathing8';
  const learning = daysSinceStart < LAB_LEARN_DAYS;

  if (learning || rand() < LAB_EXPLORE_RATE) {
    let best = arms[0]!;
    let bestDraw = -1;
    for (const arm of arms) {
      const draw = sampleBeta(arm.alpha, arm.beta, rand);
      if (draw > bestDraw) {
        bestDraw = draw;
        best = arm;
      }
    }
    return best.id;
  }

  return bestArm(arms).id;
}

/** The arm with the highest posterior mean — "what works for you" in A3/A7. */
export function bestArm(arms: LabArm[]): LabArm {
  return arms.reduce((a, b) => (posteriorMean(b) > posteriorMean(a) ? b : a));
}

export function posteriorMean(arm: LabArm): number {
  return arm.alpha / (arm.alpha + arm.beta);
}

/** Record an outcome: success adds to alpha, failure to beta. */
export function updateArm(arm: LabArm, success: boolean): LabArm {
  return success ? { ...arm, alpha: arm.alpha + 1 } : { ...arm, beta: arm.beta + 1 };
}

/**
 * The outcome the lab rewards (SPEC.md §10): the user let it go, or they
 * opened the app and were out again within 2 minutes.
 */
export function isSuccess(outcome: 'let-go' | 'opened' | 'alternative' | 'intention', openDurationMs?: number): boolean {
  if (outcome === 'let-go' || outcome === 'alternative') return true;
  if (outcome === 'opened' || outcome === 'intention') {
    return openDurationMs !== undefined && openDurationMs < 2 * 60_000;
  }
  return false;
}

/** How many pauses this arm has seen — A7 shows the share per arm. */
export function armTrials(arm: LabArm): number {
  // The priors start at 1/1, so two of the counts are not real observations.
  return Math.max(0, arm.alpha + arm.beta - 2);
}
