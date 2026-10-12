/**
 * Detox Together (docs/DECISIONS.md, 2026-10-12): leagues of 2–6 friends who
 * each cut down towards their own goal. Stored in Cloudflare D1 (binding
 * DETOX_DB, EU jurisdiction), next to the site and the invites.
 *
 * What is stored, and nothing else:
 *   leagues  code, name, kind ("detox"), this week's wager (text, never money)
 *   members  a per-league id (an HMAC of the phone's anonymous RevenueCat id,
 *            so the id itself is never stored or shown), the chosen name, the
 *            optional "why", the day they joined, their detox rounds, badges
 *            only their phone can know, and the last day they were seen
 *   days     per member per finished day: "kept" or "bent". Never minutes,
 *            apps, times or messages.
 *   waves    who waved at whom, on which day
 * Someone who leaves is deleted at once; someone not seen for 30 days, and a
 * league with nobody left, are deleted by the daily clean-up.
 *
 * Points, streaks, badges and the weekly finale are worked out on the phone
 * from the dots (src/lib/detox.ts), so the server stays small.
 */

const enc = new TextEncoder();
const ANON_ID = /^\$RCAnonymousID:[0-9a-f]{32}$/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
/** League codes: no 0/O or 1/I/L, so they can be read out loud. */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJKMNP-Z2-9]{8}$/;

export const LEAGUE_MIN = 2;
export const LEAGUE_MAX = 6;
export const MIN_AGE = 16;
export const STALE_AFTER_DAYS = 30;
/** A finished day can be reported up to this many days late (Android keeps its log longer). */
export const REPORT_WINDOW_DAYS = 14;
export const NAME_MAX = 24;
export const LEAGUE_NAME_MAX = 32;
export const WHY_MAX = 80;
export const WAGER_MAX = 60;
const BADGES = new Set(['night-owl']);

/** @param {unknown} id */
export const isAnonymousId = (id) => typeof id === 'string' && ANON_ID.test(id);
/** @param {unknown} code */
export const isLeagueCode = (code) => typeof code === 'string' && CODE.test(code);
/** @param {unknown} key */
export const isDayKey = (key) => typeof key === 'string' && DAY_KEY.test(key) && !Number.isNaN(Date.parse(`${key}T00:00:00Z`));

/** @param {string} key @param {number} n */
export function shiftDay(key, n) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** @param {string} from @param {string} to */
export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** Monday of the week `key` falls in. */
export function mondayOf(key) {
  const d = new Date(`${key}T12:00:00Z`);
  return shiftDay(key, -((d.getUTCDay() + 6) % 7));
}

/**
 * The phone says what day it is where the person lives. Anywhere on earth
 * that is at most a day from the server's own (UTC) date.
 * @param {unknown} day @param {number} now
 */
export function plausibleToday(day, now) {
  if (!isDayKey(day)) return false;
  return Math.abs(daysBetween(new Date(now).toISOString().slice(0, 10), /** @type {string} */ (day))) <= 1;
}

/**
 * Free text from a person: trimmed, one line, no control characters, capped.
 * @param {unknown} text @param {number} max
 */
export function cleanText(text, max) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/**
 * A wager is something people do ("buys the coffee"), never money. Google
 * Play's gambling rules: no stakes, no payments, so currency in the text is
 * refused.
 * @param {string} text
 */
export function mentionsMoney(text) {
  return /[€$£¥₹]|\d+\s*(?:eur|euro|euros|usd|dollars?|pounds?|gbp|cent)\b|\b(?:money|cash|geld|betaal|betalen|tikkie|paypal|bet\s+\d)/i.test(text);
}

/** A new, random league code. */
export function newLeagueCode() {
  let code = '';
  for (const b of crypto.getRandomValues(new Uint8Array(8))) code += CODE_CHARS[b % CODE_CHARS.length];
  return code;
}

/** @param {Uint8Array} bytes */
function toBase64Url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * The id a person has in one league: an HMAC of their anonymous id and the
 * league code. Different in every league, and no way back to the phone.
 * @param {string} user @param {string} code @param {string} secret
 */
export async function memberIdFor(user, code, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`detox:${code}:${user}`)));
  return toBase64Url(mac.slice(0, 12));
}

/** The link a league is shared with. @param {string} code */
export const leagueLink = (code) => `https://getscreenlimit.com/d/${code}`;

