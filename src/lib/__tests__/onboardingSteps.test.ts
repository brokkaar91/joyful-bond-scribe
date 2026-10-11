import { onboardingOrder } from '../onboardingSteps';

describe('the onboarding steps', () => {
  it('has no "three moves" step and ends with the shield and done', () => {
    const order = onboardingOrder(false);
    expect(order).not.toContain('ai');
    expect(order.slice(-2)).toEqual(['shield', 'done']);
    expect(order).toHaveLength(10);
  });

  it('adds the Think first step after the pact only when it ships', () => {
    const order = onboardingOrder(true);
    expect(order[order.indexOf('pact') + 1]).toBe('ai');
    expect(order).toHaveLength(11);
  });
});
