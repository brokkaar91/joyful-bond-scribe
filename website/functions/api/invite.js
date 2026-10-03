/**
 * The app's invite endpoints (see server/invites.js for how it works).
 *
 *   POST /api/invite/status  { user }        → { ok, code, link, count }
 *   POST /api/invite/join    { code, user }  → { ok, counted }
 *
 * `user` is the caller's anonymous RevenueCat id. Nothing else is sent: no
 * names, no screen time, no apps. Needs two secrets in Cloudflare:
 *   REFERRAL_SECRET      the same one the waitlist links use
 *   REVENUECAT_SECRET    a RevenueCat secret API key (v1), to read and write
 *                        the customers' attributes and grant Premium
 * Without them the endpoints answer { ok: false, error: 'off' } and the app
 * hides the invite screen.
 */

import { MIN_FRIEND_AGE_MS, appUserFrom, codeFor, inviteLink, isAnonymousId, isCode, rewardsDue } from '../../server/invites.js';

const RC = 'https://api.revenuecat.com/v1/subscribers/';
/** The app's one entitlement (src/config/billing.ts ENTITLEMENT_ID). */
const ENTITLEMENT = 'premium';

/** @param {number} status @param {object} body */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** @param {Record<string, string | undefined>} env @param {typeof fetch} send */
function revenueCat(env, send) {
  const headers = { authorization: `Bearer ${env.REVENUECAT_SECRET}`, 'content-type': 'application/json', accept: 'application/json' };
  return {
    /** @param {string} id */
    async customer(id) {
      const r = await send(RC + encodeURIComponent(id), { headers }).catch(() => null);
      if (!r || !r.ok) return null;
      const body = await r.json().catch(() => null);
      return body?.subscriber ?? null;
    },
    /** @param {string} id @param {Record<string, string>} values */
    async setAttributes(id, values) {
      const attributes = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v }]));
      const r = await send(`${RC}${encodeURIComponent(id)}/attributes`, { method: 'POST', headers, body: JSON.stringify({ attributes }) }).catch(() => null);
      return Boolean(r && r.ok);
    },
    /** @param {string} id @param {string} duration */
    async grant(id, duration) {
      const r = await send(`${RC}${encodeURIComponent(id)}/entitlements/${ENTITLEMENT}/promotional`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ duration }),
      }).catch(() => null);
      return Boolean(r && r.ok);
    },
  };
}

/** @param {any} customer @param {string} key */
function attr(customer, key) {
  return customer?.subscriber_attributes?.[key]?.value ?? null;
}

/**
 * Grant every reward the count has reached and was not granted yet, and note
 * the highest one, so a reward is never given twice.
 * @param {ReturnType<typeof revenueCat>} rc @param {string} id @param {any} customer @param {number} count
 */
async function grantDue(rc, id, customer, count) {
  let granted = Number(attr(customer, 'sl_reward')) || 0;
  for (const tier of rewardsDue(count, granted)) {
    if (!(await rc.grant(id, tier.duration))) break;
    granted = tier.friends;
    await rc.setAttributes(id, { sl_reward: String(granted) });
  }
}

/**
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @param {typeof fetch} [send]
 */
export async function handleInviteStatus(request, env, send = fetch) {
  if (!env.REFERRAL_SECRET || !env.REVENUECAT_SECRET) return json(200, { ok: false, error: 'off' });
  const body = await request.json().catch(() => ({}));
  const user = body?.user;
  if (!isAnonymousId(user)) return json(400, { ok: false, error: 'invalid-user' });

  const code = await codeFor(user, env.REFERRAL_SECRET);
  const rc = revenueCat(env, send);
  const me = await rc.customer(user);
  const count = Number(attr(me, 'sl_invites')) || 0;
  // Catches up on a reward whose grant failed when the friend joined.
  if (me) await grantDue(rc, user, me, count);
  return json(200, { ok: true, code, link: inviteLink(/** @type {string} */ (code)), count });
}

/**
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @param {typeof fetch} [send]
 * @param {number} [now]
 */
export async function handleInviteJoin(request, env, send = fetch, now = Date.now()) {
  if (!env.REFERRAL_SECRET || !env.REVENUECAT_SECRET) return json(200, { ok: false, error: 'off' });
  const body = await request.json().catch(() => ({}));
  const friend = body?.user;
  if (!isAnonymousId(friend) || !isCode(body?.code)) return json(400, { ok: false, error: 'invalid' });

  const inviter = await appUserFrom(body.code, env.REFERRAL_SECRET);
  if (!inviter || inviter === friend) return json(400, { ok: false, error: 'invalid' });

  const rc = revenueCat(env, send);
  const them = await rc.customer(friend);
  if (!them) return json(200, { ok: false, error: 'unavailable' });
  if (attr(them, 'sl_invited_by')) return json(200, { ok: true, counted: false });
  // A real friend's phone has been known to RevenueCat for days; an id made up
  // for this request was created a moment ago.
  const firstSeen = Date.parse(them.first_seen ?? '');
  if (!Number.isFinite(firstSeen) || now - firstSeen < MIN_FRIEND_AGE_MS) return json(200, { ok: false, error: 'too-new' });

  // The inviter is read before anything is written: without their current
  // count, a new one would overwrite it.
  const me = await rc.customer(inviter);
  if (!me) return json(200, { ok: false, error: 'unavailable' });
  // Mark first, so a second call cannot count the same friend twice.
  if (!(await rc.setAttributes(friend, { sl_invited_by: body.code }))) return json(200, { ok: false, error: 'unavailable' });
  const count = (Number(attr(me, 'sl_invites')) || 0) + 1;
  await rc.setAttributes(inviter, { sl_invites: String(count) });
  await grantDue(rc, inviter, me, count);
  return json(200, { ok: true, counted: true });
}
