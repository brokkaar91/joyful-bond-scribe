/**
 * Invite links for the waitlist. A link carries the inviter's email address,
 * encrypted with REFERRAL_SECRET, so it can be traced back to them without a
 * database and without anyone reading an address out of a link.
 *
 * The same address always gives the same token (the IV comes from an HMAC of
 * the address), so a person's link never changes.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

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

/**
 * Two separate keys from the one secret: one encrypts, the other derives the
 * IV. Using one key for both jobs is a known weakness, so each gets its own.
 * @param {string} secret
 */
async function keys(secret) {
  const derive = (purpose) => crypto.subtle.digest('SHA-256', enc.encode(`screenlimit-referral:${purpose}:${secret}`));
  const [aesKey, ivKey] = await Promise.all([derive('aes'), derive('iv')]);
  const aes = await crypto.subtle.importKey('raw', aesKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const hmac = await crypto.subtle.importKey('raw', ivKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return { aes, hmac };
}

/**
 * @param {string} email already lower-cased and trimmed
 * @param {string} secret
 */
export async function tokenFor(email, secret) {
  const { aes, hmac } = await keys(secret);
  const iv = new Uint8Array(await crypto.subtle.sign('HMAC', hmac, enc.encode(email))).slice(0, 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(email)));
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv);
  out.set(sealed, iv.length);
  return toBase64Url(out);
}

/**
 * The email address inside a token, or null for anything that is not one of ours.
 * @param {string} token
 * @param {string} secret
 */
export async function emailFrom(token, secret) {
  if (!token || token.length > 400 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const bytes = fromBase64Url(token);
    if (bytes.length < 12 + 16 + 3) return null;
    const { aes } = await keys(secret);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, aes, bytes.slice(12));
    return dec.decode(plain);
  } catch {
    return null;
  }
}

/** How many confirmed friends earn the reward (see website/README.md). */
export const INVITES_FOR_REWARD = 3;
