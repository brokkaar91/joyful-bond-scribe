import { handleInviteJoin } from '../invite.js';

/** @param {{ request: Request, env: Record<string, string | undefined> }} context */
export async function onRequestPost(context) {
  return handleInviteJoin(context.request, context.env);
}
