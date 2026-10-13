import { byRelevance, preselect, selectedMinutes, splitTop, type RankedApp } from '../appRanking';

const app = (packageName: string, dailyMinutes: number, pulls = true, known = false): RankedApp => ({
  packageName,
  label: packageName,
  dailyMinutes,
  pulls,
  known,
});

// Geoff's phone, 2026-10-13: Instagram far ahead, Gmail and Meet among the "social" apps.
const phone = [
  app('facebook', 13, true, true),
  app('gmail', 4, false),
  app('instagram', 175, true, true),
  app('linkedin', 0, false),
  app('meet', 0, false),
  app('youtube', 48, true, true),
  app('whatsapp', 90, false),
  app('tiktok', 31, true, true),
  app('reddit', 9, true, true),
  app('pinterest', 2, true, true),
];

describe('preselect', () => {
  it('switches on the three most-used apps that pull', () => {
    expect([...preselect(phone)]).toEqual(['instagram', 'youtube', 'tiktok']);
  });

  it('never switches on chat, e-mail or calls, however much they are used', () => {
    expect(preselect(phone).has('whatsapp')).toBe(false);
    expect(preselect(phone, 10).has('gmail')).toBe(false);
  });

  it('skips apps that were not used', () => {
    expect(preselect([app('instagram', 30, true, true), app('linkedin', 0)], 3)).toEqual(new Set(['instagram']));
  });

  it('falls back to the known scrollers when nothing was measured', () => {
    const fresh = [app('instagram', 0, true, true), app('notes', 0, true), app('tiktok', 0, true, true)];
    expect(preselect(fresh)).toEqual(new Set(['instagram', 'tiktok']));
  });
});

describe('splitTop', () => {
  it('puts the five apps that pull most on top, by time', () => {
    const { top, rest } = splitTop(phone, preselect(phone));
    expect(top.map((a) => a.packageName)).toEqual(['instagram', 'youtube', 'tiktok', 'facebook', 'reddit']);
    expect(rest.map((a) => a.packageName)).toEqual(['pinterest', 'whatsapp', 'gmail', 'linkedin', 'meet']);
  });

  it('keeps an app switched on further down on top', () => {
    const { top } = splitTop(phone, new Set(['instagram', 'pinterest']));
    expect(top.map((a) => a.packageName)).toContain('pinterest');
  });
});

describe('byRelevance', () => {
  it('puts apps that pull before chat and mail, however much those are used', () => {
    expect(byRelevance(phone).map((a) => a.packageName)).toEqual([
      'instagram', 'youtube', 'tiktok', 'facebook', 'reddit', 'pinterest', 'whatsapp', 'gmail', 'linkedin', 'meet',
    ]);
  });
});

describe('selectedMinutes', () => {
  it('adds up the apps switched on', () => {
    expect(selectedMinutes(phone, preselect(phone))).toBe(254);
  });
});
