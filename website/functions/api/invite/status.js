import { handleInviteStatus } from '../invite.js';

/** @param {{ request: Request, env: Record<string, string | undefined> }} context */
export async function onRequestPost(context) {
  return handleInviteStatus(context.request, context.env);
}
