/**
 * When ScreenLimit asks for notifications (Geoff, 2026-12-27: "Bedenk wel juiste
 * moment om het te vragen"). Not in the setup, where nobody knows yet what they
 * would be for, and not on Today, where nothing just happened. On the shield that
 * ends a turn: the app closed without a word, and right then "a message a minute
 * before" is worth something. Settings has the switch for everyone else.
 */
export type NotificationsAsked = {
  /** How many shields the question stood on. */
  shown: number;
  /** They tapped the button; Android's own question did the rest. */
  answered: boolean;
};

export const NEVER_ASKED: NotificationsAsked = { shown: 0, answered: false };

/** Passed over this often is a no. */
export const ASK_TIMES = 3;

export function timeToAskNotifications(p: {
  /** They are off, and Android would still show its question. */
  canAsk: boolean;
  /** "1 minute left" is on: without it a yes would bring nothing here. */
  headsUp: boolean;
  asked: NotificationsAsked;
}): boolean {
  return p.canAsk && p.headsUp && !p.asked.answered && p.asked.shown < ASK_TIMES;
}
