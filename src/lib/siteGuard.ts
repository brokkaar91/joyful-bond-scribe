import { sha256 } from './sha256';
import { SITE_CATEGORIES, type SiteCategory } from './siteCategories';

/**
 * Gambling and adult sites, always blocked (Geoff, 2026-10-04: PK4 setup,
 * PK5 block screen, PK4 key screen; free). Two switches, an optional lock
 * (7, 30 or 90 days, or for good) during which they cannot be switched off,
 * and two ways out of a lock, so it is never a trap (CLAUDE.md rule 5):
 *
 * - a key held by a friend: entering it ends the lock;
 * - asking to switch off, which happens 24 hours later and can be cancelled.
 *
 * The friend's key never passes through this phone. The app sends a link with
 * a random salt; the friend's browser (getscreenlimit.com/key) makes a 6-digit
 * key, shows it only to the friend, and gives them a lock code to send back:
 * the first 40 bits of SHA-256("salt:key") in Crockford base32. The app keeps
 * only the salt and that lock code, and checks a key against them.
 */
export type SiteGuard = {
  gambling: boolean;
  adult: boolean;
  /** Null: not locked. `until` null: locked for good. */
  lock: { since: number; until: number | null } | null;
  /** The moment the user asked to switch off; the lock ends 24 hours later. */
  offRequestedAt: number | null;
  /** The friend's key, as the salt and the lock code they sent back. */
  key: { salt: string; code: string; friend: string; since: number } | null;
  /** A link sent to a friend whose lock code has not come back yet. */
  pendingKey: { salt: string; friend: string; sentAt: number } | null;
  /** Times of wrong keys, for the wait after too many. */
  misses: number[];
};

export const DEFAULT_SITE_GUARD: SiteGuard = {
  gambling: false,
  adult: false,
  lock: null,
  offRequestedAt: null,
  key: null,
  pendingKey: null,
  misses: [],
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const OFF_DELAY_MS = DAY_MS;
export const LOCK_DAYS = [7, 30, 90] as const;
export const KEY_LENGTH = 6;
export const KEY_MISSES = 5;
export const KEY_WAIT_MS = 15 * 60 * 1000;

export function activeCategories(g: SiteGuard): SiteCategory[] {
  return SITE_CATEGORIES.filter((c) => g[c]);
}

/** The guard as it stands now: a lock whose time is up, or whose 24 hours have passed, is gone. */
export function settle(g: SiteGuard, now: number): SiteGuard {
  if (!g.lock) return g.offRequestedAt ? { ...g, offRequestedAt: null } : g;
  const ended = (g.lock.until !== null && g.lock.until <= now) || (g.offRequestedAt !== null && g.offRequestedAt + OFF_DELAY_MS <= now);
  return ended ? { ...g, lock: null, offRequestedAt: null } : g;
}

export function isLocked(g: SiteGuard, now: number): boolean {
  return settle(g, now).lock !== null;
}

/** Lock for this many days, or for good (null). Only something that is on can be locked. */
export function lockFor(g: SiteGuard, days: number | null, now: number): SiteGuard {
  if (activeCategories(g).length === 0) return g;
  return { ...g, lock: { since: now, until: days === null ? null : now + days * DAY_MS }, offRequestedAt: null };
}

/** Switching a category on always works; off is refused while locked. */
export function setCategory(g: SiteGuard, category: SiteCategory, on: boolean, now: number): { guard: SiteGuard; refused: boolean } {
  const settled = settle(g, now);
  if (!on && settled.lock) return { guard: settled, refused: true };
  const next = { ...settled, [category]: on };
  // Nothing left to lock: the lock goes too.
  return { guard: activeCategories(next).length === 0 ? { ...next, lock: null, offRequestedAt: null } : next, refused: false };
}

export function requestOff(g: SiteGuard, now: number): SiteGuard {
  const settled = settle(g, now);
  return settled.lock && settled.offRequestedAt === null ? { ...settled, offRequestedAt: now } : settled;
}

export function cancelOff(g: SiteGuard): SiteGuard {
  return { ...g, offRequestedAt: null };
}

/** When an asked-for switch-off happens, if one is waiting. */
export function offAt(g: SiteGuard): number | null {
  return g.lock && g.offRequestedAt !== null ? g.offRequestedAt + OFF_DELAY_MS : null;
}

/** After KEY_MISSES wrong keys within KEY_WAIT_MS, the next try waits until this moment. */
export function keyWaitUntil(g: SiteGuard, now: number): number | null {
  const recent = g.misses.filter((t) => now - t < KEY_WAIT_MS);
  if (recent.length < KEY_MISSES) return null;
  return recent[recent.length - KEY_MISSES]! + KEY_WAIT_MS;
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** The lock code for a salt and key: what the friend's page shows to send back. */
export function lockCode(salt: string, key: string): string {
  const bytes = sha256(`${salt}:${key}`);
  // 40 bits fit a number exactly (under 2^53).
  let bits = 0;
  for (let i = 0; i < 5; i++) bits = bits * 256 + bytes[i]!;
  let out = '';
  for (let i = 7; i >= 0; i--) out += CROCKFORD[Math.floor(bits / 2 ** (i * 5)) % 32];
  return out;
}

export function formatLockCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** What someone typed or pasted, as a lock code, forgiving case, dashes and look-alikes. Null if it cannot be one. */
export function parseLockCode(input: string): string | null {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
  if (cleaned.length !== 8) return null;
  return [...cleaned].every((ch) => CROCKFORD.includes(ch)) ? cleaned : null;
}

/** A friend's lock code came back: the key is in place. */
export function acceptLockCode(g: SiteGuard, input: string, now: number): SiteGuard | null {
  const code = parseLockCode(input);
  if (!code || !g.pendingKey) return null;
  return { ...g, key: { salt: g.pendingKey.salt, code, friend: g.pendingKey.friend, since: now }, pendingKey: null };
}

export type KeyAttempt =
  | { ok: true; guard: SiteGuard }
  | { ok: false; guard: SiteGuard; left: number; waitUntil: number | null };

/** Try the friend's key. The right one ends the lock; the switches stay as they are. */
export function tryKey(g: SiteGuard, key: string, now: number): KeyAttempt {
  const wait = keyWaitUntil(g, now);
  if (wait !== null) return { ok: false, guard: g, left: 0, waitUntil: wait };
  if (g.key && /^\d+$/.test(key) && lockCode(g.key.salt, key) === g.key.code) {
    return { ok: true, guard: { ...g, lock: null, offRequestedAt: null, misses: [] } };
  }
  const misses = [...g.misses.filter((t) => now - t < KEY_WAIT_MS), now];
  const guard = { ...g, misses };
  const waitUntil = keyWaitUntil(guard, now);
  return { ok: false, guard, left: Math.max(0, KEY_MISSES - misses.length), waitUntil };
}

/** A fresh salt for a key link: unique, not secret (the friend's key is). */
export function newSalt(random: () => number = Math.random): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let s = '';
  for (let i = 0; i < 22; i++) s += alphabet[Math.floor(random() * 64)];
  return s;
}

/** The link the friend opens. The salt is after "#", so it never reaches any server. */
export function keyLink(website: string, salt: string, lang: 'en' | 'nl' | 'de' | 'fr'): string {
  return `${website}${lang === 'en' ? '' : `/${lang}`}/key#s=${salt}`;
}
