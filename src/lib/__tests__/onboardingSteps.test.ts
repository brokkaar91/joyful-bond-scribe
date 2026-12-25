import { FEATURES } from '../../config/features';
import { AFTER_DEAL, ONBOARDING_STEPS, STEP, onboardingOrder } from '../onboardingSteps';

describe('the onboarding steps', () => {
  it('ask one question, and leave out the AI step while Think first is off', () => {
    expect(FEATURES.ai).toBe(false);
    expect(onboardingOrder(true)).toContain('ai');
    expect(onboardingOrder(false)).toEqual(['access', 'reveal', 'years', 'moves', 'apps', 'deal', 'shield', 'widget', 'done']);
    expect(onboardingOrder(false, true).at(-1)).toBe('account');
    expect(ONBOARDING_STEPS).toBe(9);
    expect(AFTER_DEAL).toBe('/onboarding/shield');
  });

  it('are numbered 1 to the end, without a gap', () => {
    expect(STEP.access).toBe(1);
    expect(STEP.deal).toBe(6);
    expect(STEP.shield).toBe(7);
    expect(STEP.widget).toBe(8);
    expect(STEP.done).toBe(ONBOARDING_STEPS);
  });
});
