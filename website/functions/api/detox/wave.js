import { handleDetoxWave } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxWave(context.request, context.env);
}
