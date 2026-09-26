import { WEBSITE } from '@/config/contact';
import { getSetting, setSetting } from '@/db/repositories';
import { language } from '@/i18n';
import { isEmail } from '@/lib/email';

/**
 * The one optional exception to "nothing leaves the phone" (docs/DECISIONS.md,
 * 2026-09-25): an email address the user types in themselves, to get tips and
 * news. It goes to the website's waitlist endpoint, which hands it to Brevo
 * with double opt-in. Only the address, the language and where in the app it
 * was typed are sent — never any usage data.
 */

export type NewsletterState = 'open' | 'subscribed' | 'dismissed';
export type SubscribeResult = 'ok' | 'invalid' | 'error';

const KEY = 'newsletter';

export function newsletterState(): Promise<NewsletterState> {
  return getSetting<NewsletterState>(KEY, 'open');
}

export function dismissNewsletter(): Promise<void> {
  return setSetting(KEY, 'dismissed');
}

export async function subscribeNewsletter(
  email: string,
  source: 'app-challenge' | 'app-report',
  send: typeof fetch = fetch,
): Promise<SubscribeResult> {
  const address = email.trim().toLowerCase();
  if (!isEmail(address)) return 'invalid';
  try {
    const response = await send(`${WEBSITE}/api/waitlist`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email: address, lang: language(), platform: 'android', source }),
    });
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (response.ok && body.ok) {
      await setSetting(KEY, 'subscribed');
      return 'ok';
    }
    return body.error === 'invalid-email' ? 'invalid' : 'error';
  } catch {
    return 'error';
  }
}
