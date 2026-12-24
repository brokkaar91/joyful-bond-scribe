import { timeToAskNotifications } from '../askNotifications';

const ready = { checked: true, allowed: false, onboardingDone: true, paused: true, asked: false };

describe('asking for notifications', () => {
  it('waits until a pause has shown what ScreenLimit does', () => {
    expect(timeToAskNotifications({ ...ready, paused: false })).toBe(false);
    expect(timeToAskNotifications(ready)).toBe(true);
  });

  it('never comes in the setup, never twice, and not when they are on already', () => {
    expect(timeToAskNotifications({ ...ready, onboardingDone: false })).toBe(false);
    expect(timeToAskNotifications({ ...ready, asked: true })).toBe(false);
    expect(timeToAskNotifications({ ...ready, allowed: true })).toBe(false);
  });

  it('waits until Android has said what is allowed', () => {
    expect(timeToAskNotifications({ ...ready, checked: false })).toBe(false);
  });
});
