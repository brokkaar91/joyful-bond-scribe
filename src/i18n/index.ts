import deStrings from './de.json';
import frStrings from './fr.json';
import nlStrings from './nl.json';
import { PHONE_TEXTS } from './phoneTexts';

/**
 * Translations (docs/DECISIONS.md, 2026-09-24). The English text is the key:
 * `tr('Close {app}', { app })` returns the Dutch, German or French text when
 * the app runs in that language and the English text otherwise, so a missing translation can never
 * blank a screen. src/lib/__tests__/i18n.test.ts checks that every `tr()` call
 * has a Dutch, German and French entry with the same {placeholders}.
 * German and French are written for those readers (du / tu), not translated
 * word for word (Geoff, 2026-12-13).
 *
 * Pure on purpose: no React Native imports, so the logic in src/lib can use it
 * and stay unit-tested. The language is chosen at start-up (src/i18n/detect.ts).
 */

export type Language = 'en' | 'nl' | 'de' | 'fr';

const TABLES: Record<Exclude<Language, 'en'>, Record<string, string>> = { nl: nlStrings, de: deStrings, fr: frStrings };
let current: Language = 'en';
let region: string | null = null;
let clock24 = true;

export function setLanguage(language: Language): void {
  current = language;
}

export function language(): Language {
  return current;
}

/**
 * Countries that write the time with AM/PM (CLDR's 12-hour regions we expect
 * to see). Only there, and only when the phone itself is on a 12-hour clock,
 * does ScreenLimit write "9:30 PM" (Geoff, 2026-12-13: by country, not by
 * language). Dutch, German and French text keeps 24 hours everywhere.
 */
const TWELVE_HOUR = new Set(['US', 'CA', 'AU', 'NZ', 'IN', 'PH', 'PK', 'BD', 'EG', 'SA', 'MY', 'MX', 'CO']);

/** Countries that measure in feet and miles. */
const IMPERIAL = new Set(['US', 'LR', 'MM']);

/** The phone's country and clock, so English follows the local way. */
export function setLocaleHints(hints: { region: string | null; clock24: boolean }): void {
  region = hints.region;
  clock24 = hints.clock24;
}

/** False only in English, in a 12-hour country, on a phone set to 12 hours. */
export function uses24hClock(): boolean {
  return current !== 'en' || clock24 || !region || !TWELVE_HOUR.has(region);
}

/** Feet and miles instead of meters, only in countries that use them. */
export function usesImperial(): boolean {
  return region !== null && IMPERIAL.has(region);
}

export type Vars = Record<string, string | number | null | undefined>;

export function tr(key: string, vars?: Vars): string {
  const en = PHONE_TEXTS[key] ?? key;
  const text = current === 'en' ? en : (TABLES[current][en] ?? en);
  if (!vars) return text;
  const filled = keepUnits(text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? keepDuration(String(vars[key] ?? '')) : whole)));
  return Object.values(vars).includes(thisApp()) ? withoutName(filled) : filled;
}

/** What an app is called when the phone does not tell us its name (an iPhone may not). */
export function thisApp(): string {
  return current === 'en' ? 'this app' : (TABLES[current]['this app'] ?? 'this app');
}

/** True for "this app" in any language: it may have been stored before the language changed. */
export function isThisApp(name: string): boolean {
  return name === 'this app' || Object.values(TABLES).some((t) => t['this app'] === name);
}

/** The sentences are written for a name. With "this app" in its place they need a capital or another ending. */
function withoutName(text: string): string {
  let s = text;
  if (current === 'de') s = s.replace(/\b(vor|in|auf|mit|von|bei) diese App/gi, '$1 dieser App');
  if (current === 'fr') s = s.replace(/(cette app est fermé)(?!e)/gi, '$1e');
  const app = thisApp();
  return s.replace(new RegExp(`(^|[.!?] )${app}`, 'g'), (_, before: string) => before + app.charAt(0).toUpperCase() + app.slice(1));
}

/** "16 s" and "12 min" never break over two lines: a hard space between a number and its short unit. */
export function keepUnits(text: string): string {
  return text.replace(/(\d) (?=(?:s|min|Min\.|h|u|m|km|ft|mi|%|Std\.)(?![A-Za-zÀ-ÿ]))/g, '$1\u00a0');
}

/** A whole duration inside a sentence, "3u 23m" or "3 h 23 min", never breaks in two either. */
function keepDuration(value: string): string {
  return value.replace(/(\d\s?(?:u|h|Std\.)) (?=\d)/g, '$1\u00a0');
}

/** "1 app" / "3 apps": picks the singular or plural English key, then translates. */
export function trCount(count: number, one: string, many: string, vars?: Vars): string {
  return tr(count === 1 ? one : many, { n: count, ...vars });
}

/** For toLocaleDateString / toLocaleTimeString. */
export function dateLocale(): string {
  return { en: region === 'US' ? 'en-US' : 'en-GB', nl: 'nl-NL', de: 'de-DE', fr: 'fr-FR' }[current];
}

/** Dutch, German and French write 1,5 and 6,99: a comma, not a point. */
export function decimalComma(): boolean {
  return current !== 'en';
}

/**
 * A website page in the app's language: '/privacy' → '/nl/privacy'. German and
 * French have the homepage, the key page and the manual (website/src/i18n/site.ts,
 * PARTIAL_PAGES); their other pages are in English.
 */
export function sitePath(path: string): string {
  const partial = path === '/' || path.startsWith('/key') || path.startsWith('/help');
  if (current === 'en' || ((current === 'de' || current === 'fr') && !partial)) return path;
  return `/${current}${path}`;
}
