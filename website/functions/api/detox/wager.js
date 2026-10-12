import { handleDetoxWager } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxWager(context.request, context.env);
}
