import { language, tr, type Language } from '@/i18n';
import type { SiteCategory } from '@/lib/siteCategories';

/**
 * "Talk to someone" on the gambling and adult site screens (PK4/PK5). Real,
 * free, anonymous places in the Netherlands, Belgium, Germany, Austria,
 * Switzerland and France; we only point the way and never claim to treat
 * anything (CLAUDE.md rule 6). Every address was checked on 2026-12-13; check
 * them again before launch (docs/DECISIONS.md, 2026-10-04 and 2026-12-13).
 */
export type HelpCountry = 'NL' | 'BE' | 'DE' | 'AT' | 'CH' | 'FR';

export type HelpLine = {
  id: string;
  name: string;
  what: () => string;
  url: string;
  /** Shown first for these categories; every line shows for both. */
  about: SiteCategory | 'any';
  country: HelpCountry;
};

export const HELP_LINES: HelpLine[] = [
  {
    id: 'loket-kansspel',
    name: 'Loket Kansspel',
    what: () => tr('About gambling: free and anonymous, by chat, phone or mail'),
    url: 'https://www.loketkansspel.nl',
    about: 'gambling',
    country: 'NL',
  },
  {
    id: 'cruks',
    name: 'Cruks',
    what: () => tr('Close every legal Dutch gambling site to yourself, for 6 months or longer'),
    url: 'https://cruks.kansspelautoriteit.nl',
    about: 'gambling',
    country: 'NL',
  },
  {
    id: 'epis',
    name: 'EPIS',
    what: () => tr('The Belgian register: gambling sites and casinos turn you away'),
    url: 'https://www.gamingcommission.be',
    about: 'gambling',
    country: 'BE',
  },
  {
    id: 'luisterlijn',
    name: 'De Luisterlijn',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.deluisterlijn.nl',
    about: 'any',
    country: 'NL',
  },
  {
    id: 'tele-onthaal',
    name: 'Tele-Onthaal',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.tele-onthaal.be',
    about: 'any',
    country: 'BE',
  },
  {
    id: 'check-dein-spiel',
    name: 'Check dein Spiel',
    what: () => tr('About gambling: free and anonymous, by phone, chat or an online programme'),
    url: 'https://www.check-dein-spiel.de',
    about: 'gambling',
    country: 'DE',
  },
  {
    id: 'oasis',
    name: 'OASIS',
    what: () => tr('The German block list: legal gambling sites and arcades turn you away, for at least 3 months'),
    url: 'https://rp-darmstadt.hessen.de/sicherheit-und-kommunales/gluecksspiel/spielersperrsystem-oasis',
    about: 'gambling',
    country: 'DE',
  },
  {
    id: 'joueurs-info-service',
    name: 'Joueurs Info Service',
    what: () => tr('About gambling: free and anonymous, by phone or chat, every day until 2 at night'),
    url: 'https://www.joueurs-info-service.fr',
    about: 'gambling',
    country: 'FR',
  },
  {
    id: 'anj',
    name: 'Interdiction volontaire de jeux',
    what: () => tr('Close every legal French gambling site and casino to yourself, for 3 years'),
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F15814',
    about: 'gambling',
    country: 'FR',
  },
  {
    id: 'telefonseelsorge-de',
    name: 'TelefonSeelsorge',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.telefonseelsorge.de',
    about: 'any',
    country: 'DE',
  },
  {
    id: 'telefonseelsorge-at',
    name: 'TelefonSeelsorge 142',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.telefonseelsorge.at',
    about: 'any',
    country: 'AT',
  },
  {
    id: 'dargebotene-hand',
    name: 'Die Dargebotene Hand 143',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.143.ch',
    about: 'any',
    country: 'CH',
  },
  {
    id: 'sos-amitie',
    name: 'SOS Amitié',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://www.sosamitie.org',
    about: 'any',
    country: 'FR',
  },
  {
    id: 'tele-accueil',
    name: 'Télé-Accueil 107',
    what: () => tr('Someone who listens, day and night, anonymous'),
    url: 'https://tele-accueil.be',
    about: 'any',
    country: 'BE',
  },
];

/** The countries each app language speaks to; English falls back to the Netherlands and Belgium. */
const COUNTRIES: Record<Language, HelpCountry[]> = {
  en: ['NL', 'BE'],
  nl: ['NL', 'BE'],
  de: ['DE', 'AT', 'CH'],
  fr: ['FR', 'BE'],
};

/** Tele-Onthaal is for Dutch speakers in Belgium, Télé-Accueil for French speakers. */
const LANGUAGE_ONLY: Record<string, Language[]> = { 'tele-onthaal': ['nl', 'en'], 'tele-accueil': ['fr'] };

/**
 * The lines for this screen: the phone's own country when we have lines for
 * it, otherwise the countries of the app language. The ones about this
 * category first, then the rest.
 */
export function helpLinesFor(category: SiteCategory | null, lang: Language = language(), region: string | null = null): HelpLine[] {
  const known = HELP_LINES.some((l) => l.country === region);
  const countries = known && region ? [region as HelpCountry] : COUNTRIES[lang];
  const lines = HELP_LINES.filter((l) => {
    if (!countries.includes(l.country)) return false;
    const only = LANGUAGE_ONLY[l.id];
    return !only || known || only.includes(lang);
  });
  const rank = (l: HelpLine) => (l.about === category ? 0 : l.about === 'any' ? 1 : 2);
  return lines.sort((a, b) => rank(a) - rank(b));
}
