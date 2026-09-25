/**
 * POST /api/referral — called by the "you're on the list" page with the token
 * from its address (?t=…). It gives that person their invite link and how many
 * friends have joined through it, and — the first time — counts them for the
 * friend who invited them.
 *
 * A friend only counts once their own address is confirmed (it is on the
 * list), so made-up addresses earn nothing. Needs REFERRAL_SECRET, plus the
 * Brevo settings of the waitlist (see waitlist.js and website/README.md).
 */

import { INVITES_FOR_REWARD, emailFrom, tokenFor } from '../../server/referral.js';

const SITE = 'https://getscreenlimit.com';
const BREVO = 'https://api.brevo.com/v3/contacts/';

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
 */
export async function handleReferral(request, env, send = fetch) {
  const body = await request.json().catch(() => ({}));
  const lang = body?.lang === 'nl' ? 'nl' : 'en';
  const prefix = lang === 'nl' ? '/nl' : '';
  if (!env.REFERRAL_SECRET) return json(200, { ok: false, error: 'off' });

  const token = String(body?.t ?? '');
  const email = await emailFrom(token, env.REFERRAL_SECRET);
  if (!email) return json(400, { ok: false, error: 'invalid-token' });

  // Always the canonical token, whatever was in the address bar.
  const link = `${SITE}${prefix}/?ref=${await tokenFor(email, env.REFERRAL_SECRET)}`;
  const base = { ok: true, link, goal: INVITES_FOR_REWARD };
  if (!env.BREVO_API_KEY) return json(200, { ...base, count: 0, test: true });

  const headers = { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' };
  /** @param {string} address */
  const read = async (address) => {
    const r = await send(BREVO + encodeURIComponent(address), { headers }).catch(() => null);
    return r && r.ok ? r.json().catch(() => null) : null;
  };
  /** @param {string} address @param {object} attributes */
  const write = async (address, attributes) => {
    const r = await send(BREVO + encodeURIComponent(address), {
      method: 'PUT',
      headers,
      body: JSON.stringify({ attributes }),
    }).catch(() => null);
    return Boolean(r && r.ok);
  };

  const me = await read(email);
  if (!me) return json(200, { ...base, count: 0 });

  const listId = Number(env.BREVO_LIST_ID);
  const onList = Array.isArray(me.listIds) && me.listIds.includes(listId);
  const inviter = me.attributes?.REFERRED_BY;
  if (onList && typeof inviter === 'string' && inviter && inviter !== email && !me.attributes?.REF_CREDITED) {
    // Mark first, so two quick reloads cannot count the same friend twice.
    if (await write(email, { REF_CREDITED: true })) {
      const them = await read(inviter);
      if (them) await write(inviter, { REFERRALS: (Number(them.attributes?.REFERRALS) || 0) + 1 });
    }
  }

  return json(200, { ...base, count: Number(me.attributes?.REFERRALS) || 0 });
}

/** @param {{ request: Request, env: Record<string, string | undefined> }} context */
export async function onRequestPost(context) {
  return handleReferral(context.request, context.env);
}

export function onRequest() {
  return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
}
