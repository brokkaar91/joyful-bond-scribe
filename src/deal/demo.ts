import { tr } from '@/i18n';
import { FIRST_DEAL, newTurnsAt, morningAfter, type DealMoment, type DealNow } from '@/lib/deal';

/**
 * Every shield of the agreement with made-up numbers, to look at without
 * waiting for half past ten: Settings in the test app, and the pictures.
 */
export type DemoShield = 'ask' | 'last' | 'over' | 'overLast' | 'used' | 'extra' | 'late' | 'quiet' | 'done' | 'never' | 'often';

export const DEMOS: { key: DemoShield; over?: boolean }[] = [
  { key: 'ask' },
  { key: 'last' },
  { key: 'over', over: true },
  { key: 'overLast', over: true },
  { key: 'used' },
  { key: 'extra' },
  { key: 'late' },
  { key: 'quiet' },
  { key: 'done' },
  { key: 'never' },
  { key: 'often' },
];

export function demoName(key: DemoShield): string {
  return {
    ask: tr('You open an app'),
    last: tr('Your last time'),
    over: tr('Your minutes are up'),
    overLast: tr('Your minutes are up, the last time'),
    used: tr('All your times are used up'),
    extra: tr('Used up, but one more is okay'),
    late: tr('It is late'),
    quiet: tr('Quiet time'),
    done: tr('Done for today'),
    never: tr('An app that stays closed'),
    often: tr('As often as you like'),
  }[key];
}

export function demoMoment(key: DemoShield, now: Date): DealMoment {
  const at = now.getTime();
  const deal = { ...FIRST_DEAL, ...(key === 'never' ? { times: 0 } : key === 'often' ? { times: null } : key === 'extra' ? { lock: false } : {}) };
  const used = key === 'ask' || key === 'over' ? 1 : key === 'last' ? 2 : key === 'used' || key === 'extra' || key === 'overLast' ? 3 : 0;
  const state: DealNow = {
    ask: { kind: 'ask', turn: 2, left: 1 },
    last: { kind: 'ask', turn: 3, left: 0 },
    over: { kind: 'ask', turn: 2, left: 1 },
    overLast: { kind: 'closed', why: 'used', until: newTurnsAt(now).getTime() },
    used: { kind: 'closed', why: 'used', until: newTurnsAt(now).getTime() },
    extra: { kind: 'extra' },
    late: { kind: 'closed', why: 'late', until: morningAfter(now).getTime() },
    quiet: { kind: 'closed', why: 'quiet', until: at + 24 * 60_000, strict: false },
    done: { kind: 'closed', why: 'done', until: newTurnsAt(now).getTime() },
    never: { kind: 'closed', why: 'never', until: null },
    often: { kind: 'ask', turn: 1, left: null },
  }[key] as DealNow;
  return { deal, record: { used, extra: false, until: at, times: deal.times }, state };
}
