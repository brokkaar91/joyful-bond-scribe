import { tr } from '@/i18n';
import { FIRST_DEAL, NOTHING_YET, newDayAt, opensAt, type Deal, type DealMoment, type DealNow } from '@/lib/deal';
import { ALL_APPS, planIdeas, type Plan } from '@/lib/plan';

/**
 * Every shield of the agreement with made-up numbers, to look at without
 * waiting for half past ten: Settings in the test app, and the pictures.
 */
const KEYS = ['ask', 'moreFirst', 'more', 'extra', 'used', 'times', 'late', 'early', 'plan', 'quiet', 'done', 'never', 'often'] as const;
export type DemoShield = (typeof KEYS)[number];

/** `over`: the app was open until now. */
export const DEMOS: { key: DemoShield; over: boolean }[] = KEYS.map((key) => ({ key, over: key === 'more' || key === 'moreFirst' || key === 'extra' }));

export function demoName(key: DemoShield): string {
  return {
    ask: tr('You open an app'),
    moreFirst: tr('Your minutes in one go are over, the first time'),
    more: tr('Your minutes in one go are over'),
    extra: tr('Used up, and then a little more'),
    used: tr('Used up is used up'),
    times: tr('Opened often enough'),
    late: tr('It is late'),
    early: tr('It is early'),
    plan: tr('A set time'),
    quiet: tr('Shield up'),
    done: tr('Done for today'),
    never: tr('An app that stays closed'),
    often: tr('As long as you like'),
  }[key];
}

export function demoMoment(key: DemoShield, now: Date): DealMoment {
  const at = now.getTime();
  const plan: Plan = { ...planIdeas()[0]!, id: 'demo', packages: [ALL_APPS], unbreakable: false, enabled: true };
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), plan.toHour).getTime();
  const rule: Partial<Deal> = { used: { lock: true }, times: { times: 5, lock: true }, early: { early: 9 }, never: { day: 0 }, often: { day: null } }[key as string] ?? {};
  const deal: Deal = { ...FIRST_DEAL, ...rule };
  const min = 60_000;
  const spent = key === 'ask' ? 12 * min : key === 'more' || key === 'moreFirst' ? 22 * min : key === 'extra' || key === 'used' ? 30 * min : 0;
  const state: DealNow = {
    ask: { kind: 'ask', left: 18 * min, more: false },
    moreFirst: { kind: 'ask', left: 8 * min, more: true },
    more: { kind: 'ask', left: 8 * min, more: true },
    extra: { kind: 'extra', of: 'day', wait: 30, more: true },
    used: { kind: 'closed', why: 'day', until: newDayAt(now).getTime() },
    times: { kind: 'closed', why: 'times', until: newDayAt(now).getTime() },
    late: { kind: 'closed', why: 'late', until: opensAt(deal, now).getTime() },
    early: { kind: 'closed', why: 'early', until: opensAt(deal, now).getTime() },
    plan: { kind: 'closed', why: 'quiet', until: noon, quiet: { until: noon, strict: false, plan } },
    quiet: { kind: 'closed', why: 'quiet', until: at + 24 * min, quiet: { until: at + 24 * min, strict: false, plan: null } },
    done: { kind: 'closed', why: 'done', until: newDayAt(now).getTime() },
    never: { kind: 'closed', why: 'never', until: null },
    often: { kind: 'ask', left: null, more: false },
  }[key] as DealNow;
  return { deal, record: { ...NOTHING_YET, spent, opens: key === 'times' ? 5 : 1, passed: 1 }, since: null, state };
}
