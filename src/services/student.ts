import { WEBSITE } from '@/config/contact';
import { getSetting, setSetting } from '@/db/repositories';
import { language } from '@/i18n';
import { isEmail, normaliseEmail } from '@/lib/account';
import { isPersonalEmail } from '@/lib/studentEmail';

/**
 * The student check (Geoff, 2026-12-13): a 6-digit code sent to a school
 * address by the website (website/functions/api/student.js). Only the address
 * goes out, to send that one mail; the website does not keep it. A code never
 * expires (some school mail arrives hours late), so while the person waits,
 * the phone keeps the ticket and the address, also when the app is closed;
 * both are deleted once the check passes. After that only the moment it
 * passed stays.
 */

export type StudentError = 'invalid-email' | 'not-school' | 'used' | 'unavailable' | 'wrong-code' | 'too-many' | 'network' | 'error';
export type StudentStart = { ok: true; ticket: string } | { ok: false; error: StudentError };
export type StudentVerify = { ok: true } | { ok: false; error: StudentError };

const KEY = 'student.verifiedAt';
const PENDING = 'student.pending';

export type PendingCheck = { ticket: string; email: string };

/** A code that was sent and not typed in yet, however long ago. */
export function pendingStudentCheck(): Promise<PendingCheck | null> {
  return getSetting<PendingCheck | null>(PENDING, null);
}

/** "Other e-mail": forget the code that was sent. */
export function clearPendingStudentCheck(): Promise<void> {
  return setSetting(PENDING, null);
}

/** When this phone passed the student check, or null. */
export function studentVerifiedAt(): Promise<number | null> {
  return getSetting<number | null>(KEY, null);
}

async function call(body: object, send: typeof fetch): Promise<{ ok?: boolean; error?: string; ticket?: string } | null> {
  try {
    const response = await send(`${WEBSITE}/api/student`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.status === 429) return { ok: false, error: 'too-many' };
    return ((await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; ticket?: string }) ?? {};
  } catch {
    return null;
  }
}

function errorOf(error: string | undefined): StudentError {
  switch (error) {
    case 'invalid-email':
    case 'not-school':
    case 'used':
    case 'too-many':
      return error;
    case 'wrong-code':
      return 'wrong-code';
    case 'not-configured':
      return 'unavailable';
    default:
      return 'error';
  }
}

export async function startStudentCheck(email: string, send: typeof fetch = fetch): Promise<StudentStart> {
  const address = normaliseEmail(email);
  if (!isEmail(address)) return { ok: false, error: 'invalid-email' };
  if (isPersonalEmail(address)) return { ok: false, error: 'not-school' };
  const body = await call({ action: 'start', email: address, lang: language() }, send);
  if (!body) return { ok: false, error: 'network' };
  if (body.ok && typeof body.ticket === 'string') {
    await setSetting(PENDING, { ticket: body.ticket, email: address });
    return { ok: true, ticket: body.ticket };
  }
  return { ok: false, error: errorOf(body.error) };
}

export async function confirmStudentCode(ticket: string, code: string, send: typeof fetch = fetch, now = Date.now()): Promise<StudentVerify> {
  const body = await call({ action: 'verify', ticket, code }, send);
  if (!body) return { ok: false, error: 'network' };
  if (body.ok) {
    await setSetting(KEY, now);
    await setSetting(PENDING, null);
    return { ok: true };
  }
  return { ok: false, error: errorOf(body.error) };
}
