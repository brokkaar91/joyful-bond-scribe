import { handleReferral } from '../functions/api/referral.js';
import { handleWaitlist } from '../functions/api/waitlist.js';

/**
 * The Cloudflare Worker for getscreenlimit.com (the "joyful-bond-scribe"
 * Worker, built from main by Workers Builds). The site itself is static and
 * served from dist/ by the assets binding; only the two form endpoints run
 * code here. They share their handlers with functions/api/*, so the
 * behaviour and the tests are the same wherever the site is hosted.
 */
const ROUTES = {
  '/api/waitlist': handleWaitlist,
  '/api/referral': handleReferral,
};

/** Our own addresses; a form on any other site may not post here. */
const SITES = ['https://getscreenlimit.com', 'https://www.getscreenlimit.com'];

/** A waitlist form is a few hundred bytes; anything far bigger is not one. */
const MAX_BODY = 16 * 1024;

/** @param {number} status @param {string} text @param {Record<string, string>} [extra] */
function plain(status, text, extra = {}) {
  return new Response(text, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', ...extra },
  });
}

/**
 * @param {Request} request
 * @param {Record<string, any>} env
 */
export async function route(request, env) {
  const url = new URL(request.url);
  const handler = ROUTES[url.pathname];
  if (!handler) return env.ASSETS.fetch(request);
  if (request.method !== 'POST') return plain(405, 'Method Not Allowed', { allow: 'POST' });

  // Browsers always send Origin on a POST: refuse posts from other websites.
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin && !SITES.includes(origin)) return plain(403, 'Forbidden');

  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY) return plain(413, 'Payload Too Large');

  // Optional per-visitor limit: add a rate-limit binding named LIMITER to
  // switch it on (website/README.md). Without it, the Cloudflare dashboard
  // rule does the same job.
  if (env.LIMITER) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const { success } = await env.LIMITER.limit({ key: `${url.pathname}:${ip}` }).catch(() => ({ success: true }));
    if (!success) return plain(429, 'Too Many Requests', { 'retry-after': '60' });
  }

  const response = await handler(request, env);
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  return new Response(response.body, { status: response.status, headers });
}

export default { fetch: route };
