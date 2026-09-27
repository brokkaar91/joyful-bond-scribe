import { test } from 'node:test';
import assert from 'node:assert/strict';

import { route } from '../worker/index.js';

const assets = { fetch: async () => new Response('page', { status: 200 }) };
const env = { ASSETS: assets };
const post = (path, headers = {}, body = 'email=a%40b.nl') =>
  new Request(`https://getscreenlimit.com${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body,
  });

test('pages come from the static assets', async () => {
  const r = await route(new Request('https://getscreenlimit.com/nl/'), env);
  assert.equal(await r.text(), 'page');
});

test('the form endpoints only take POST', async () => {
  const r = await route(new Request('https://getscreenlimit.com/api/waitlist'), env);
  assert.equal(r.status, 405);
  assert.equal(r.headers.get('allow'), 'POST');
});

test('a form on another website may not post here', async () => {
  const r = await route(post('/api/waitlist', { origin: 'https://evil.example' }), env);
  assert.equal(r.status, 403);
});

test('our own site, www and the Worker address may post', async () => {
  for (const origin of ['https://getscreenlimit.com', 'https://www.getscreenlimit.com']) {
    const r = await route(post('/api/waitlist', { origin }), env);
    assert.equal(r.status, 303, origin);
  }
  const own = new Request('https://joyful-bond-scribe.example.workers.dev/api/waitlist', {
    method: 'POST',
    headers: { origin: 'https://joyful-bond-scribe.example.workers.dev', 'content-type': 'application/x-www-form-urlencoded' },
    body: 'email=a%40b.nl',
  });
  assert.equal((await route(own, env)).status, 303);
});

test('oversized bodies are refused before they are read', async () => {
  const r = await route(post('/api/waitlist', { origin: 'https://getscreenlimit.com', 'content-length': '999999' }), env);
  assert.equal(r.status, 413);
});

test('answers carry nosniff, and the optional limiter can say no', async () => {
  const ok = await route(post('/api/waitlist', { origin: 'https://getscreenlimit.com', accept: 'application/json' }), env);
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  const limited = await route(post('/api/waitlist'), { ...env, LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
});
