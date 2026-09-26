import { getLocales } from 'expo-localization';

import { setLanguage, tr, type Language } from './index';

export type LanguageChoice = 'system' | Language;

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
      lang = getLocales()[0]?.languageCode === 'nl' ? 'nl' : 'en';
    } catch {
      lang = 'en';
    }
  } else {
    lang = choice;
  }
  setLanguage(lang);
  return lang;
}
