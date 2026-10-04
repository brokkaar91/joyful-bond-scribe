import { tr } from '@/i18n';
import type { SiteCategory } from '@/lib/siteCategories';

/**
 * "Talk to someone" on the gambling and adult site screens (PK4/PK5). Real,
 * free, anonymous places in the Netherlands and Belgium; we only point the
 * way and never claim to treat anything (CLAUDE.md rule 6). Check every
 * address before launch (docs/DECISIONS.md, 2026-10-04).
 */
export type HelpLine = {
  id: string;
  name: string;
  what: () => string;
  url: string;
  /** Shown first for these categories; every line shows for both. */
  about: SiteCategory | 'any';
  country: 'NL' | 'BE';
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
];

/** The lines for this screen: the ones about this category first, then the rest. */
export function helpLinesFor(category: SiteCategory | null): HelpLine[] {
  const rank = (l: HelpLine) => (l.about === category ? 0 : l.about === 'any' ? 1 : 2);
  return [...HELP_LINES].sort((a, b) => rank(a) - rank(b));
}
