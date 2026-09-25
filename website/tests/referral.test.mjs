/**
 * Tests for invite links (server/referral.js), the referral function
 * (functions/api/referral.js) and what the waitlist sends when invites are on.
 * Brevo is a fake that keeps contacts in memory. Run with `npm test`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emailFrom, tokenFor } from '../server/referral.js';
import { handleReferral } from '../functions/api/referral.js';
import { handleWaitlist } from '../functions/api/waitlist.js';

const SECRET = 'test-secret';
const env = { BREVO_API_KEY: 'k', BREVO_LIST_ID: '7', BREVO_TEMPLATE_EN: '3', BREVO_TEMPLATE_NL: '4', REFERRAL_SECRET: SECRET };

/** A fake Brevo contacts API. */
function fakeBrevo(contacts) {
  const calls = [];
  const send = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.endsWith('/doubleOptinConfirmation')) return new Response(null, { status: 201 });
    const email = decodeURIComponent(url.split('/contacts/')[1]);
    const contact = contacts[email];
    if (!contact) return new Response(JSON.stringify({ code: 'document_not_found' }), { status: 404 });
    if (init.method === 'PUT') {
      Object.assign(contact.attributes, JSON.parse(init.body).attributes);
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify({ email, ...contact }), { status: 200 });
  };
  return { send, calls };
}

const post = (body) =>
  new Request('https://getscreenlimit.com/api/referral', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  });

test('a token is stable, opens only with the secret and hides the address', async () => {
  const t = await tokenFor('amy@example.nl', SECRET);
  assert.equal(t, await tokenFor('amy@example.nl', SECRET));
  assert.notEqual(t, await tokenFor('bob@example.nl', SECRET));
  assert.ok(!t.includes('amy'));
  assert.match(t, /^[A-Za-z0-9_-]+$/);
  assert.equal(await emailFrom(t, SECRET), 'amy@example.nl');
  assert.equal(await emailFrom(t, 'other-secret'), null);
  assert.equal(await emailFrom(t.slice(0, -2) + 'AA', SECRET), null);
  assert.equal(await emailFrom('not a token!', SECRET), null);
  assert.equal(await emailFrom('', SECRET), null);
});

test('the waitlist stores the inviter, the invite link and the channel', async () => {
  const amy = await tokenFor('amy@example.nl', SECRET);
  const brevo = fakeBrevo({});
  const fd = new FormData();
  for (const [k, v] of Object.entries({ email: 'Bob@Example.nl', lang: 'nl', source: 'hero', channel: 'Instagram!', ref: amy })) fd.append(k, v);
  const r = await handleWaitlist(
    new Request('https://getscreenlimit.com/api/waitlist', { method: 'POST', body: fd, headers: { accept: 'application/json' } }),
    env,
    brevo.send,
  );
  assert.equal(r.status, 200);
  const sent = JSON.parse(brevo.calls[0].init.body);
  const bob = await tokenFor('bob@example.nl', SECRET);
  assert.equal(sent.attributes.REFERRED_BY, 'amy@example.nl');
  assert.equal(sent.attributes.REF_LINK, `https://getscreenlimit.com/nl/?ref=${bob}`);
  assert.equal(sent.attributes.SOURCE, 'hero/instagram');
  assert.equal(sent.redirectionUrl, `https://getscreenlimit.com/nl/waitlist/confirmed?t=${bob}`);
});

test('inviting yourself, a broken link or no secret adds no invite fields', async () => {
  const self = await tokenFor('amy@example.nl', SECRET);
  for (const [ref, e] of [[self, env], ['garbage', env], [self, { ...env, REFERRAL_SECRET: '' }]]) {
    const brevo = fakeBrevo({});
    const fd = new FormData();
    fd.append('email', 'amy@example.nl');
    fd.append('ref', ref);
    await handleWaitlist(
      new Request('https://getscreenlimit.com/api/waitlist', { method: 'POST', body: fd, headers: { accept: 'application/json' } }),
      e,
      brevo.send,
    );
    const sent = JSON.parse(brevo.calls[0].init.body);
    assert.equal(sent.attributes.REFERRED_BY, undefined);
    if (!e.REFERRAL_SECRET) assert.equal(sent.redirectionUrl, 'https://getscreenlimit.com/waitlist/confirmed');
  }
});

test('the plan form gets its own confirmation page and template', async () => {
  const brevo = fakeBrevo({});
  const fd = new FormData();
  fd.append('email', 'cat@example.com');
  fd.append('source', 'plan');
  await handleWaitlist(
    new Request('https://getscreenlimit.com/api/waitlist', { method: 'POST', body: fd, headers: { accept: 'application/json' } }),
    { ...env, BREVO_TEMPLATE_PLAN_EN: '9' },
    brevo.send,
  );
  const sent = JSON.parse(brevo.calls[0].init.body);
  assert.equal(sent.templateId, 9);
  assert.equal(sent.redirectionUrl, 'https://getscreenlimit.com/plan/start/');
  assert.equal(sent.attributes.SOURCE, 'plan');
});

test('a confirmed friend counts once for the inviter', async () => {
  const contacts = {
    'amy@example.nl': { listIds: [7], attributes: { REFERRALS: 1 } },
    'bob@example.nl': { listIds: [7], attributes: { REFERRED_BY: 'amy@example.nl' } },
  };
  const brevo = fakeBrevo(contacts);
  const bob = await tokenFor('bob@example.nl', SECRET);

  let r = await handleReferral(post({ t: bob, lang: 'nl' }), env, brevo.send);
  let body = await r.json();
  assert.equal(body.ok, true);
  assert.equal(body.link, `https://getscreenlimit.com/nl/?ref=${bob}`);
  assert.equal(body.goal, 3);
  assert.equal(contacts['amy@example.nl'].attributes.REFERRALS, 2);
  assert.equal(contacts['bob@example.nl'].attributes.REF_CREDITED, true);

  // Reloading the page does not count again.
  await handleReferral(post({ t: bob }), env, brevo.send);
  assert.equal(contacts['amy@example.nl'].attributes.REFERRALS, 2);

  // Amy sees her own count.
  r = await handleReferral(post({ t: await tokenFor('amy@example.nl', SECRET) }), env, brevo.send);
  body = await r.json();
  assert.equal(body.count, 2);
});

test('an unconfirmed friend does not count, and bad input is refused', async () => {
  const contacts = {
    'amy@example.nl': { listIds: [7], attributes: {} },
    'eve@example.nl': { listIds: [], attributes: { REFERRED_BY: 'amy@example.nl' } },
  };
  const brevo = fakeBrevo(contacts);
  await handleReferral(post({ t: await tokenFor('eve@example.nl', SECRET) }), env, brevo.send);
  assert.equal(contacts['amy@example.nl'].attributes.REFERRALS, undefined);

  assert.equal((await handleReferral(post({ t: 'nope' }), env, brevo.send)).status, 400);
  const off = await handleReferral(post({ t: 'x' }), { ...env, REFERRAL_SECRET: '' }, brevo.send);
  assert.deepEqual(await off.json(), { ok: false, error: 'off' });

  // Unknown in Brevo (not confirmed yet): still gets a link.
  const r = await handleReferral(post({ t: await tokenFor('new@example.nl', SECRET) }), env, brevo.send);
  const body = await r.json();
  assert.equal(body.ok, true);
  assert.equal(body.count, 0);
});