/** Google Play, with the league code for the app to read from the install referrer. @param {string} code */
export const leaguePlayLink = (code) =>
  `https://play.google.com/store/apps/details?id=com.getscreenlimit.app&referrer=${encodeURIComponent(`league=${code}`)}`;

/* ------------------------------------------------------------------ storage */

/**
 * @typedef {{ prepare: (sql: string) => { bind: (...v: unknown[]) => any, first: () => Promise<any>, all: () => Promise<{ results: any[] }>, run: () => Promise<unknown> }, batch: (s: unknown[]) => Promise<unknown> }} D1
 */

/** @param {D1} db @param {string} code */
export async function readLeague(db, code) {
  const league = await db.prepare('SELECT code, kind, name, wager_place, wager_does, wager_week FROM leagues WHERE code = ?').bind(code).first();
  if (!league) return null;
  const members = (await db.prepare('SELECT member, name, why, joined_day, rounds, device_badges, team FROM members WHERE league = ? ORDER BY joined_day, name').bind(code).all()).results;
  const days = (await db.prepare('SELECT member, day, result FROM days WHERE league = ?').bind(code).all()).results;
  return { league, members, days };
}

/** @param {D1} db @param {string} code @param {string} member */
export async function readMember(db, code, member) {
  return db.prepare('SELECT member, joined_day, rounds FROM members WHERE league = ? AND member = ?').bind(code, member).first();
}

/**
 * What the app gets: names, days, dots, badges, the why and the wager. The
 * caller's own id is marked; waves sent to them in the last two days come along.
 * @param {D1} db @param {string} code @param {string} me @param {string} today
 */
export async function leagueView(db, code, me, today) {
  const data = await readLeague(db, code);
  if (!data) return null;
  const { league, members, days } = data;
  const waves = (await db.prepare('SELECT from_member, day FROM waves WHERE league = ? AND to_member = ? AND day >= ?').bind(code, me, shiftDay(today, -1)).all()).results;
  const set = league.wager_does ? { place: league.wager_place, does: league.wager_does } : null;
  // This week's wager, and last week's for Monday's finale.
  const wager = set && league.wager_week === mondayOf(today) ? set : null;
  const lastWager = set && league.wager_week === shiftDay(mondayOf(today), -7) ? set : null;
  return {
    kind: league.kind,
    code: league.code,
    name: league.name,
    link: leagueLink(league.code),
    you: me,
    wager,
    lastWager,
    members: members.map((m) => ({
      id: m.member,
      name: m.name,
      why: m.why || undefined,
      joinedDay: m.joined_day,
      rounds: JSON.parse(m.rounds),
      deviceBadges: m.device_badges ? JSON.parse(m.device_badges) : [],
      results: Object.fromEntries(days.filter((d) => d.member === m.member).map((d) => [d.day, d.result])),
      ...(m.team ? { team: m.team } : {}),
    })),
    waves: waves.map((w) => ({ from: w.from_member, day: w.day })),
  };
}

/** Badges only the phone can know; anything else is ignored. @param {unknown} list */
export function cleanBadges(list) {
  return Array.isArray(list) ? [...new Set(list.filter((b) => BADGES.has(b)))] : [];
}

/**
 * The daily clean-up: members not seen for 30 days go, with their days and
 * waves, and then every league with nobody left.
 * @param {D1} db @param {string} today
 */
export async function purge(db, today) {
  const cutoff = shiftDay(today, -STALE_AFTER_DAYS);
  await db.batch([
    db.prepare('DELETE FROM days WHERE (league, member) IN (SELECT league, member FROM members WHERE last_seen_day <= ?)').bind(cutoff),
    db.prepare('DELETE FROM waves WHERE (league, from_member) IN (SELECT league, member FROM members WHERE last_seen_day <= ?) OR (league, to_member) IN (SELECT league, member FROM members WHERE last_seen_day <= ?)').bind(cutoff, cutoff),
    db.prepare('DELETE FROM members WHERE last_seen_day <= ?').bind(cutoff),
    db.prepare('DELETE FROM waves WHERE day < ?').bind(shiftDay(today, -7)),
    db.prepare('DELETE FROM leagues WHERE code NOT IN (SELECT DISTINCT league FROM members)'),
  ]);
}
