import { handleDetoxRound } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxRound(context.request, context.env);
}
