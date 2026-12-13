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
} from '../format';
import { setLanguage, setLocaleHints } from '../../i18n';

describe('formatMinutes', () => {
  it('matches the designs', () => {
    expect(formatMinutes(48)).toBe('48 min');
    expect(formatMinutes(65)).toBe('1h 5m');
    expect(formatMinutes(120)).toBe('2h');
    expect(formatMinutes(0)).toBe('0 min');
  });

  it('never shows negative time', () => {
    expect(formatMinutes(-30)).toBe('0 min');
  });
});

describe('formatDuration', () => {
  it('uses the short headline form', () => {
    expect(formatDuration(233)).toBe('3h 53m');
    expect(formatDuration(40)).toBe('40m');
    expect(formatDuration(120)).toBe('2h 0m');
  });
});

describe('formatBudgetLabel', () => {
  it('writes hours out and keeps the singular right', () => {
    expect(formatBudgetLabel(30)).toBe('30 min');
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

  it('follows a 12-hour phone in English only', () => {
    setLocaleHints({ region: 'US', clock24: false });
    setLanguage('en');
    expect(formatClock(new Date(2026, 8, 21, 23, 48))).toBe('11:48 PM');
    expect(formatClock(new Date(2026, 8, 21, 0, 5))).toBe('12:05 AM');
    setLanguage('nl');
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
