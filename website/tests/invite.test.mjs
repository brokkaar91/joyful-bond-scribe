import { test } from 'node:test';
import assert from 'node:assert/strict';

import { handleInviteJoin, handleInviteStatus } from '../functions/api/invite.js';
import { appUserFrom, codeFor, playLink, rewardsDue } from '../server/invites.js';
import { route } from '../worker/index.js';

const SECRET = 'test-secret-that-is-long-enough';
const env = { REFERRAL_SECRET: SECRET, REVENUECAT_SECRET: 'sk_test' };
const ALICE = '$RCAnonymousID:0123456789abcdef0123456789abcdef';
const BOB = '$RCAnonymousID:fedcba9876543210fedcba9876543210';
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-10-03T12:00:00Z');

/** A fake RevenueCat: customers with attributes and first_seen, and a log of grants. */
function fakeRevenueCat(customers) {
  const grants = [];
  const send = async (url, init = {}) => {
    const path = new URL(url).pathname.replace('/v1/subscribers/', '');
    const [id, ...rest] = path.split('/').map(decodeURIComponent);
    const c = customers[id];
    if (!c) return new Response('{}', { status: 404 });
    if (rest[0] === 'attributes') {
      const { attributes } = JSON.parse(init.body);
      for (const [k, v] of Object.entries(attributes)) c.attrs[k] = v.value;
      return new Response('{}', { status: 200 });
    }
    if (rest[0] === 'entitlements') {
      grants.push([id, JSON.parse(init.body).duration]);
      return new Response('{}', { status: 201 });
    }
    const subscriber_attributes = Object.fromEntries(Object.entries(c.attrs).map(([k, v]) => [k, { value: v }]));
    return new Response(JSON.stringify({ subscriber: { first_seen: c.firstSeen, subscriber_attributes } }), { status: 200 });
  };
  return { send, grants };
}

const req = (body) => new Request('https://getscreenlimit.com/api/invite/x', { method: 'POST', body: JSON.stringify(body) });

test('a code hides the id and leads back to it', async () => {
  const code = await codeFor(ALICE, SECRET);
  assert.match(code, /^[A-Za-z0-9_-]{22}$/);
  assert.ok(!code.includes('0123'));
  assert.equal(await codeFor(ALICE, SECRET), code);
  assert.equal(await appUserFrom(code, SECRET), ALICE);
  assert.notEqual(await appUserFrom(code, 'another-secret-entirely'), ALICE);
  assert.equal(await codeFor('someone@example.com', SECRET), null);
  assert.equal(await appUserFrom('not a code', SECRET), null);
});

test('rewards come at 3, 5 and 10 friends, once each', () => {
  assert.deepEqual(rewardsDue(2, 0), []);
  assert.deepEqual(rewardsDue(3, 0).map((t) => t.duration), ['monthly']);
  assert.deepEqual(rewardsDue(5, 3).map((t) => t.duration), ['yearly']);
  assert.deepEqual(rewardsDue(5, 0).map((t) => t.duration), ['monthly', 'yearly']);
  assert.deepEqual(rewardsDue(10, 5).map((t) => t.duration), ['lifetime']);
  assert.deepEqual(rewardsDue(12, 10), []);
});

test('the endpoints are off without their secrets', async () => {
  const r = await handleInviteStatus(req({ user: ALICE }), {});
  assert.deepEqual(await r.json(), { ok: false, error: 'off' });
});

test('status gives the link and the count', async () => {
  const rc = fakeRevenueCat({ [ALICE]: { firstSeen: '2026-09-01T00:00:00Z', attrs: { sl_invites: '2' } } });
  const r = await handleInviteStatus(req({ user: ALICE }), env, rc.send);
  const body = await r.json();
  assert.equal(body.ok, true);
  assert.equal(body.count, 2);
  assert.equal(body.link, `https://getscreenlimit.com/i/${await codeFor(ALICE, SECRET)}`);
});

test('a friend counts once, and the third grants a month', async () => {
  const code = await codeFor(ALICE, SECRET);
  const rc = fakeRevenueCat({
    [ALICE]: { firstSeen: '2026-09-01T00:00:00Z', attrs: { sl_invites: '2' } },
    [BOB]: { firstSeen: new Date(NOW - 3 * DAY).toISOString(), attrs: {} },
  });
  const first = await (await handleInviteJoin(req({ code, user: BOB }), env, rc.send, NOW)).json();
  assert.deepEqual(first, { ok: true, counted: true });
  const again = await (await handleInviteJoin(req({ code, user: BOB }), env, rc.send, NOW)).json();
  assert.deepEqual(again, { ok: true, counted: false });
  assert.deepEqual(rc.grants, [[ALICE, 'monthly']]);
});

test('a brand-new id, or inviting yourself, does not count', async () => {
  const code = await codeFor(ALICE, SECRET);
  const rc = fakeRevenueCat({
    [ALICE]: { firstSeen: '2026-09-01T00:00:00Z', attrs: {} },
    [BOB]: { firstSeen: new Date(NOW - 60_000).toISOString(), attrs: {} },
  });
  assert.equal((await (await handleInviteJoin(req({ code, user: BOB }), env, rc.send, NOW)).json()).error, 'too-new');
  assert.equal((await handleInviteJoin(req({ code, user: ALICE }), env, rc.send, NOW)).status, 400);
  assert.deepEqual(rc.grants, []);
});

test('an invite link goes to Google Play with the code', async () => {
  const code = await codeFor(ALICE, SECRET);
  const r = await route(new Request(`https://getscreenlimit.com/i/${code}`), { ASSETS: { fetch: async () => new Response('page') } });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), playLink(code));
  assert.ok(playLink(code).includes('referrer=ref%3D'));
});
