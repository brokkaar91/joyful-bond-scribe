import { bandFor, buildHeatmap, busiestBand, dayInitials, formatWeekRange, weekKey } from '../week';

describe('bandFor', () => {
  it('splits the day into the four bands from the design', () => {
    expect(bandFor(new Date(2026, 8, 21, 8))).toBe('morning');
    expect(bandFor(new Date(2026, 8, 21, 14))).toBe('midday');
    expect(bandFor(new Date(2026, 8, 21, 20))).toBe('evening');
    expect(bandFor(new Date(2026, 8, 21, 23))).toBe('late');
  });

  it('counts the small hours as late, not as morning', () => {
    expect(bandFor(new Date(2026, 8, 21, 2))).toBe('late');
    expect(bandFor(new Date(2026, 8, 21, 5, 59))).toBe('late');
    expect(bandFor(new Date(2026, 8, 21, 6))).toBe('morning');
  });
});

describe('buildHeatmap', () => {
  const now = new Date(2026, 8, 21, 12);

  it('builds a 7 × 4 grid', () => {
    const { days, cells } = buildHeatmap([], 7, now);
    expect(days).toHaveLength(7);
    expect(cells).toHaveLength(28);
  });

  it('counts events into the right cell', () => {
    const events = [
      { ts: new Date(2026, 8, 21, 23, 10).getTime() },
      { ts: new Date(2026, 8, 21, 23, 40).getTime() },
      { ts: new Date(2026, 8, 20, 9, 0).getTime() },
    ];
    const { cells, max } = buildHeatmap(events, 7, now);
    const late21 = cells.find((c) => c.day === '2026-09-21' && c.band === 'late');
    expect(late21?.count).toBe(2);
    expect(cells.find((c) => c.day === '2026-09-20' && c.band === 'morning')?.count).toBe(1);
    expect(max).toBe(2);
  });

  it('ignores events outside the window', () => {
    const events = [{ ts: new Date(2026, 7, 1, 10).getTime() }];
    const { cells, max } = buildHeatmap(events, 7, now);
    expect(max).toBe(0);
    expect(cells.every((c) => c.count === 0)).toBe(true);
  });
});

describe('busiestBand', () => {
  it('finds the band with most reaches', () => {
    const { cells } = buildHeatmap(
      [
        { ts: new Date(2026, 8, 21, 23).getTime() },
        { ts: new Date(2026, 8, 20, 23).getTime() },
        { ts: new Date(2026, 8, 19, 9).getTime() },
      ],
      7,
      new Date(2026, 8, 21, 12),
    );
    expect(busiestBand(cells)).toEqual({ band: 'late', count: 2 });
  });

  it('returns nothing when there is nothing to report', () => {
    const { cells } = buildHeatmap([], 7, new Date(2026, 8, 21));
    expect(busiestBand(cells)).toBeNull();
  });
});

describe('week labels', () => {
  it('keys a week by its Monday', () => {
    expect(weekKey(new Date(2026, 8, 24))).toBe('2026-09-21');
    expect(weekKey(new Date(2026, 8, 27))).toBe('2026-09-21');
  });

  it('formats a week inside one month', () => {
    expect(formatWeekRange(new Date(2026, 8, 21))).toBe('21 – 27 September');
  });

  it('formats a week that crosses a month', () => {
    expect(formatWeekRange(new Date(2026, 8, 28))).toBe('28 Sept – 4 October');
  });

  it('labels the columns Mon first', () => {
    expect(dayInitials(['2026-09-21', '2026-09-27'])).toEqual(['Mo', 'Su']);
  });
});
