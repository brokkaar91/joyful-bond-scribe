/**
 * Invites from the app (Geoff, 2026-10-03: design L3). A friend who installs
 * ScreenLimit from your link and uses it on 3 days counts for you; at 3, 5
 * and 10 friends Premium is granted through RevenueCat.
 *
 * There is no database. Everything lives on the two RevenueCat customers
 * involved, as custom attributes:
 *   sl_invites      on the inviter: how many friends counted
 *   sl_reward       on the inviter: the highest reward already granted
 *   sl_invited_by   on the friend: set once, so a friend counts only once
 *
 * The invite code is the inviter's anonymous RevenueCat id, encrypted as one
 * AES block: 16 bytes in, 16 bytes out, 22 characters in a link. Nobody can
 * read the id out of a code (with it, someone could restore your purchases on
 * their own phone), and the same id always gives the same code.
 */

const enc = new TextEncoder();
const ZERO_IV = new Uint8Array(16);
const ANON_ID = /^\$RCAnonymousID:([0-9a-f]{32})$/;
const CODE = /^[A-Za-z0-9_-]{22}$/;

/** The rewards, in order: friends needed → a RevenueCat promotional duration. */
export const INVITE_TIERS = [
  { friends: 3, duration: 'monthly' },
  { friends: 5, duration: 'yearly' },
  { friends: 10, duration: 'lifetime' },
];

/** A friend's RevenueCat customer must be at least this old: a made-up id is brand new. */
export const MIN_FRIEND_AGE_MS = 2 * 24 * 60 * 60 * 1000;

/** @param {Uint8Array} bytes */
function toBase64Url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} text */
function fromBase64Url(text) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** @param {string} hex */
function fromHex(hex) {
  return Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
}

/** @param {Uint8Array} bytes */
function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** @param {string} secret */
async function blockKey(secret) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`screenlimit-invite:${secret}`));
  return crypto.subtle.importKey('raw', raw, 'AES-CBC', false, ['encrypt', 'decrypt']);
}

/**
 * One AES block: CBC with a zero IV over exactly 16 bytes is plain AES on that
 * block; the second (padding) block that CBC adds is dropped.
 * @param {CryptoKey} key @param {Uint8Array} block
 */
async function encryptBlock(key, block) {
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: ZERO_IV }, key, block));
  return out.slice(0, 16);
}

/**
 * The reverse. CBC decryption checks the padding, so the dropped padding
 * block is rebuilt first: encrypting nothing with the code as IV gives exactly
 * the block that followed it.
 * @param {CryptoKey} key @param {Uint8Array} block
 */
async function decryptBlock(key, block) {
  const pad = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: block }, key, new Uint8Array(0)));
  const both = new Uint8Array(32);
  both.set(block);
  both.set(pad.slice(0, 16), 16);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: ZERO_IV }, key, both));
}

/** @param {unknown} id */
export function isAnonymousId(id) {
  return typeof id === 'string' && ANON_ID.test(id);
}

/** The invite code of an app user, or null for an id that is not an anonymous RevenueCat id. */
export async function codeFor(/** @type {string} */ appUserId, /** @type {string} */ secret) {
  const m = ANON_ID.exec(appUserId);
  if (!m) return null;
  return toBase64Url(await encryptBlock(await blockKey(secret), fromHex(m[1])));
}

/** The app user behind a code, or null. */
export async function appUserFrom(/** @type {string} */ code, /** @type {string} */ secret) {
  if (typeof code !== 'string' || !CODE.test(code)) return null;
  try {
    const bytes = fromBase64Url(code);
    if (bytes.length !== 16) return null;
    return `$RCAnonymousID:${toHex(await decryptBlock(await blockKey(secret), bytes))}`;
  } catch {
    return null;
  }
}

/**
 * The rewards to grant now: every tier reached that is above the one granted
 * before. Usually none or one; more only if grants failed earlier.
 * @param {number} count @param {number} granted friends of the last tier granted (0 = none)
 */
export function rewardsDue(count, granted) {
  return INVITE_TIERS.filter((t) => count >= t.friends && t.friends > granted);
}

/** The share link for a code. */
export function inviteLink(/** @type {string} */ code) {
  return `https://getscreenlimit.com/i/${code}`;
}

/** Where /i/<code> sends a phone: Google Play, with the code for the app to read after installing. */
export function playLink(/** @type {string} */ code) {
  return `https://play.google.com/store/apps/details?id=com.getscreenlimit.app&referrer=${encodeURIComponent(`ref=${code}`)}`;
}

export function isCode(/** @type {unknown} */ code) {
  return typeof code === 'string' && CODE.test(code);
}
