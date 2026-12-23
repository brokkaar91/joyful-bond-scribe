import {
  formatBudgetLabel,
  formatClock,
  formatDelta,
  formatDuration,
  formatMinutes,
  ordinal,
  weekdayLetter,
  weekdayName,
  weekdayShort,
  numberSize,
  sizeToFit,
} from '../format';
import { setLanguage, setLocaleHints } from '../../i18n';

describe('formatMinutes', () => {
  it('matches the designs', () => {
    expect(formatMinutes(48)).toBe('48\u00a0min');
    expect(formatMinutes(65)).toBe('1h 5m');
    expect(formatMinutes(120)).toBe('2h');
    expect(formatMinutes(0)).toBe('0\u00a0min');
  });

  it('never shows negative time', () => {
    expect(formatMinutes(-30)).toBe('0\u00a0min');
  });
});

describe('formatDuration', () => {
  it('uses the short headline form', () => {
    expect(formatDuration(233)).toBe('3h 53m');
    expect(formatDuration(40)).toBe('40m');
    expect(formatDuration(120)).toBe('2h 0m');
  });

  it('never writes minutes as "m" in German and French, where that means meters', () => {
    setLanguage('de');
    expect(formatDuration(40)).toBe('40\u00a0min');
    setLanguage('fr');
    expect(formatDuration(40)).toBe('40\u00a0min');
    setLanguage('nl');
    expect(formatDuration(40)).toBe('40m');
    setLanguage('en');
  });
});

describe('numberSize', () => {
  it('keeps the full size for a normal time and steps down for a long one', () => {
    expect(numberSize('1h 48m', 38)).toBe(38);
    expect(numberSize('9 h 18 min', 38)).toBeLessThan(30);
  });

  it('never gets smaller than 60%', () => {
    expect(numberSize('x'.repeat(80), 40)).toBe(24);
    expect(numberSize('', 40)).toBe(40);
  });
});

describe('sizeToFit', () => {
  it('keeps the full size where there is room, and shrinks to what there is', () => {
    expect(sizeToFit('1h 12m', 38, 139)).toBe(38);
    expect(sizeToFit('1 h 12 min', 38, 139)).toBe(24);
    expect(sizeToFit('1 h 12 min', 38, 104)).toBe(18);
  });

  it('never gets too small to read', () => {
    expect(sizeToFit('x'.repeat(80), 38, 50)).toBe(11);
  });
});

describe('formatBudgetLabel', () => {
  it('writes hours out and keeps the singular right', () => {
    expect(formatBudgetLabel(30)).toBe('30\u00a0min');
    expect(formatBudgetLabel(60)).toBe('1 hour');
    expect(formatBudgetLabel(120)).toBe('2 hours');
  });
});

describe('ordinal', () => {
  it('handles the usual suffixes', () => {
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(2)).toBe('2nd');
    expect(ordinal(3)).toBe('3rd');
    expect(ordinal(4)).toBe('4th');
    expect(ordinal(21)).toBe('21st');
  });

  it('handles the teens', () => {
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(12)).toBe('12th');
    expect(ordinal(13)).toBe('13th');
    expect(ordinal(111)).toBe('111th');
  });
});

describe('formatClock', () => {
  it('is 24-hour and zero-padded', () => {
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('23:48');
    expect(formatClock(new Date(2026, 8, 21, 7, 5))).toBe('07:05');
    expect(formatClock(new Date(2026, 8, 21, 0, 0))).toBe('00:00');
  });

  it('uses AM/PM only in a 12-hour country, on a 12-hour phone, in English', () => {
    setLocaleHints({ region: 'US', clock24: false });
    setLanguage('en');
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('11:48 PM');
    expect(formatClock(new Date(2026, 8, 21, 0, 5))).toBe('12:05 AM');
    setLanguage('nl');
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('23:48');
    // English in the Netherlands or the UK keeps 24 hours, whatever the phone says.
    setLanguage('en');
    setLocaleHints({ region: 'NL', clock24: false });
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('23:48');
    setLocaleHints({ region: 'GB', clock24: false });
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('23:48');
    // An American phone set to 24 hours keeps them.
    setLocaleHints({ region: 'US', clock24: true });
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('23:48');
    setLanguage('en');
    setLocaleHints({ region: null, clock24: true });
  });
});

describe('formatDelta', () => {
  it('signs the change with a real minus sign', () => {
    expect(formatDelta(80, 100)).toBe('−20%');
    expect(formatDelta(108, 100)).toBe('+8%');
    expect(formatDelta(100, 100)).toBe('0%');
  });

  it('copes with no history to compare against', () => {
    expect(formatDelta(0, 0)).toBe('0%');
    expect(formatDelta(50, 0)).toBe('new');
  });
});

describe('in Dutch', () => {
  beforeEach(() => setLanguage('nl'));
  afterEach(() => setLanguage('en'));

  it('writes hours with u and ordinals with e', () => {
    expect(formatMinutes(65)).toBe('1u 5m');
    expect(formatDuration(233)).toBe('3u 53m');
    expect(formatBudgetLabel(60)).toBe('1 uur');
    expect(ordinal(3)).toBe('3e');
  });

  it('names weekdays in Dutch, Sunday first', () => {
    expect(weekdayName(1)).toBe('maandag');
    expect(weekdayShort(0)).toBe('zo');
    expect(weekdayLetter(4)).toBe('D');
  });
});
