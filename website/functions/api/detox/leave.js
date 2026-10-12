import { handleDetoxLeave } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxLeave(context.request, context.env);
}
