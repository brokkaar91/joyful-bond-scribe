import { hasPlaySubscription, ownedPlan, upgradeFrom } from '../billingPlans';

const sub = (productId: string, planId: string | null = null) => ({ active: true, kind: 'subscription', productId, planId });

describe('ownedPlan', () => {
  it('is null without Premium', () => {
    expect(ownedPlan({ active: false, kind: 'free', productId: null })).toBeNull();
  });
  it('reads both ways RevenueCat names a base plan', () => {
    expect(ownedPlan(sub('screenlimit_premium', 'monthly'))).toBe('monthly');
    expect(ownedPlan(sub('screenlimit_premium:monthly'))).toBe('monthly');
    expect(ownedPlan(sub('screenlimit_premium:yearly'))).toBe('yearly');
    expect(ownedPlan({ active: true, kind: 'trial', productId: 'screenlimit_premium', planId: 'yearly' })).toBe('yearly');
  });
  it('knows student and lifetime', () => {
    expect(ownedPlan(sub('screenlimit_student:yearly'))).toBe('student');
    expect(ownedPlan({ active: true, kind: 'lifetime', productId: 'screenlimit_lifetime' })).toBe('lifetime');
  });
  it('calls anything else other (an invite reward)', () => {
    expect(ownedPlan(sub('rc_promo_premium_monthly'))).toBe('other');
  });
});

describe('switching plans', () => {
  it('replaces monthly with yearly in the same subscription', () => {
    expect(upgradeFrom('monthly', 'yearly')).toEqual({ oldProductIdentifier: 'screenlimit_premium' });
  });
  it('does nothing else', () => {
    expect(upgradeFrom('yearly', 'monthly')).toBeNull();
    expect(upgradeFrom(null, 'yearly')).toBeNull();
    expect(upgradeFrom('lifetime', 'yearly')).toBeNull();
  });
  it('offers Manage subscription only for Play subscriptions', () => {
    expect(hasPlaySubscription('monthly')).toBe(true);
    expect(hasPlaySubscription('student')).toBe(true);
    expect(hasPlaySubscription('lifetime')).toBe(false);
    expect(hasPlaySubscription('other')).toBe(false);
  });
});
