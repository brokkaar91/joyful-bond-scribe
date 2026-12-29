import { getCalendars, getLocales } from 'expo-localization';

import { setLanguage, setLocaleHints, tr, type Language } from './index';

export type LanguageChoice = 'system' | Language;

/** Every language Turtle Mode speaks, in the order the pickers show them. */
export const LANGUAGES: Language[] = ['en', 'nl'];

/** How each choice is named in the language picker; a language by its own name. */
export function languageName(choice: LanguageChoice): string {
  if (choice === 'en') return 'English';
  if (choice === 'nl') return 'Nederlands';
  return tr('Phone’s language');
}

/** The phone's language decides, unless the user picked one in Settings. */
export function applyLanguage(choice: LanguageChoice): Language {
  let lang: Language = 'en';
  if (choice === 'system') {
    try {
      const code = getLocales()[0]?.languageCode;
      lang = LANGUAGES.find((l) => l === code) ?? 'en';
    } catch {
      lang = 'en';
    }
  } else {
    lang = LANGUAGES.includes(choice) ? choice : 'en';
  }
  setLanguage(lang);
  try {
    setLocaleHints({ region: phoneRegion(), clock24: getCalendars()[0]?.uses24hourClock ?? true });
  } catch {
    setLocaleHints({ region: null, clock24: true });
  }
  return lang;
}

/** The phone's country ("DE", "BE"), or null when Android does not say. */
export function phoneRegion(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null;
  } catch {
    return null;
  }
}
