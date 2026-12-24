/**
 * Apple's minutes (services/usageLog.ios.ts) from an iPhone that is slow, refuses or
 * never answers. On the simulator (2026-12-24) the app stayed dark over that.
 */
import type { HourOfUse } from '../iphoneUsage';

const mockPhone = {
  permission: 'data',
  answer: (async () => []) as (from: Date, to: Date) => Promise<HourOfUse[]>,
  asked: [] as { from: Date; to: Date }[],
};

jest.mock('../../native/ScreenTimeNative', () => ({
  ScreenTime: {
    permission: () => mockPhone.permission,
    usage: (from: Date, to: Date) => {
      mockPhone.asked.push({ from, to });
      return mockPhone.answer(from, to);
    },
  },
}));

type Day = { key: string; start: Date; end: Date };
let readLog: (days: Day[], now: Date) => Promise<{ days: { key: string; total: number }[]; logStart: number }>;

const NOW = new Date(2026, 11, 24, 14, 30);
const day = (d: number): Day => ({ key: `${d}`, start: new Date(2026, 11, d), end: new Date(2026, 11, d + 1) });
const today = day(24);
/** Half an hour of use at noon, every day the question is about. */
async function halfHours(from: Date, to: Date): Promise<HourOfUse[]> {
  const hours: HourOfUse[] = [];
  for (let d = 1; d <= 24; d++) {
    const start = new Date(2026, 11, d, 12).getTime();
    if (start >= from.getTime() && start < to.getTime()) hours.push({ id: 'a', start, ms: 30 * 60_000 });
  }
  return hours;
}
const total = async (...days: Day[]) => (await readLog(days, new Date())).days.map((d) => d.total);
/** What a screen gets, and how long it waited for it. */
async function waited(work: Promise<number[]>): Promise<{ total: number[]; ms: number }> {
  const start = Date.now();
  let done = null as number[] | null;
  void work.then((t) => (done = t));
  while (!done) await jest.advanceTimersByTimeAsync(100);
  return { total: done, ms: Date.now() - start };
}

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers({ now: NOW });
  Object.assign(mockPhone, { permission: 'data', answer: halfHours, asked: [] });
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- without the questions of the test before
  readLog = require('../../services/usageLog.ios').readLog;
});
afterEach(() => jest.useRealTimers());

it('asks nothing without permission', async () => {
  mockPhone.permission = 'approved';
  expect(await total(today)).toEqual([0]);
  expect(mockPhone.asked).toEqual([]);
});

it('asks Apple once when several screens want the same week', async () => {
  const [six, seven, now] = await Promise.all([
    total(...[18, 19, 20, 21, 22, 23].map(day)),
    total(...[17, 18, 19, 20, 21, 22, 23].map(day)),
    total(today),
    // Yesterday by now (14:30), from the same week.
    total({ ...day(23), end: new Date(2026, 11, 23, 14, 30) }),
  ]);
  expect(six).toEqual([30, 30, 30, 30, 30, 30]);
  expect(seven).toEqual([30, 30, 30, 30, 30, 30, 30]);
  expect(now).toEqual([30]);
  expect(mockPhone.asked).toHaveLength(2);
});

it('counts the hour that “yesterday by now” cuts in two for its share', async () => {
  expect(await total({ ...day(23), end: new Date(2026, 11, 23, 12, 20) })).toEqual([10]);
});

it('keeps an answer for half a minute, and then asks again', async () => {
  await total(today);
  await jest.advanceTimersByTimeAsync(29_000);
  await total(today);
  expect(mockPhone.asked).toHaveLength(1);
  await jest.advanceTimersByTimeAsync(2000);
  await total(today);
  expect(mockPhone.asked).toHaveLength(2);
});

it('asks again at once after an empty answer: right after permission a phone can need a moment', async () => {
  mockPhone.answer = async () => [];
  expect(await total(today)).toEqual([0]);
  mockPhone.answer = halfHours;
  expect(await total(today)).toEqual([30]);
});

it('gives what it knew when Apple refuses, or nothing', async () => {
  mockPhone.answer = async () => Promise.reject(new Error('DataStoreError error 0'));
  expect(await total(today)).toEqual([0]);
  mockPhone.answer = halfHours;
  expect(await total(today)).toEqual([30]);
  await jest.advanceTimersByTimeAsync(60_000);
  mockPhone.answer = async () => Promise.reject(new Error('DataStoreError error 0'));
  expect(await total(today)).toEqual([30]);
});

it('does not wait for ever for an Apple that says nothing', async () => {
  mockPhone.answer = () => new Promise(() => undefined);
  expect(await waited(total(today))).toMatchObject({ total: [0], ms: 8000 });
  // The question is still open: whoever comes now does not wait for it again.
  expect((await waited(total(today))).ms).toBeLessThan(200);
  // Asked again later, with less patience for a phone like this.
  await jest.advanceTimersByTimeAsync(30_000);
  expect((await waited(total(today))).ms).toBeLessThanOrEqual(1100);
  expect(mockPhone.asked).toHaveLength(2);
});

it('uses a late answer, and is patient again after it', async () => {
  let tell = (_: HourOfUse[]) => undefined as void;
  mockPhone.answer = () => new Promise((resolve) => (tell = resolve));
  expect((await waited(total(today))).total).toEqual([0]);
  tell(await halfHours(today.start, NOW));
  expect(await total(today)).toEqual([30]);
  await jest.advanceTimersByTimeAsync(60_000);
  mockPhone.answer = () => new Promise(() => undefined);
  expect(await waited(total(today))).toMatchObject({ total: [30], ms: 8000 });
});

it('never takes half a day for a whole one', async () => {
  // Read at half past two; the next morning Apple says nothing.
  expect(await total(today)).toEqual([30]);
  jest.setSystemTime(new Date(2026, 11, 25, 8));
  mockPhone.answer = async () => Promise.reject(new Error('no'));
  expect(await total(today)).toEqual([0]);
});
