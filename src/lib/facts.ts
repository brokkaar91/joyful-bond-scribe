import { FACT_COOLDOWN_DAYS } from '@/config/constants';
import type { Fact, FactTheme } from '@/data/facts';

export type FactSeen = { id: string; seenAt: number };

/**
 * Fact rotation for Think first, the one pause that still shows a fact: never
 * the same one twice within 7 days. If every fact is on cooldown — which happens
 * once the library is small relative to how much someone pauses — we fall back
 * to the least recently seen one rather than showing nothing.
 */
export function pickFact(
  facts: Fact[],
  seen: FactSeen[],
  now: Date,
  options?: { theme?: FactTheme; rand?: () => number },
): Fact | null {
  if (facts.length === 0) return null;

  const pool = options?.theme ? facts.filter((f) => f.theme === options.theme) : facts;
  if (pool.length === 0) return null;

  const rand = options?.rand ?? Math.random;
  const cutoff = now.getTime() - FACT_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const lastSeen = new Map<string, number>();
  for (const s of seen) {
    const prev = lastSeen.get(s.id);
    if (prev === undefined || s.seenAt > prev) lastSeen.set(s.id, s.seenAt);
  }

  const fresh = pool.filter((f) => (lastSeen.get(f.id) ?? 0) < cutoff);
  if (fresh.length > 0) return fresh[Math.floor(rand() * fresh.length)] ?? null;

  // Everything is on cooldown: show whichever was seen longest ago.
  return pool.reduce((oldest, f) =>
    (lastSeen.get(f.id) ?? 0) < (lastSeen.get(oldest.id) ?? 0) ? f : oldest,
  );
}

/** The theme that fits the moment, so a late-night pause talks about sleep. */
export function themeForContext(context: {
  isNight: boolean;
  category: 'scroll' | 'ai' | 'other';
}): FactTheme | undefined {
  if (context.category === 'ai') return 'ai';
  if (context.isNight) return 'sleep';
  return undefined;
}

/** The fact in Insights: another one each day, and round again after the last. */
export function factOfTheDay(facts: Fact[], now: Date): Fact | null {
  if (facts.length === 0) return null;
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return facts[day % facts.length]!;
}
