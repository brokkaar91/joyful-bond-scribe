import { matchSite, normalizeSite } from '../sites';

describe('normalizeSite', () => {
  it('turns what people type into a bare host', () => {
    expect(normalizeSite('https://www.Reddit.com/r/all?x=1')).toBe('reddit.com');
    expect(normalizeSite('  x.com ')).toBe('x.com');
    expect(normalizeSite('m.youtube.com:443/watch')).toBe('m.youtube.com');
  });

  it('refuses things that are not a website address', () => {
    expect(normalizeSite('')).toBeNull();
    expect(normalizeSite('reddit')).toBeNull();
    expect(normalizeSite('funny cats')).toBeNull();
    expect(normalizeSite('bad_host.com')).toBeNull();
    expect(normalizeSite('site.c')).toBeNull();
    expect(normalizeSite('..com')).toBeNull();
  });
});

describe('matchSite', () => {
  const blocked = ['reddit.com', 'x.com'];

  it('covers the site and its subdomains', () => {
    expect(matchSite('reddit.com', blocked)).toBe('reddit.com');
    expect(matchSite('old.reddit.com', blocked)).toBe('reddit.com');
    expect(matchSite('www.x.com', blocked)).toBe('x.com');
  });

  it('never covers a different site that merely ends the same', () => {
    expect(matchSite('notreddit.com', blocked)).toBeNull();
    expect(matchSite('box.com', blocked)).toBeNull();
    expect(matchSite('wikipedia.org', blocked)).toBeNull();
  });
});
