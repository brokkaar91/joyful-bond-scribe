/**
 * POST /api/student — a Cloudflare Pages Function: the student check.
 *
 *   { action: 'start', email, lang }  → mails a 6-digit code to a school address
 *                                       and answers { ok: true, ticket }
 *   { action: 'verify', ticket, code } → { ok: true } when the code is right
 *
 * Errors: invalid-email, not-school (Gmail, Hotmail, … or an unknown domain),
 * wrong-code, expired, not-configured, send-failed. The address is used only
 * to send the code: it is not stored and not logged.
 *
 * Settings (Cloudflare → Workers & Pages → the project → Settings → Variables
 * and Secrets; see website/README.md):
 *   BREVO_API_KEY      secret; the same key as the waitlist
 *   STUDENT_SECRET     secret; any long random text. REFERRAL_SECRET is used
 *                      when this one is not set.
 * Without them every request answers not-configured, and the app keeps the
 * student price hidden.
 */
import { checkTicket, codeEmail, isSchoolEmail, makeTicket, newCode } from '../../server/student.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** @param {number} status @param {object} body */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/**
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @param {typeof fetch} [send]
 * @param {number} [now]
 */
export async function handleStudent(request, env, send = fetch, now = Date.now()) {
  const body = await request.json().catch(() => ({}));
  const secret = env.STUDENT_SECRET || env.REFERRAL_SECRET;

  if (body?.action === 'verify') {
    if (!secret) return json(503, { ok: false, error: 'not-configured' });
    const result = await checkTicket(String(body.ticket ?? ''), String(body.code ?? ''), secret, now);
    if (result === 'ok') return json(200, { ok: true });
    return json(400, { ok: false, error: result === 'expired' ? 'expired' : 'wrong-code' });
  }

  if (body?.action !== 'start') return json(400, { ok: false, error: 'bad-request' });
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) return json(400, { ok: false, error: 'invalid-email' });
  if (!isSchoolEmail(email)) return json(400, { ok: false, error: 'not-school' });
  if (!env.BREVO_API_KEY || !secret) return json(503, { ok: false, error: 'not-configured' });

  const lang = body.lang === 'nl' || body.lang === 'de' || body.lang === 'fr' ? body.lang : 'en';
  const code = newCode();
  const mail = codeEmail(lang, code);
  const response = await send('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'ScreenLimit', email: 'hello@getscreenlimit.com' },
      to: [{ email }],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
      tags: ['student-code'],
    }),
  });
  if (!response.ok) return json(502, { ok: false, error: 'send-failed' });
  return json(200, { ok: true, ticket: await makeTicket(email, code, secret, now) });
}

/** @param {{ request: Request, env: Record<string, string | undefined> }} context */
export async function onRequestPost({ request, env }) {
  return handleStudent(request, env);
}
