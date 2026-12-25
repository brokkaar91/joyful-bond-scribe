import { FEATURES } from '../../config/features';
import { AFTER_EVENINGS, ONBOARDING_STEPS, STEP, onboardingOrder } from '../onboardingSteps';

describe('the onboarding steps', () => {
  it('leaves out the AI step while Think first is off', () => {
    expect(FEATURES.ai).toBe(false);
    expect(onboardingOrder(false)).not.toContain('ai');
    expect(onboardingOrder(true)).toContain('ai');
    expect(onboardingOrder(false)).not.toContain('deal');
    expect(onboardingOrder(false, false, true)).toEqual(['access', 'reveal', 'years', 'moves', 'apps', 'deal', 'shield', 'widget', 'done']);
    expect(ONBOARDING_STEPS).toBe(10);
    expect(AFTER_EVENINGS).toBe('/onboarding/shield');
  });

  it('numbers the shown steps 1 to the end, without a gap', () => {
    expect(STEP.access).toBe(1);
    expect(STEP.evenings).toBe(7);
    expect(STEP.shield).toBe(8);
    expect(STEP.widget).toBe(9);
    expect(STEP.done).toBe(ONBOARDING_STEPS);
  });
});
