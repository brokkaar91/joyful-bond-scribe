import { knownLabel } from '@/data/apps';
import { isThisApp, thisApp, trCount } from '@/i18n';

/**
 * The name we show for an app: never its system name ("com.whatsapp"). An app
 * that is in a block but was never chosen has no stored name, and an old row
 * may have saved the package name as its label; both fall through to the name
 * Android gives the app, and only then to a readable guess.
 */

/** True for text that is a package name, like "com.whatsapp" or "org.telegram.messenger". */
export function looksLikePackageName(text: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(text.trim());
}

// Words in package names that say nothing about the app itself.
const GENERIC = new Set(['com', 'org', 'net', 'app', 'apps', 'android', 'mobile', 'client', 'lite', 'main', 'free', 'pro', 'google', 'gm']);

/** A readable last resort from the package name: "org.telegram.messenger" → "Telegram". */
export function readableAppName(packageName: string): string {
  const parts = packageName.split('.').slice(1).filter((p) => p && !GENERIC.has(p.toLowerCase()));
  const word = parts.length > 1 && /^(messenger|messaging|launcher|browser|video|music)$/i.test(parts[parts.length - 1]!)
    ? parts[parts.length - 2]!
    : parts[parts.length - 1] ?? packageName;
  const spaced = word.replace(/[_-]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** An app that ScreenLimit does not know, on an iPhone (src/data/iphoneApps.ts): iOS draws its name, and does not tell it. */
export function isUnnamed(packageName: string): boolean {
  return packageName.startsWith('ios.');
}

/** iOS does not even say which app this is: a number of our own (modules/screentime-native). */
export function isSecret(packageName: string): boolean {
  return /^ios\.[0-9a-f]{12}$/.test(packageName);
}

/** The name to read out for an app in a list: a name that iOS draws is a picture, so then what the app's id gives away. */
export function spokenName(packageName: string, label: string): string {
  if (label && !isThisApp(label)) return label;
  return isSecret(packageName) ? thisApp() : readableAppName(packageName);
}

/**
 * The first real name among `names` (stored label, Android's label …), then
 * ScreenLimit's own list of known apps, then a readable guess.
 */
export function appName(packageName: string, ...names: (string | null | undefined)[]): string {
  for (const name of names) {
    if (name && name.trim() && name !== packageName && !looksLikePackageName(name) && !isThisApp(name)) return name;
  }
  if (isUnnamed(packageName)) return thisApp();
  return knownLabel(packageName) ?? readableAppName(packageName);
}

/** The apps in one line by name, or how many while an iPhone keeps one of the names to itself. */
export function nameList(apps: readonly { package: string; label: string }[]): string {
  if (apps.some((a) => isUnnamed(a.package) && (!a.label || isThisApp(a.label)))) return trCount(apps.length, '{n} app', '{n} apps');
  return apps.map((a) => a.label).join(', ');
}
