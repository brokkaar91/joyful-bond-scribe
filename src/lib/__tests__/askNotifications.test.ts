import { ASK_TIMES, NEVER_ASKED, timeToAskNotifications } from '../askNotifications';

const ready = { canAsk: true, headsUp: true, asked: NEVER_ASKED };

describe('asking for notifications when a turn ends', () => {
  it('asks the first time the minutes run out', () => {
    expect(timeToAskNotifications(ready)).toBe(true);
  });

  it('not when they are on, or when Android would show nothing', () => {
    expect(timeToAskNotifications({ ...ready, canAsk: false })).toBe(false);
  });

  it('not when they switched off the message it would be for', () => {
    expect(timeToAskNotifications({ ...ready, headsUp: false })).toBe(false);
  });

  it('never again after an answer, and passing it over a few times is one too', () => {
    expect(timeToAskNotifications({ ...ready, asked: { shown: 1, answered: true } })).toBe(false);
    expect(timeToAskNotifications({ ...ready, asked: { shown: ASK_TIMES - 1, answered: false } })).toBe(true);
    expect(timeToAskNotifications({ ...ready, asked: { shown: ASK_TIMES, answered: false } })).toBe(false);
  });
});
