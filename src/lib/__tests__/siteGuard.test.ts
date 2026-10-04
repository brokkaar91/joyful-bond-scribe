import { createHash } from 'node:crypto';
import { sha256 } from '../sha256';
import {
  DEFAULT_SITE_GUARD,
  acceptLockCode,
  cancelOff,
  formatLockCode,
  isLocked,
  keyLink,
  lockCode,
  lockFor,
  offAt,
  parseLockCode,
  requestOff,
  setCategory,
  settle,
  tryKey,
  type SiteGuard,
} from '../siteGuard';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 9, 4, 12).getTime();
const on: SiteGuard = { ...DEFAULT_SITE_GUARD, gambling: true, adult: true };

describe('sha256', () => {
  it.each(['', 'abc', 'salt:123456', 'héllo wörld ✓', 'x'.repeat(200)])('matches node for %j', (text) => {
    expect(Buffer.from(sha256(text)).toString('hex')).toBe(createHash('sha256').update(text, 'utf8').digest('hex'));
  });
});

describe('the lock', () => {
  it('holds the switches until its time is up', () => {
    const locked = lockFor(on, 30, T0);
    expect(isLocked(locked, T0 + 29 * DAY)).toBe(true);
    expect(setCategory(locked, 'gambling', false, T0 + DAY).refused).toBe(true);
    expect(isLocked(locked, T0 + 30 * DAY)).toBe(false);
    expect(setCategory(locked, 'gambling', false, T0 + 31 * DAY)).toMatchObject({ refused: false, guard: { gambling: false } });
  });

  it('for good, until a way out is used', () => {
    const locked = lockFor(on, null, T0);
    expect(isLocked(locked, T0 + 3650 * DAY)).toBe(true);
  });

  it('switching more on always works, even while locked', () => {
    const locked = lockFor({ ...on, adult: false }, 7, T0);
    expect(setCategory(locked, 'adult', true, T0 + 1)).toMatchObject({ refused: false, guard: { adult: true } });
  });

  it('nothing on, nothing to lock', () => {
    expect(lockFor(DEFAULT_SITE_GUARD, 7, T0).lock).toBeNull();
  });

  it('asking to switch off ends the lock 24 hours later, and can be cancelled', () => {
    const asked = requestOff(lockFor(on, null, T0), T0 + DAY);
    expect(offAt(asked)).toBe(T0 + 2 * DAY);
    expect(isLocked(asked, T0 + 2 * DAY - 1)).toBe(true);
    expect(isLocked(asked, T0 + 2 * DAY)).toBe(false);
    expect(isLocked(cancelOff(asked), T0 + 3 * DAY)).toBe(true);
    expect(settle(asked, T0 + 2 * DAY)).toMatchObject({ lock: null, offRequestedAt: null, gambling: true });
  });
});

describe('the friend’s key', () => {
  const salt = 'AbCdEfGhIjKlMnOpQrStUv';
  const key = '471903';
  const code = lockCode(salt, key);

  it('is a lock code of 8 Crockford characters, the same as the website makes', () => {
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
    // The website: first 5 bytes of SHA-256("salt:key"), 5 bits per character.
    const bytes = createHash('sha256').update(`${salt}:${key}`).digest();
    let bits = 0;
    for (let i = 0; i < 5; i++) bits = bits * 256 + bytes[i]!;
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    let expected = '';
    for (let i = 7; i >= 0; i--) expected += alphabet[Math.floor(bits / 2 ** (i * 5)) % 32];
    expect(code).toBe(expected);
  });

  it('forgives how the lock code is typed', () => {
    expect(parseLockCode(formatLockCode(code).toLowerCase())).toBe(code);
    expect(parseLockCode(' 7k2m-9qxd ')).toBe('7K2M9QXD');
    expect(parseLockCode('OIL0-0000')).toBe('0110' + '0000');
    expect(parseLockCode('SHORT')).toBeNull();
    expect(parseLockCode('UUUUUUUU')).toBeNull();
  });

  it('is accepted only for the link that was sent', () => {
    expect(acceptLockCode(on, code, T0)).toBeNull();
    const pending = { ...on, pendingKey: { salt, friend: 'Sam', sentAt: T0 } };
    expect(acceptLockCode(pending, code, T0)?.key).toEqual({ salt, code, friend: 'Sam', since: T0 });
  });

  it('the right key ends the lock; the switches stay on', () => {
    const g = lockFor({ ...on, key: { salt, code, friend: 'Sam', since: T0 } }, null, T0);
    const attempt = tryKey(g, key, T0 + DAY);
    expect(attempt.ok).toBe(true);
    expect(attempt.guard).toMatchObject({ lock: null, gambling: true, adult: true });
  });

  it('five wrong keys mean 15 minutes of waiting', () => {
    let g = lockFor({ ...on, key: { salt, code, friend: 'Sam', since: T0 } }, null, T0);
    for (let i = 0; i < 4; i++) {
      const a = tryKey(g, '000000', T0 + i);
      expect(a.ok).toBe(false);
      g = a.guard;
    }
    const fifth = tryKey(g, '000000', T0 + 10);
    expect(fifth).toMatchObject({ ok: false, left: 0 });
    if (fifth.ok) throw new Error('unexpected');
    expect(fifth.waitUntil).toBe(T0 + 15 * 60 * 1000);
    // Even the right key waits, then works.
    expect(tryKey(fifth.guard, key, T0 + 60_000).ok).toBe(false);
    expect(tryKey(fifth.guard, key, T0 + 15 * 60 * 1000).ok).toBe(true);
  });

  it('links to the friend page, with the salt after # so no server sees it', () => {
    expect(keyLink('https://getscreenlimit.com', salt, 'nl')).toBe(`https://getscreenlimit.com/nl/key#s=${salt}`);
  });
});
