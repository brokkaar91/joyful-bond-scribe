import { tr } from '@/i18n';

import { formatDuration, ordinal } from './format';
import { inSentence, pickEveryday } from './everyday';

/**
 * The headline of the pause (Geoff, 2026-09-28: "an emotional message, like
 * Q3, but never the same one"). Several kinds, chosen by the moment — the
 * first open today, time already spent, many opens, late at night, a goal
 * passed — and within a kind by the pause's seed. Warm, never shaming
 * (CLAUDE.md "Tone of voice"): the app is built to pull, the person is not
 * the problem.
 */
export type PauseContext = {
  app: string;
  /** Minutes in this app today, before this open. */
  minutesToday: number;
  /** Pauses of this app earlier today; this one is number prior + 1. */
  priorOpens: number;
  isNight: boolean;
  overGoal: boolean;
  seed: number;
};

export type Headline = { title: string; sub: string };

function pick<T>(list: T[], seed: number): T {
  return list[seed % list.length]!;
}

export function pauseHeadline(ctx: PauseContext): Headline {
  const { app } = ctx;
  const nth = ctx.priorOpens + 1;
  const time = formatDuration(ctx.minutesToday);
  const thing = pickEveryday(ctx.minutesToday, ctx.seed, 1)[0];
  const sub =
    ctx.minutesToday >= 1
      ? tr('{time} on {app} today · {nth} time today', { time, app, nth: ordinal(nth) })
      : tr('{nth} time today', { nth: ordinal(nth) });

  if (ctx.isNight) {
    return {
      title: pick(
        [
          tr('It’s late. {app} will still be there tomorrow.', { app }),
          tr('Your sleep is worth more than this scroll.'),
          tr('Tomorrow-you will thank you for putting it down.'),
        ],
        ctx.seed,
      ),
      sub,
    };
  }
  if (ctx.overGoal) {
    return {
      title: pick(
        [tr('You’re past your goal for today. Still your call.'), tr('Your goal for today is used up. What do you really want now?')],
        ctx.seed,
      ),
      sub,
    };
  }
  if (thing && ctx.minutesToday >= 30) {
    const t = inSentence(thing);
    return {
      title: pick(
        [
          tr('You’ve spent {thing} on {app} today.', { thing: t, app }),
          tr('{app} has had {thing} of your day already.', { app, thing: t }),
          tr('That’s {thing} today. Is this how you want the rest to go?', { thing: t }),
          tr('Imagine {thing} somewhere else today.', { thing: t }),
        ],
        ctx.seed,
      ),
      sub,
    };
  }
  if (ctx.priorOpens >= 4) {
    return {
      title: pick(
        [
          tr('You keep coming back. That’s how {app} is built.', { app }),
          tr('{nth} time today. What are you hoping to find?', { nth: ordinal(nth) }),
          tr('Every open is a small choice. This one’s yours.'),
        ],
        ctx.seed,
      ),
      sub,
    };
  }
  if (ctx.priorOpens === 0) {
    return {
      title: pick(
        [
          tr('Take a breath before you dive in.'),
          tr('A moment for yourself first.'),
          tr('{app} can wait a few seconds.', { app }),
        ],
        ctx.seed,
      ),
      sub,
    };
  }
  return {
    title: pick(
      [
        tr('{app} can wait a moment.', { app }),
        tr('Was this a choice, or a reflex?'),
        tr('Your day is still yours.'),
        tr('Just breathe for a moment.'),
      ],
      ctx.seed,
    ),
    sub,
  };
}
