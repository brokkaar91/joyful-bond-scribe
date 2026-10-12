import { handleDetoxPreview } from '../detox.js';

/** @param {{ request: Request, env: Record<string, any> }} context */
export async function onRequestPost(context) {
  return handleDetoxPreview(context.request, context.env);
}
