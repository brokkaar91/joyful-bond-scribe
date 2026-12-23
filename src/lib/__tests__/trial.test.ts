import { FREE_ENTITLEMENT, type Entitlement } from '../premium';
import { TRIAL_REMINDER_MS, diamondState, isMonth, trialBadge, trialButton, trialReminder, welcomeToPremium } from '../trial';

const DAY = 24 * 60 * 60 * 1000;
// Tuesday 22 December 2026, 14:00.
const START = new Date(2026, 11, 22, 14, 0);
const trial: Entitlement = {
  active: true,
  kind: 'trial',
  expiresAt: START.getTime() + 30 * DAY,
  willRenew: true,
  productId: 'screenlimit_premium',
  checkedAt: START.getTime(),
};

describe('how long the trial is', () => {
  it('calls 28 to 31 days a month, however Google Play writes it', () => {
    expect([28, 30, 31].every(isMonth)).toBe(true);
    expect([7, 14, 27, 32].some(isMonth)).toBe(false);
  });

  it('names what Google Play really offers, never a month that is not there', () => {
    expect(trialBadge(30)).toBe('1 MONTH FREE');
    expect(trialBadge(7)).toBe('7 DAYS FREE');
    expect(trialButton(30)).toBe('Start my free month');
    expect(trialButton(7)).toBe('Start my free trial');
  });
});

describe('welcomeToPremium', () => {
  it('says until when the free month lasts, and that a reminder comes', () => {
    const m = welcomeToPremium(trial, START.getTime(), true);
    expect(m.title).toBe('Your free month has started');
    expect(m.body).toContain('free until 21 January');
    expect(m.body).toContain('two days before');
    expect(m.ask).toBe(false);
  });

  it('asks for notifications when that reminder could not arrive, and only then', () => {
    const m = welcomeToPremium(trial, START.getTime(), false);
    expect(m.body).toContain('Allow notifications');
    expect(m.ask).toBe(true);
    expect(welcomeToPremium({ ...trial, kind: 'subscription' }, START.getTime(), false).ask).toBe(false);
  });

  it('does not call a shorter trial a month, and names no date once it is paid', () => {
    expect(welcomeToPremium({ ...trial, expiresAt: START.getTime() + 7 * DAY }, START.getTime(), true).title).toBe('Your free trial has started');
    const paid = welcomeToPremium({ ...trial, kind: 'lifetime', expiresAt: null }, START.getTime(), true);
    expect(paid.title).toBe('Premium is on');
    expect(paid.body).not.toContain('until');
  });
});

describe('trialReminder', () => {
  it('comes two days before the first payment, with the price and the day', () => {
    const r = trialReminder(trial, '€39.99', START.getTime())!;
    expect(r.at).toBe(trial.expiresAt! - TRIAL_REMINDER_MS);
    expect(r.body).toContain('€39.99 a year');
    expect(r.body).toContain('Thursday'); // 21 January 2027
    expect(r.body).toContain('Cancel in Google Play');
  });

  it('never comes at night, and never later than two days before', () => {
    for (const hour of [0, 3, 8, 21, 23]) {
      const end = new Date(2027, 0, 21, hour, 30).getTime();
      const at = new Date(trialReminder({ ...trial, expiresAt: end }, '€39.99', START.getTime())!.at);
      expect(at.getHours()).toBe(20);
      expect(at.getTime()).toBeLessThanOrEqual(end - TRIAL_REMINDER_MS);
      expect(end - TRIAL_REMINDER_MS - at.getTime()).toBeLessThan(DAY);
    }
  });

  it('stays away when nothing will be charged, or when its moment has passed', () => {
    const now = START.getTime();
    expect(trialReminder({ ...trial, willRenew: false }, '€39.99', now)).toBeNull();
    expect(trialReminder({ ...trial, kind: 'subscription' }, '€39.99', now)).toBeNull();
    expect(trialReminder({ ...trial, kind: 'lifetime', expiresAt: null }, '€39.99', now)).toBeNull();
    expect(trialReminder(FREE_ENTITLEMENT, '€39.99', now)).toBeNull();
    expect(trialReminder(trial, '€39.99', now + 29 * DAY)).toBeNull();
  });
});

describe('diamondState (PD3)', () => {
  it('invites to try, with the free month only for whoever never had Premium', () => {
    expect(diamondState(false, FREE_ENTITLEMENT, false)).toEqual({ kind: 'try', free: true });
    expect(diamondState(false, FREE_ENTITLEMENT, true)).toEqual({ kind: 'try', free: false });
  });

  it('says until when it is free, the whole month and not only the first week', () => {
    expect(diamondState(true, trial, true)).toEqual({ kind: 'trial', until: trial.expiresAt });
  });

  it('is plain Premium once paid, for life, or in a test build', () => {
    expect(diamondState(true, { ...trial, kind: 'subscription' }, true)).toEqual({ kind: 'premium' });
    expect(diamondState(true, { ...trial, kind: 'lifetime', expiresAt: null }, true)).toEqual({ kind: 'premium' });
    expect(diamondState(true, FREE_ENTITLEMENT, false)).toEqual({ kind: 'premium' });
  });
});
