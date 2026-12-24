/**
 * When ScreenLimit asks for notifications (Geoff, 2026-12-24). Not in the
 * setup: nobody knows yet what they would be for. Once, the first time you are
 * back in ScreenLimit after a pause really came up. Whoever says no is left
 * alone; Settings → Permissions still has the switch.
 */
export function timeToAskNotifications(p: {
  /** Android has been asked what is allowed; before that `allowed` says nothing. */
  checked: boolean;
  allowed: boolean;
  onboardingDone: boolean;
  /** A pause has come up before one of your apps. */
  paused: boolean;
  asked: boolean;
}): boolean {
  return p.checked && !p.allowed && p.onboardingDone && p.paused && !p.asked;
}
