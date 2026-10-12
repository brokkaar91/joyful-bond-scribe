import { handleDetoxCreate } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxCreate(context.request, context.env);
}
