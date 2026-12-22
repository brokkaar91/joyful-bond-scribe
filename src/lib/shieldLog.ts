/**
 * What happened on Apple's shields while ScreenLimit was closed, turned into
 * the same history Android keeps. What the user chooses in ScreenLimit itself
 * is written down there, so the native side does not report it again.
 */
export type ShieldLine = { at: number; id: string; what: string; minutes?: number };

export type ShieldHistory =
  /** "Do something else" on the shield, or the way in for when ScreenLimit did not come up. */
  | { kind: 'pause'; package: string; at: number; outcome: 'let-go' | 'opened' }
  /** The Scroll limit came up after this many minutes. */
  | { kind: 'scroll'; package: string; at: number; startedAt: number }
  | { kind: 'scroll-stop'; package: string; at: number }
  /** A notification went out; the key src/services/nudges.ts uses for it. */
  | { kind: 'nudge'; key: string; at: number };

export function shieldHistory({ at, id, what, minutes = 0 }: ShieldLine): ShieldHistory | null {
  switch (what) {
    case 'closed':
      return { kind: 'pause', package: id, at, outcome: 'let-go' };
    case 'opened':
      return { kind: 'pause', package: id, at, outcome: 'opened' };
    case 'scroll':
      return { kind: 'scroll', package: id, at, startedAt: at - minutes * 60_000 };
    case 'scroll-stop':
      return { kind: 'scroll-stop', package: id, at };
    case 'warned':
      return { kind: 'nudge', key: id.replace(/^warn/, 'budget80'), at };
    default:
      // "early", "refused" and the like: only for finding out what an iPhone does.
      return null;
  }
}
