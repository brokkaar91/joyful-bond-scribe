import { setLanguage } from '../../i18n';
import { screenTimeView } from '../screenTimeWidget';
import type { DayUsage } from '../usage';

const day = (key: string, total: number): DayUsage => ({ key, perPackage: {}, total });
const WEEK = [day('2026-12-07', 171), day('2026-12-08', 155), day('2026-12-09', 118), day('2026-12-10', 131), day('2026-12-11', 96), day('2026-12-12', 102), day('2026-12-13', 108)];

describe('the screen-time widget', () => {
  afterEach(() => setLanguage('en'));

  it('shows today against the usual day', () => {
    const v = screenTimeView(WEEK, 142);
    expect(v.big).toBe('1h 48m');
    expect(v.delta).toBe('▼ 34\u00a0min under your usual day');
    expect(v.deltaShort).toBe('▼ 34\u00a0min');
    expect(v.scope).toBe('Whole phone · today');
    expect(v.under).toBe(true);
    expect(v.fill).toBeCloseTo(108 / 142);
    expect(v.days).toHaveLength(7);
    expect(v.days[6]?.today).toBe(true);
  });

  it('says so when today is over the usual day, and caps the bar', () => {
    const v = screenTimeView([...WEEK.slice(0, 6), day('2026-12-13', 171)], 142);
    expect(v.delta).toBe('▲ 29\u00a0min over your usual day');
    expect(v.deltaShort).toBe('▲ 29\u00a0min');
    expect(v.under).toBe(false);
    expect(v.fill).toBe(1);
  });

  it('shows only today while there is no usual day yet', () => {
    const v = screenTimeView([day('2026-12-13', 40)], 0);
    expect(v.delta).toBe('');
    expect(v.usualLabel).toBe('');
    expect(v.usual).toBe(0);
  });

  it('speaks the app language', () => {
    setLanguage('nl');
    expect(screenTimeView(WEEK, 142).big).toBe('1u 48m');
  });
});
