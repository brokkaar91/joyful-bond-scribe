import { handleDetoxJoin } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxJoin(context.request, context.env);
}
