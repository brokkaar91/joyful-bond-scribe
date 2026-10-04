import { categoryOf, encodeCategoryRules, matchesRules, CATEGORY_RULES } from '../siteCategories';

describe('recognising gambling and adult sites', () => {
  it.each([
    ['hollandcasino.nl', 'gambling'],
    ['www.toto.nl', 'gambling'],
    ['sport.unibet.nl', 'gambling'],
    ['m.bet365.com', 'gambling'],
    ['napoleongames.be', 'gambling'],
    ['lucky.casino', 'gambling'],
    ['bestonlinecasino.org', 'gambling'],
    ['live-bet.nl', 'gambling'],
    ['pokerkamer.nl', 'gambling'],
    ['pornhub.com', 'adult'],
    ['nl.xhamster.com', 'adult'],
    ['onlyfans.com', 'adult'],
    ['sexjobs.nl', 'adult'],
    ['anything.xxx', 'adult'],
    ['gratisporno-films.nl', 'adult'],
    ['my-sexcam-site.com', 'adult'],
  ])('%s is %s', (host, category) => {
    expect(categoryOf(host)).toBe(category);
  });

  it.each([
    'alphabet.com',
    'tibet.net',
    'betterhelp.com',
    'beta.openai.com',
    'essex.ac.uk',
    'middlesex.ac.uk',
    'sexualhealth.nl',
    'sense.info',
    'ford-escort-club.nl',
    'nude-lipstick.com',
    'pokemon.com',
    'nos.nl',
    'google.com',
    'reddit.com',
    'wikipedia.org',
    'localhost',
  ])('%s is neither', (host) => {
    expect(categoryOf(host)).toBeNull();
  });

  it('only checks the categories that are switched on', () => {
    expect(categoryOf('pornhub.com', ['gambling'])).toBeNull();
    expect(categoryOf('toto.nl', ['adult'])).toBeNull();
    expect(categoryOf('toto.nl', [])).toBeNull();
  });

  it('exceptions win over every other rule', () => {
    expect(matchesRules('casino.example.nl', { ...CATEGORY_RULES.gambling, exceptions: ['example.nl'] })).toBe(false);
  });

  it('encodes the rules for the native side, one line per category', () => {
    const [line] = encodeCategoryRules(['adult']);
    const parts = line!.split('|');
    expect(parts[0]).toBe('adult');
    expect(parts).toHaveLength(6);
    expect(parts[1]!.split(',')).toContain('pornhub.com');
    expect(line).not.toMatch(/\s/);
  });
});
