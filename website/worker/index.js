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

export default {
  /**
   * @param {Request} request
   * @param {Record<string, any>} env
   */
  async fetch(request, env) {
    const handler = ROUTES[new URL(request.url).pathname];
    if (!handler) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
    }
    return handler(request, env);
  },
};
