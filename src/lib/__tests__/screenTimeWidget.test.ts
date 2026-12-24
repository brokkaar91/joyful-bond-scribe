import { setLanguage } from '../../i18n';
import { fits, screenTimeView } from '../screenTimeWidget';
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
    expect(v.label).toBe('Total screen time');
    expect(v.scope).toBe('Today');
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

  it('writes a large difference in hours', () => {
    expect(screenTimeView([day('2026-12-13', 30)], 343).delta).toMatch(/^▼ 5h.13m under your usual day$/);
    expect(screenTimeView([day('2026-12-13', 643)], 142).deltaShort).toMatch(/^▲ 8h.21m$/);
    expect(screenTimeView([day('2026-12-13', 82)], 142).deltaShort).toMatch(/^▼ 1h.0m$/);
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
    expect(screenTimeView(WEEK, 142).label).toBe('Totale schermtijd');
  });

  it('knows where its name fits on one line', () => {
    // Real widths in Android's Roboto Bold at 12 dp: 93, 94, 129 and 106.
    const widths = { en: 93, nl: 94, de: 129, fr: 106 } as const;
    for (const lang of ['en', 'nl', 'de', 'fr'] as const) {
      setLanguage(lang);
      const { label } = screenTimeView(WEEK, 142);
      expect(fits(label, 12, widths[lang] - 1)).toBe(false);
      expect(fits(label, 12, widths[lang] * 1.12)).toBe(true);
    }
  });

  it('knows when a sentence needs more than two lines', () => {
    const { delta } = screenTimeView(WEEK, 142);
    expect(fits(delta, 12, 100, 2)).toBe(true);
    expect(fits(delta, 14.4, 100, 2)).toBe(false);
  });
});
