import {
  armTrials,
  bestArm,
  chooseArm,
  initialArms,
  isSuccess,
  LAB_ARM_IDS,
  posteriorMean,
  sampleBeta,
  updateArm,
  type LabArm,
} from '../lab';

/** A deterministic generator, so the sampling tests cannot flake. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('sampleBeta', () => {
  it('always returns a probability', () => {
    const rand = seeded(42);
    for (let i = 0; i < 500; i++) {
      const v = sampleBeta(1 + i * 0.1, 1 + (i % 7), rand);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(Number.isNaN(v)).toBe(false);
    }
  });

  it('concentrates around the true rate as evidence grows', () => {
    const rand = seeded(7);
    let sum = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) sum += sampleBeta(80, 20, rand);
    // Beta(80, 20) has mean 0.8.
    expect(sum / n).toBeGreaterThan(0.77);
    expect(sum / n).toBeLessThan(0.83);
  });

  it('handles shapes below 1', () => {
    const rand = seeded(3);
    const v = sampleBeta(0.5, 0.5, rand);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  });
});

describe('chooseArm', () => {
  it('starts with all five arms in play', () => {
    expect(initialArms()).toHaveLength(5);
    expect(initialArms().map((a) => a.id).sort()).toEqual([...LAB_ARM_IDS].sort());
    initialArms().forEach((a) => {
      expect(a.alpha).toBe(1);
      expect(a.beta).toBe(1);
    });
  });

  it('explores every arm during the learn phase', () => {
    const rand = seeded(11);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) seen.add(chooseArm(initialArms(), 3, rand));
    expect(seen.size).toBe(5);
  });

  it('mostly plays the best arm once the learn phase is over', () => {
    const arms: LabArm[] = [
      { id: 'breathing8', alpha: 10, beta: 90 },
      { id: 'dark8', alpha: 90, beta: 10 },
      { id: 'double8', alpha: 10, beta: 90 },
      { id: 'needFirst', alpha: 10, beta: 90 },
      { id: 'factFirst', alpha: 10, beta: 90 },
    ];
    const rand = seeded(5);
    let dark = 0;
    const n = 1000;
    for (let i = 0; i < n; i++) if (chooseArm(arms, 30, rand) === 'dark8') dark++;
    // Exploit + a 10 % exploration slice that still usually picks the winner.
    expect(dark / n).toBeGreaterThan(0.9);
  });

  it('still explores about a tenth of the time after the learn phase', () => {
    // With equal evidence the exploit branch is deterministic (it keeps the
    // first arm), so every OTHER arm that comes up is the exploration branch.
    const rand = seeded(9);
    const counts = new Map<string, number>();
    const n = 6000;
    for (let i = 0; i < n; i++) {
      const id = chooseArm(initialArms(), 100, rand);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    expect(counts.size).toBe(5);
    const explored = n - (counts.get('breathing8') ?? 0);
    // 10 % exploration, of which 4/5 lands on an arm other than the first.
    expect(explored / n).toBeGreaterThan(0.04);
    expect(explored / n).toBeLessThan(0.14);
  });

  it('survives an empty arm list', () => {
    expect(chooseArm([], 0, seeded(1))).toBe('breathing8');
  });
});

describe('arm bookkeeping', () => {
  it('a success moves alpha, a failure moves beta', () => {
    const arm: LabArm = { id: 'dark8', alpha: 1, beta: 1 };
    expect(updateArm(arm, true)).toEqual({ id: 'dark8', alpha: 2, beta: 1 });
    expect(updateArm(arm, false)).toEqual({ id: 'dark8', alpha: 1, beta: 2 });
  });

  it('posteriorMean and bestArm agree', () => {
    const arms: LabArm[] = [
      { id: 'breathing8', alpha: 31, beta: 69 },
      { id: 'dark8', alpha: 44, beta: 56 },
    ];
    expect(posteriorMean(arms[1]!)).toBeGreaterThan(posteriorMean(arms[0]!));
    expect(bestArm(arms).id).toBe('dark8');
  });

  it('does not count the priors as real pauses', () => {
    expect(armTrials({ id: 'dark8', alpha: 1, beta: 1 })).toBe(0);
    expect(armTrials({ id: 'dark8', alpha: 5, beta: 3 })).toBe(6);
  });
});

describe('isSuccess', () => {
  it('letting go counts, and so does choosing the alternative', () => {
    expect(isSuccess('let-go')).toBe(true);
    expect(isSuccess('alternative')).toBe(true);
  });

  it('opening counts only when they were out again within 2 minutes', () => {
    expect(isSuccess('opened', 60_000)).toBe(true);
    expect(isSuccess('opened', 180_000)).toBe(false);
    expect(isSuccess('opened')).toBe(false);
    expect(isSuccess('intention', 30_000)).toBe(true);
  });
});
