import { SITE_URL, type Lang } from '../i18n/site';
import { EMAIL } from '../config/contact';

/**
 * What search engines and AI assistants read about ScreenLimit. An older, closed program for
 * parents had the same name and still has a Wikipedia page, so every page carries the full name
 * and says which ScreenLimit this is. The facts for people are on /about.
 */
const NOT_THE_OLD_ONE: Record<Lang, string> = {
  en: 'An Android app for limiting your own scrolling. Not related to the parental-control program ScreenLimit that closed in 2019.',
  nl: 'Een Android-app om je eigen scrollen te begrenzen. Heeft niets te maken met ScreenLimit, het programma voor ouderlijk toezicht dat in 2019 stopte.',
  de: 'Eine Android-App, mit der du dein eigenes Scrollen begrenzt. Hat nichts mit der Kindersicherung ScreenLimit zu tun, die 2019 eingestellt wurde.',
  fr: 'Une app Android pour limiter ton propre scroll. Aucun lien avec ScreenLimit, le logiciel de contrôle parental arrêté en 2019.',
};

const MAKER = {
  '@type': 'Organization',
  name: 'ScreenLimit',
  url: SITE_URL,
  logo: `${SITE_URL}/brand/screenlimit-app-icon.png`,
  email: EMAIL,
  sameAs: ['https://www.instagram.com/screenlimit_appblocker/', 'https://www.tiktok.com/@getscreenlimit'],
};

/** The app as schema.org data, the same on every page that describes it. */
export function appSchema(lang: Lang, page: { url: string; description: string; offers: object | object[] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'ScreenLimit: Screen Time Guard',
    alternateName: 'ScreenLimit',
    disambiguatingDescription: NOT_THE_OLD_ONE[lang],
    operatingSystem: 'Android',
    applicationCategory: 'LifestyleApplication',
    inLanguage: lang,
    publisher: MAKER,
    ...page,
  };
}
