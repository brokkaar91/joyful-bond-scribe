import { tr } from '@/i18n';
import { FIRST_DEAL, NOTHING_YET, NO_OTHERS, newDayAt, opensAt, type Deal, type DealMoment, type DealNow } from '@/lib/deal';
import { ALL_APPS, planIdeas, type Plan } from '@/lib/plan';

/**
 * Every shield of the agreement with made-up numbers, to look at without
 * waiting for half past ten: Settings in the test app, and the pictures.
 */
const KEYS = ['ask', 'moreFirst', 'more', 'extra', 'used', 'own', 'times', 'night', 'plan', 'quiet', 'done', 'never', 'often'] as const;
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
    own: tr('One app has used its own limit'),
    times: tr('Opened often enough'),
    night: tr('It is night'),
    plan: tr('A set time'),
    quiet: tr('Turtle mode'),
    done: tr('Done for today'),
    never: tr('An app that stays closed'),
    often: tr('As long as you like'),
  }[key];
}

export const DEMO_APP = 'com.instagram.android';

export function demoMoment(key: DemoShield, now: Date): DealMoment {
  const at = now.getTime();
  const plan: Plan = { ...planIdeas()[0]!, id: 'demo', packages: [ALL_APPS], unbreakable: false, enabled: true };
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), plan.toHour).getTime();
  const rules: Partial<Record<DemoShield, Partial<Deal>>> = { used: { lock: true }, own: { lock: true, own: { [DEMO_APP]: 20 } }, times: { times: 8, lock: true }, never: { own: { [DEMO_APP]: 0 } }, often: { day: null } };
  const deal: Deal = { ...FIRST_DEAL, ...rules[key] };
  const min = 60_000;
  const tomorrow = newDayAt(now).getTime();
  const states: Record<DemoShield, DealNow> = {
    ask: { kind: 'ask', left: 42 * min, more: false },
    moreFirst: { kind: 'ask', left: 32 * min, more: true },
    more: { kind: 'ask', left: 32 * min, more: true },
    extra: { kind: 'extra', of: 'day', wait: 30, more: true },
    used: { kind: 'closed', why: 'day', until: tomorrow },
    own: { kind: 'closed', why: 'own', until: tomorrow },
    times: { kind: 'closed', why: 'times', until: tomorrow },
    night: { kind: 'closed', why: 'night', until: opensAt(deal, now).getTime() },
    plan: { kind: 'closed', why: 'quiet', until: noon, quiet: { until: noon, strict: false, plan } },
    quiet: { kind: 'closed', why: 'quiet', until: at + 24 * min, quiet: { until: at + 24 * min, strict: false, plan: null } },
    done: { kind: 'closed', why: 'done', until: tomorrow },
    never: { kind: 'closed', why: 'never', until: null },
    often: { kind: 'ask', left: null, more: false },
  };
  return { pkg: DEMO_APP, deal, record: { ...NOTHING_YET, spent: 18 * min, opens: key === 'times' ? 8 : 1, passed: 1 }, others: NO_OTHERS, since: null, state: states[key] };
}
