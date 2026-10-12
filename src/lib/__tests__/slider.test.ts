import {
  FOCUS_STOPS,
  STRICT_STOPS,
  durationLabel,
  hourAt,
  hourPosition,
  indexAt,
  lastAllowed,
  nearerThumb,
  nearestIndex,
  positionOf,
  rangeSpans,
} from '../slider';

describe('duration stops', () => {
  it('run from short to long, finer at the start', () => {
    expect(STRICT_STOPS[0]).toBe(15);
    expect(STRICT_STOPS.at(-1)).toBe(720);
    expect(STRICT_STOPS).toContain(150);
    expect(FOCUS_STOPS[0]).toBe(5);
    expect(FOCUS_STOPS).toContain(25);
    expect(FOCUS_STOPS.at(-1)).toBe(240);
    for (const stops of [STRICT_STOPS, FOCUS_STOPS]) {
      for (let i = 1; i < stops.length; i++) expect(stops[i]!).toBeGreaterThan(stops[i - 1]!);
    }
  });

  it('find the nearest stop for any value', () => {
    expect(STRICT_STOPS[nearestIndex(STRICT_STOPS, 150)]).toBe(150);
    expect(STRICT_STOPS[nearestIndex(STRICT_STOPS, 1000)]).toBe(720);
    expect(STRICT_STOPS[nearestIndex(STRICT_STOPS, 1)]).toBe(15);
  });

  it('turn a finger position into a stop and back', () => {
    expect(indexAt(0, 10)).toBe(0);
    expect(indexAt(1, 10)).toBe(9);
    expect(indexAt(-0.2, 10)).toBe(0);
    expect(indexAt(1.4, 10)).toBe(9);
    expect(indexAt(0.5, 11)).toBe(5);
    expect(positionOf(5, 11)).toBe(0.5);
    expect(positionOf(0, 1)).toBe(0);
  });

  it('lock the stops above the free limit', () => {
    expect(FOCUS_STOPS[lastAllowed(FOCUS_STOPS, 25)]).toBe(25);
    expect(lastAllowed(FOCUS_STOPS)).toBe(FOCUS_STOPS.length - 1);
  });

  it('label durations', () => {
    expect(durationLabel(45)).toBe('45m');
    expect(durationLabel(120)).toBe('2h');
    expect(durationLabel(150)).toBe('2h 30m');
  });
});

describe('block hours', () => {
  it('put midnight as an end at the far right', () => {
    expect(hourPosition(0, true)).toBe(1);
    expect(hourPosition(0, false)).toBe(0);
    expect(hourPosition(12, false)).toBe(0.5);
  });

  it('turn a finger into an hour', () => {
    expect(hourAt(9 / 24, false)).toBe(9);
    expect(hourAt(1, false)).toBe(23);
    expect(hourAt(1, true)).toBe(0);
    expect(hourAt(0, true)).toBe(1);
  });

  it('fill one span by day and two through the night', () => {
    expect(rangeSpans(9, 17)).toEqual([[9 / 24, 17 / 24]]);
    expect(rangeSpans(22, 7)).toEqual([[22 / 24, 1], [0, 7 / 24]]);
    expect(rangeSpans(22, 0)).toEqual([[22 / 24, 1]]);
    expect(rangeSpans(9, 9)).toEqual([]);
  });

  it('grab the nearer thumb', () => {
    expect(nearerThumb(0.3, 9, 17)).toBe('from');
    expect(nearerThumb(0.8, 9, 17)).toBe('to');
  });
});
