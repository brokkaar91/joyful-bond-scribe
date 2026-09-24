import nlStrings from './nl.json';

/**
 * Translations (docs/DECISIONS.md, 2026-09-24). The English text is the key:
 * `tr('Close {app}', { app })` returns the Dutch text when the app runs in
 * Dutch and the English text otherwise, so a missing translation can never
 * blank a screen. src/lib/__tests__/i18n.test.ts checks that every `tr()` call
 * has a Dutch entry with the same {placeholders}.
 *
 * Pure on purpose: no React Native imports, so the logic in src/lib can use it
 * and stay unit-tested. The language is chosen at start-up (src/i18n/detect.ts).
 */

export type Language = 'en' | 'nl';

const nl: Record<string, string> = nlStrings;
let current: Language = 'en';

export function setLanguage(language: Language): void {
  current = language;
}

export function language(): Language {
  return current;
}

export type Vars = Record<string, string | number | null | undefined>;

export function tr(en: string, vars?: Vars): string {
  const text = current === 'nl' ? (nl[en] ?? en) : en;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key] ?? '') : whole));
}

/** "1 app" / "3 apps": picks the singular or plural English key, then translates. */
export function trCount(count: number, one: string, many: string, vars?: Vars): string {
  return tr(count === 1 ? one : many, { n: count, ...vars });
}

/** For toLocaleDateString / toLocaleTimeString. */
/**
 * Content kept in English because it is stored or shipped as data (the goal
 * ideas someone picked, the facts). Its Dutch lives in nl.json under "data:" +
 * the English text; src/lib/__tests__/i18n.test.ts checks every one is there.
 */
export function trData(en: string): string {
  return current === 'nl' ? (nl[`data:${en}`] ?? en) : en;
}

export function dateLocale(): string {
  return current === 'nl' ? 'nl-NL' : 'en-GB';
}
