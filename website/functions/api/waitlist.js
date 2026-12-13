/**
 * POST /api/waitlist — a Cloudflare Pages Function.
 *
 * Takes an email address from the waitlist form and hands it to Brevo with
 * double opt-in: Brevo sends a confirmation email, and only a confirmed address
 * lands on the list. Nothing is stored here and nothing is logged.
 *
 * Settings (Cloudflare → Pages → the project → Settings → Variables and
 * Secrets; see website/README.md):
 *   BREVO_API_KEY         secret; without it the form runs in test mode
 *   BREVO_LIST_ID         the waitlist's list id in Brevo
 *   BREVO_TEMPLATE_EN     the id of the English double opt-in template
 *   BREVO_TEMPLATE_NL     the id of the Dutch double opt-in template
 *   BREVO_TEMPLATE_DE / _FR  optional: German and French templates (English until set)
 *   BREVO_TEMPLATE_PLAN_EN / _NL
 *                         optional: the confirmation email for the free 7-day
 *                         plan; without them the waitlist templates are used
 *   REFERRAL_SECRET       optional, secret: switches on invite links. Create
 *                         the Brevo attributes REFERRED_BY, REF_LINK,
 *                         REFERRALS and REF_CREDITED first (README).
 *
 * In test mode every valid request answers { ok: true, test: true }, so the
 * whole site can be tried before Brevo is set up.
 */

import { emailFrom, tokenFor } from '../../server/referral.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SITE = 'https://getscreenlimit.com';

/** @param {string} value */
function clean(value) {
  return String(value ?? '').trim();
}

/** A short label made only of safe characters, for SOURCE. @param {string} value */
function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
}

/**
 * Read the form, whether it came as a normal form post or from fetch().
 * @param {Request} request
 */
async function readForm(request) {
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const body = await request.json().catch(() => ({}));
    return (name) => clean(body?.[name]);
  }
  // A post without a form body (no or a wrong content type) reads as an empty
  // form, so it gets "invalid email" instead of a server error.
  const form = await request.formData().catch(() => new FormData());
  return (name) => clean(form.get(name));
}

/**
 * The part that can be tested without Cloudflare: validate, then call Brevo.
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @param {typeof fetch} [send]
 */
export async function handleWaitlist(request, env, send = fetch) {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const field = await readForm(request);
  const asked = field('lang');
  const lang = asked === 'nl' || asked === 'de' || asked === 'fr' ? asked : 'en';
  const prefix = lang === 'en' ? '' : `/${lang}`;

  /** @param {number} status @param {object} body */
  const reply = (status, body) => {
    if (wantsJson) {
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    // Without JavaScript: straight to the "check your inbox" page, or back to the form.
    const to = status < 300 ? `${prefix}/waitlist/check-email` : `${prefix}/#waitlist`;
    return new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store' } });
  };

  // A field people never see; bots fill it in. Pretend it worked.
  if (field('company')) return reply(200, { ok: true });

  const email = field('email').toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) return reply(400, { ok: false, error: 'invalid-email' });

  const platform = field('platform') === 'iphone' ? 'iphone' : 'android';
  const beta = platform === 'android' && field('beta') === 'yes';
  const place = slug(field('source')) || 'site';
  // Where the visitor came from (?src=instagram on a link in a bio or post).
  const channel = slug(field('channel'));
  const source = (channel ? `${place}/${channel}` : place).slice(0, 48);
  const plan = place === 'plan';

  if (!env.BREVO_API_KEY) return reply(200, { ok: true, test: true });

  const planTemplate = lang === 'nl' ? env.BREVO_TEMPLATE_PLAN_NL : env.BREVO_TEMPLATE_PLAN_EN;
  // German and French use their own template once it is set, and the English one until then.
  const own = { en: env.BREVO_TEMPLATE_EN, nl: env.BREVO_TEMPLATE_NL, de: env.BREVO_TEMPLATE_DE, fr: env.BREVO_TEMPLATE_FR }[lang];
  const template = Number((plan && planTemplate) || own || env.BREVO_TEMPLATE_EN);
  const listId = Number(env.BREVO_LIST_ID);
  if (!template || !listId) return reply(500, { ok: false, error: 'not-configured' });

  /** @type {Record<string, string | number | boolean>} */
  const attributes = { PLATFORM: platform, LANGUAGE: lang, BETA: beta, SOURCE: source };
  let confirmed = `${SITE}${prefix}/waitlist/confirmed`;
  if (env.REFERRAL_SECRET) {
    const token = await tokenFor(email, env.REFERRAL_SECRET);
    attributes.REF_LINK = `${SITE}${prefix}/?ref=${token}`;
    const inviter = await emailFrom(field('ref'), env.REFERRAL_SECRET);
    if (inviter && inviter !== email) attributes.REFERRED_BY = inviter;
    confirmed += `?t=${token}`;
  }
  const redirectionUrl = plan ? `${SITE}${prefix}/plan/start/` : confirmed;

  const response = await send('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      email,
      includeListIds: [listId],
      templateId: template,
      redirectionUrl,
      attributes,
    }),
  }).catch(() => null);

  // Brevo answers 201 for a new address and 204 when it already knows it. Both
  // count as success, so the form never reveals whether an address is listed.
  if (response && (response.ok || response.status === 400)) {
    if (response.ok) return reply(200, { ok: true });
    const detail = await response.json().catch(() => ({}));
    if (detail?.code === 'duplicate_parameter') return reply(200, { ok: true });
  }
  return reply(502, { ok: false, error: 'brevo' });
}

/** @param {{ request: Request, env: Record<string, string | undefined> }} context */
export async function onRequestPost(context) {
  return handleWaitlist(context.request, context.env);
}

/** Anything but POST: this address only takes form posts. */
export function onRequest() {
  return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
}
