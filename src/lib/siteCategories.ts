/**
 * Recognising gambling and adult sites from the host in a browser's address
 * bar (Geoff, 2026-10-04: PK4/PK5). A short, data-only rule set: known
 * domains (Dutch and Belgian first), their own top-level domains, and a few
 * words that only ever mean one thing. Exceptions win over everything, so a
 * word inside an innocent name (alphabet.com, essex.ac.uk) never blocks.
 *
 * The native side gets the same rules (`encodeCategoryRules`) and checks them
 * with the same steps (ForegroundBus.kt), for when ScreenLimit is not running.
 */
export type SiteCategory = 'gambling' | 'adult';

export type CategoryRules = {
  /** A domain blocks itself and every subdomain. */
  domains: string[];
  /** The last part of the host: "casino" for example.casino. */
  tlds: string[];
  /** A word anywhere inside one label of the host (not the top-level domain). */
  contains: string[];
  /** A whole word between dashes in a label: "bet" in "live-bet.nl". */
  tokens: string[];
  /** Hosts (and their subdomains) that never match, whatever they contain. */
  exceptions: string[];
};

export const CATEGORY_RULES: Record<SiteCategory, CategoryRules> = {
  gambling: {
    domains: [
      // Licensed in the Netherlands, or well known here
      'hollandcasino.nl', 'toto.nl', 'jacks.nl', 'unibet.nl', 'bet365.nl', 'betcity.nl', 'leovegas.nl', 'kansino.nl',
      '711.nl', 'circus.nl', 'vbet.nl', 'tonybet.nl', 'betmgm.nl', 'betnation.nl', 'zebet.nl', 'bingoal.nl', 'starcasino.nl',
      'livescorebet.nl', 'mrgreen.nl', 'comeon.nl', 'goldenpalace.nl', 'casino777.nl', 'fairplaycasino.nl',
      'lotto.nl', 'staatsloterij.nl', 'nederlandseloterij.nl', 'eurojackpot.nl',
      // Belgium
      'napoleongames.be', 'ladbrokes.be', 'bwin.be', 'circus.be', 'unibet.be', 'betfirst.be', 'goldenpalace.be',
      'casino777.be', 'starcasino.be', 'bingoal.be', 'pmu.be', 'betway.be', 'nationale-loterij.be', 'loterie-nationale.be',
      // International
      'unibet.com', 'bet365.com', 'leovegas.com', 'bwin.com', 'pokerstars.com', 'pokerstars.eu', '888casino.com', '888poker.com',
      '888sport.com', 'betway.com', 'williamhill.com', 'paddypower.com', 'skybet.com', 'betfair.com', 'draftkings.com',
      'fanduel.com', '1xbet.com', 'mrgreen.com', 'casumo.com', 'betsson.com', 'stake.com', 'stake.us', 'roobet.com',
      'rollbit.com', 'bc.game', 'betano.com', 'bet-at-home.com', 'tipico.com', 'pinnacle.com', 'ggpoker.com',
    ],
    tlds: ['casino', 'bet', 'poker', 'bingo', 'lotto'],
    contains: ['casino', 'poker', 'roulette', 'blackjack', 'sportsbook', 'betting', 'gokken', 'gokkast', 'slotmachine', 'jackpot'],
    tokens: ['bet', 'bets', 'slots', 'casino', 'gamble', 'gambling'],
    exceptions: [],
  },
  adult: {
    domains: [
      'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 'redtube.com', 'youporn.com', 'tube8.com', 'spankbang.com',
      'eporner.com', 'onlyfans.com', 'fansly.com', 'chaturbate.com', 'stripchat.com', 'bongacams.com', 'livejasmin.com',
      'cam4.com', 'myfreecams.com', 'camsoda.com', 'brazzers.com', 'realitykings.com', 'beeg.com', 'tnaflix.com',
      'hqporner.com', 'motherless.com', 'rule34.xxx', 'e-hentai.org', 'nhentai.net', 'erome.com', 'sex.com',
      'thumbzilla.com', 'youjizz.com', 'porntrex.com', 'txxx.com', 'fapello.com', 'manyvids.com', 'clips4sale.com',
      // Dutch and Belgian
      'sexjobs.nl', 'kinky.nl', 'redlights.nl', 'hookers.nl', 'sexdate.nl', 'secondlove.nl', 'redlights.be', 'kinky.be',
    ],
    tlds: ['xxx', 'porn', 'sex', 'adult', 'sexy'],
    contains: ['porn', 'xxx', 'hentai', 'xvideo', 'xhamster', 'camgirl', 'sexcam', 'livesex', 'sextube', 'sexchat', 'sexdate', 'nsfw', 'onlyfan'],
    // Not "sex", "nude" or "escort" on their own: sexual-health sites, make-up and Ford Escort clubs.
    tokens: ['milf', 'porno'],
    exceptions: ['sexualhealth', 'sexualhealth.nl', 'sense.info', 'rutgers.nl', 'essex.ac.uk', 'sussex.ac.uk', 'middlesex.ac.uk'],
  },
};

export const SITE_CATEGORIES: SiteCategory[] = ['gambling', 'adult'];

function bare(host: string): string {
  return host.trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

const covers = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** Does this host fall under these rules? The same steps as the native side. */
export function matchesRules(host: string, rules: CategoryRules): boolean {
  const h = bare(host);
  if (!h.includes('.')) return false;
  if (rules.exceptions.some((e) => covers(h, e) || h.split('.').includes(e))) return false;
  if (rules.domains.some((d) => covers(h, d))) return true;
  const labels = h.split('.');
  const tld = labels[labels.length - 1]!;
  if (rules.tlds.includes(tld)) return true;
  const names = labels.slice(0, -1);
  if (names.some((l) => rules.contains.some((w) => l.includes(w)))) return true;
  return names.some((l) => l.split('-').some((part) => rules.tokens.includes(part)));
}

/** The category this host belongs to, among the ones switched on. */
export function categoryOf(host: string, on: readonly SiteCategory[] = SITE_CATEGORIES): SiteCategory | null {
  for (const c of on) if (matchesRules(host, CATEGORY_RULES[c])) return c;
  return null;
}

/**
 * The rules for the native side, one string per category that is on:
 * "category|domains|tlds|contains|tokens|exceptions", lists joined with ",".
 */
export function encodeCategoryRules(on: readonly SiteCategory[]): string[] {
  return on.map((c) => {
    const r = CATEGORY_RULES[c];
    return [c, r.domains, r.tlds, r.contains, r.tokens, r.exceptions].map((x) => (Array.isArray(x) ? x.join(',') : x)).join('|');
  });
}
