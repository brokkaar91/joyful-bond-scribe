import { switchSteps } from '../switchSteps';

describe('what to tap in Android', () => {
  const texts = (m: string) => switchSteps('accessibility', m).map((s) => s.type);
  it('goes one page deeper on Samsung and Xiaomi', () => {
    expect(texts('samsung')).toEqual(['row', 'app', 'switch', 'button']);
    expect(texts('Xiaomi')).toEqual(['row', 'app', 'switch', 'button']);
    expect(texts('Google')).toEqual(['app', 'switch', 'button']);
    expect(texts('unknown')).toEqual(['app', 'switch', 'button']);
  });
  it('is one or two taps for the other switches', () => {
    expect(switchSteps('usage', 'samsung')).toHaveLength(1);
    expect(switchSteps('overlay', 'samsung')).toHaveLength(1);
    expect(switchSteps('overlay', 'google')).toHaveLength(2);
  });
});
