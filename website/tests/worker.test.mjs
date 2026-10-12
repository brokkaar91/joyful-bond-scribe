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

test('a post without a form body is a bad email, not a server error', async () => {
  const r = await route(
    new Request('https://getscreenlimit.com/api/waitlist', { method: 'POST', headers: { origin: 'https://getscreenlimit.com', accept: 'application/json' } }),
    env,
  );
  assert.ok(r.status < 500, String(r.status));
});

test('a handler that throws answers 500 without details', async () => {
  const broken = new Request('https://getscreenlimit.com/api/waitlist', {
    method: 'POST',
    headers: { origin: 'https://getscreenlimit.com', 'content-type': 'application/json' },
    body: '{}',
  });
  Object.defineProperty(broken, 'json', { value: () => { throw new Error('boom'); } });
  const r = await route(broken, env);
  assert.equal(r.status, 500);
  assert.equal(await r.text(), 'Something went wrong');
});

test('a Dutch address that does not exist gets the Dutch not-found page', async () => {
  const site = {
    fetch: async (req) => {
      const path = new URL(req.url).pathname;
      if (path === '/nl/404/') return new Response('niet gevonden', { status: 200 });
      return new Response('not found', { status: 404 });
    },
  };
  const nl = await route(new Request('https://getscreenlimit.com/nl/bestaat-niet'), { ASSETS: site });
  assert.equal(nl.status, 404);
  assert.equal(await nl.text(), 'niet gevonden');
  const en = await route(new Request('https://getscreenlimit.com/missing'), { ASSETS: site });
  assert.equal(await en.text(), 'not found');
});

test('a Detox Together invite serves the /d/ page, Dutch for a Dutch browser', async () => {
  const asked = [];
  const env = { ASSETS: { fetch: async (req) => (asked.push(new URL(req.url).pathname), new Response('page')) } };
  const en = await route(new Request('https://getscreenlimit.com/d/ABCDEFGH'), env);
  assert.equal(await en.text(), 'page');
  assert.equal(en.headers.get('x-robots-tag'), 'noindex');
  await route(new Request('https://getscreenlimit.com/d/ABCDEFGH', { headers: { 'accept-language': 'nl-BE,nl;q=0.9,en;q=0.8' } }), env);
  await route(new Request('https://getscreenlimit.com/nl/d/ABCDEFGH/'), env);
  assert.deepEqual(asked, ['/d/', '/nl/d/', '/nl/d/']);
});

test('a Detox Together link without a real code goes to the homepage', async () => {
  const asked = [];
  const env = { ASSETS: { fetch: async (req) => (asked.push(new URL(req.url).pathname), new Response('home')) } };
  await route(new Request('https://getscreenlimit.com/d/<script>'), env);
  await route(new Request('https://getscreenlimit.com/d/abcdefgh'), env);
  assert.deepEqual(asked, ['/', '/']);
});
