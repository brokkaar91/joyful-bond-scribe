import { handleDetoxLeague } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxLeague(context.request, context.env);
}
