import {
  FOCUS_STOPS,
  STRICT_STOPS,
  durationLabel,
  indexAt,
  lastAllowed,
  nearestIndex,
  positionOf,
  wheelIndex,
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

describe('wheelIndex', () => {
  it('rests on the nearest whole row', () => {
    expect(wheelIndex(0, 40, 24)).toBe(0);
    expect(wheelIndex(19 * 40, 40, 24)).toBe(19);
    expect(wheelIndex(19 * 40 + 19, 40, 24)).toBe(19);
    expect(wheelIndex(19 * 40 + 21, 40, 24)).toBe(20);
  });

  it('stays within the list when scrolled past an end', () => {
    expect(wheelIndex(-60, 40, 24)).toBe(0);
    expect(wheelIndex(5000, 40, 24)).toBe(23);
    expect(wheelIndex(100, 0, 24)).toBe(0);
  });
});
