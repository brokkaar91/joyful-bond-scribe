import {
  handleDetoxCreate,
  handleDetoxDay,
  handleDetoxJoin,
  handleDetoxLeague,
  handleDetoxLeave,
  handleDetoxPreview,
  handleDetoxRound,
  handleDetoxWager,
  handleDetoxWave,
  purgeDetox,
} from '../functions/api/detox.js';
import { handleInviteJoin, handleInviteStatus } from '../functions/api/invite.js';
import { handleReferral } from '../functions/api/referral.js';
import { handleStudent } from '../functions/api/student.js';
import { handleWaitlist } from '../functions/api/waitlist.js';
import { isLeagueCode } from '../server/detox.js';
import { isCode, playLink } from '../server/invites.js';

/**
 * The Cloudflare Worker for getscreenlimit.com (the "joyful-bond-scribe"
 * Worker, built from main by Workers Builds). The site itself is static and
 * served from dist/ by the assets binding; only the /api endpoints run code
 * here, plus /i/<code>, the app's invite links, and the Dutch pages (for their
 * own "not found" page). They share their handlers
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
  // Detox Together (server/detox.js). Without the DETOX_DB binding they answer "off".
  '/api/detox/preview': handleDetoxPreview,
  '/api/detox/create': handleDetoxCreate,
  '/api/detox/join': handleDetoxJoin,
  '/api/detox/league': handleDetoxLeague,
  '/api/detox/day': handleDetoxDay,
  '/api/detox/wave': handleDetoxWave,
  '/api/detox/wager': handleDetoxWager,
  '/api/detox/round': handleDetoxRound,
  '/api/detox/leave': handleDetoxLeave,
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
  // A Detox Together invite: the /d/ page, which reads the code from the
  // address. Dutch for /nl/d/<code>, and for a browser that prefers Dutch.
  const league = /^(\/nl)?\/d\/([^/]+)\/?$/.exec(url.pathname);
  if (league) {
    if (!isLeagueCode(league[2])) return env.ASSETS.fetch(new Request(new URL('/', url), request));
    const dutch = league[1] === '/nl' || /^nl\b/i.test(request.headers.get('accept-language') ?? '');
    const res = await env.ASSETS.fetch(new Request(new URL(dutch ? '/nl/d/' : '/d/', url), { headers: request.headers }));
    const headers = new Headers(res.headers);
    headers.set('cache-control', 'no-store');
    headers.set('x-robots-tag', 'noindex');
    return new Response(res.body, { status: res.status, headers });
  }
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

/**
 * The daily clean-up (cron trigger in wrangler.jsonc): Detox Together members
 * not seen for 30 days, and leagues with nobody left.
 * @param {unknown} _event @param {Record<string, any>} env @param {{ waitUntil: (p: Promise<unknown>) => void }} ctx
 */
export function scheduled(_event, env, ctx) {
  ctx.waitUntil(purgeDetox(env).catch(() => undefined));
}

export default { fetch: route, scheduled };
