import {
  durationLabel,
  indexAt,
  nearestIndex,
  positionOf,
  wheelIndex,
} from '../slider';

describe('duration stops', () => {
  it('find the nearest stop for any value', () => {
    const stops = [15, 30, 60, 120];
    expect([1, 30, 50, 1000].map((v) => stops[nearestIndex(stops, v)])).toEqual([15, 30, 60, 120]);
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
