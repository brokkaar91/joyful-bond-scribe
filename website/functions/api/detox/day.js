import { handleDetoxDay } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxDay(context.request, context.env);
}
