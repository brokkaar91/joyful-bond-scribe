/**
 * Tests for the waitlist function (functions/api/waitlist.js), with Brevo
 * replaced by a fake. Run with `npm test` in website/.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleWaitlist, onRequest } from '../functions/api/waitlist.js';

const form = (fields, json = true) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return new Request('https://getscreenlimit.com/api/waitlist', { method: 'POST', body: fd, headers: json ? { accept: 'application/json' } : {} });
};
const calls = [];
const brevo = (status, body = {}) => async (url, init) => { calls.push({ url, init }); return new Response(status === 204 ? null : JSON.stringify(body), { status }); };
const env = { BREVO_API_KEY: 'k', BREVO_LIST_ID: '7', BREVO_TEMPLATE_EN: '3', BREVO_TEMPLATE_NL: '4' };

test('the waitlist validates, answers and calls Brevo with double opt-in', async () => {
  // test mode
  let r = await handleWaitlist(form({ email: 'a@b.nl', lang: 'nl' }), {});
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, test: true });
  // invalid email
  r = await handleWaitlist(form({ email: 'nope' }), {});
  assert.equal(r.status, 400);
  // honeypot
  r = await handleWaitlist(form({ email: 'x', company: 'spam inc' }), env, brevo(500));
  assert.equal(r.status, 200); assert.equal(calls.length, 0);
  // no-JS post redirects
  r = await handleWaitlist(form({ email: 'a@b.nl', lang: 'nl' }, false), {});
  assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/nl/waitlist/check-email');
  r = await handleWaitlist(form({ email: 'bad', lang: 'en' }, false), {});
  assert.equal(r.headers.get('location'), '/#waitlist');
  // real call, Dutch, iPhone: no beta even if ticked
  r = await handleWaitlist(form({ email: ' Geoff@Example.NL ', lang: 'nl', platform: 'iphone', beta: 'yes', source: 'hero' }), env, brevo(201));
  assert.equal(r.status, 200);
  const sent = JSON.parse(calls.at(-1).init.body);
  assert.equal(sent.email, 'geoff@example.nl'); assert.equal(sent.templateId, 4); assert.deepEqual(sent.includeListIds, [7]);
  assert.equal(sent.redirectionUrl, 'https://getscreenlimit.com/nl/waitlist/confirmed');
  assert.deepEqual(sent.attributes, { PLATFORM: 'iphone', LANGUAGE: 'nl', BETA: false, SOURCE: 'hero' });
  assert.equal(calls.at(-1).init.headers['api-key'], 'k');
  // android beta
  await handleWaitlist(form({ email: 'a@b.com', platform: 'android', beta: 'yes' }), env, brevo(204));
  assert.equal(JSON.parse(calls.at(-1).init.body).attributes.BETA, true);
  // duplicate is success, other errors are not
  r = await handleWaitlist(form({ email: 'a@b.com' }), env, brevo(400, { code: 'duplicate_parameter' }));
  assert.equal(r.status, 200);
  r = await handleWaitlist(form({ email: 'a@b.com' }), env, brevo(401, { code: 'unauthorized' }));
  assert.equal(r.status, 502);
  r = await handleWaitlist(form({ email: 'a@b.com' }), { BREVO_API_KEY: 'k' }, brevo(201));
  assert.equal(r.status, 500);
  // network failure
  r = await handleWaitlist(form({ email: 'a@b.com' }), env, async () => { throw new Error('down'); });
  assert.equal(r.status, 502);
  // GET
  assert.equal(onRequest().status, 405);
});
