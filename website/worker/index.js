import { handleInviteJoin, handleInviteStatus } from '../functions/api/invite.js';
import { handleReferral } from '../functions/api/referral.js';
import { handleStudent } from '../functions/api/student.js';
import { handleWaitlist } from '../functions/api/waitlist.js';
import { isCode, playLink } from '../server/invites.js';

/**
 * The Cloudflare Worker for getscreenlimit.com (the "joyful-bond-scribe"
 * Worker, built from main by Workers Builds). The site itself is static and
 * served from dist/ by the assets binding; only the /api endpoints run code
 * here, plus /i/<code>, the app's invite links, the old /plan addresses, and
 * the Dutch pages (for their own "not found" page). They share their handlers
 * with functions/api/*, so the behaviour and the tests are the same wherever
 * the site is hosted.
 */
const ROUTES = {
  '/api/waitlist': handleWaitlist,
  '/api/referral': handleReferral,
  // The student check (server/student.js): a code to a school address.
  '/api/student': handleStudent,
  '/api/invite/status': handleInviteStatus,
  '/api/invite/join': handleInviteJoin,
};

/**
 * Pages that are gone, and where their visitors are helped now. The free 7-day
 * plan by email left the site on 2026-12-24 (docs/DECISIONS.md); links in old
 * mails and posts open the guide about the same thing.
 */
const MOVED = {
  '/plan': '/blog/how-to-stop-doomscrolling/',
  '/plan/start': '/blog/how-to-stop-doomscrolling/',
  '/nl/plan': '/nl/blog/how-to-stop-doomscrolling/',
  '/nl/plan/start': '/nl/blog/how-to-stop-doomscrolling/',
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
 * A page from dist/. A Dutch address that does not exist gets the Dutch "not
 * found" page; the assets binding alone would always serve the English one.
 * @param {Request} request
 * @param {URL} url
 * @param {Record<string, any>} env
 */
async function page(request, url, env) {
  const response = await env.ASSETS.fetch(request);
  if (response.status !== 404 || !url.pathname.startsWith('/nl/')) return response;
  const nl = await env.ASSETS.fetch(new Request(new URL('/nl/404/', url), { headers: request.headers }));
  if (!nl.ok) return response;
  return new Response(nl.body, { status: 404, headers: nl.headers });
}

/**
 * @param {Request} request
 * @param {Record<string, any>} env
 */
export async function route(request, env) {
  const url = new URL(request.url);
  // An invite link from the app: straight to Google Play, carrying the code.
  const invite = /^\/i\/([^/]+)\/?$/.exec(url.pathname);
  if (invite) {
    // Not a code we made: the homepage, with its waitlist, rather than an error.
    if (!isCode(invite[1])) return env.ASSETS.fetch(new Request(new URL('/', url), request));
    return new Response(null, { status: 302, headers: { location: playLink(invite[1]), 'cache-control': 'no-store' } });
  }
  const moved = MOVED[url.pathname.replace(/\/+$/, '')];
  if (moved) return Response.redirect(new URL(moved + url.search, url).href, 301);

  const handler = ROUTES[url.pathname];
  if (!handler) return page(request, url, env);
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

  let response;
  try {
    response = await handler(request, env);
  } catch {
    // Never an unhandled exception (Cloudflare's error page, or a stack trace).
    return plain(500, 'Something went wrong');
  }
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  return new Response(response.body, { status: response.status, headers });
}

export default { fetch: route };
