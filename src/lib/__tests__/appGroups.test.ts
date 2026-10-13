import { groupApps, groupFor, toRanked } from '../appGroups';

describe('groupFor', () => {
  it('uses our own lists for well-known apps', () => {
    expect(groupFor('com.instagram.android')).toBe('social');
    expect(groupFor('com.google.android.youtube', 4)).toBe('video');
    expect(groupFor('com.whatsapp', 4)).toBe('messaging');
    expect(groupFor('com.openai.chatgpt')).toBe('ai');
    expect(groupFor('com.android.chrome')).toBe('browsers');
    expect(groupFor('com.bol.shop')).toBe('shopping');
  });

  it("falls back to Android's own category, then Other", () => {
    expect(groupFor('com.supercell.clashroyale', 0)).toBe('games');
    expect(groupFor('nl.some.news', 5)).toBe('news');
    expect(groupFor('com.unknown.app', 4)).toBe('social');
    expect(groupFor('com.unknown.app', 7)).toBe('productivity');
    expect(groupFor('com.unknown.app')).toBe('other');
    expect(groupFor('com.unknown.app', -1)).toBe('other');
  });
});

describe('groupApps', () => {
  const apps = [
    { packageName: 'com.whatsapp', label: 'WhatsApp' },
    { packageName: 'com.instagram.android', label: 'Instagram' },
    { packageName: 'com.facebook.katana', label: 'Facebook' },
    { packageName: 'com.supercell.clashroyale', label: 'Clash Royale' },
    { packageName: 'com.calc', label: 'Calculator' },
  ];

  it('orders the groups, and each group by use', () => {
    const groups = groupApps(apps, {
      categories: { 'com.supercell.clashroyale': 0 },
      minutes: { 'com.facebook.katana': 109, 'com.instagram.android': 371 },
    });
    expect(groups.map((g) => g.key)).toEqual(['social', 'games', 'messaging', 'other']);
    expect(groups[0]!.apps.map((a) => a.label)).toEqual(['Instagram', 'Facebook']);
  });

  it('searches by name', () => {
    const groups = groupApps(apps, { query: 'insta' });
    expect(groups).toHaveLength(1);
    expect(groups[0]!.apps[0]!.label).toBe('Instagram');
  });
});

describe('LinkedIn and toRanked', () => {
  it('keeps LinkedIn with the other apps, even when Android calls it social', () => {
    expect(groupFor('com.linkedin.android', 4)).toBe('productivity');
  });

  it('marks what pulls, what is known and how long each is used', () => {
    const [insta, mail, linkedin] = toRanked(
      [
        { packageName: 'com.instagram.android', label: 'Instagram' },
        { packageName: 'com.google.android.gm', label: 'Gmail' },
        { packageName: 'com.linkedin.android', label: 'LinkedIn' },
      ],
      { 'com.instagram.android': 120, 'com.google.android.gm': 40 },
      { 'com.google.android.gm': 4 },
    );
    expect(insta).toMatchObject({ pulls: true, known: true, dailyMinutes: 120 });
    expect(mail).toMatchObject({ pulls: false, known: false, dailyMinutes: 40 });
    expect(linkedin).toMatchObject({ pulls: false, dailyMinutes: 0 });
  });
});
