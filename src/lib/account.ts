/**
 * The pure rules of the optional account (src/config/accounts.ts): what counts
 * as an e-mail address and a code, and what the marketing consent records.
 * Pure, so it is tested without the network.
 */

/** Lower case, no spaces: how an address is sent and compared. */
export function normaliseEmail(input: string): string {
  return input.trim().toLowerCase();
}

/** A plausible address: one @, a dot in the domain, no spaces. Not more: the code proves the rest. */
export function isEmail(input: string): boolean {
  const email = normaliseEmail(input);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** The code from the e-mail: digits only (Supabase sends 6 by default, up to 10). */
export function cleanCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 10);
}

export function isCode(input: string): boolean {
  return /^\d{6,10}$/.test(input);
}

/** Seconds before "Send again" works, so a tap-happy thumb can't flood an inbox. */
export const RESEND_AFTER_S = 60;

export function resendWait(sentAt: number | null, now: number): number {
  if (sentAt === null) return 0;
  return Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000));
}

/**
 * What is stored about marketing e-mail: a yes only when the person ticked the
 * box themselves (it starts unticked), with the moment they did. Signing in
 * alone is never consent (AVG/GDPR).
 */
export type MarketingConsent = { marketing_opt_in: boolean; marketing_opt_in_at: string | null };

export function marketingConsent(optIn: boolean, now: Date): MarketingConsent {
  return { marketing_opt_in: optIn, marketing_opt_in_at: optIn ? now.toISOString() : null };
}
