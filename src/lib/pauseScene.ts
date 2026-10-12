import { tr } from '@/i18n';

/**
 * Which picture the pause shows (Geoff, 2026-10-05: SP1–SP5, "kunnen ze niet
 * roulerend voorkomen?"). Not a lottery: the moment picks first, and only an
 * ordinary pause takes turns. Pure, so it is tested without React Native.
 *
 * - focus  BS1: a Focus or a block is running; the app is drawn into the shield.
 * - pact   SP5: inside the evening window of the person's own pact; their words in light.
 * - sand   SP3: the app's timer or the daily limit is used up; every grain a minute.
 * - aurora SP1: the whole screen breathes along.
 * - water  SP2: the app sinks into dark water.
 */
export type PauseScene = 'aurora' | 'water' | 'sand' | 'pact' | 'focus';

/** What the person can pick in Settings: take turns, or one picture always. */
export type PauseStyle = 'rotate' | 'aurora' | 'water' | 'sand' | 'pact';

export const PAUSE_STYLES: PauseStyle[] = ['rotate', 'aurora', 'water', 'sand', 'pact'];

/** An ordinary pause takes turns: the breath and the water, now and then the sand. */
const TURNS: PauseScene[] = ['aurora', 'water', 'aurora', 'water', 'sand'];

export type SceneInput = {
  style: PauseStyle;
  /** A Focus or a block is running for this app. */
  block: boolean;
  /** Inside the evening window of a pact that covers this app. */
  pactNow: boolean;
  /** The app's timer or the daily limit is used up. */
  overBudget: boolean;
  /** Minutes in this app today are known and above zero; the sand counts them. */
  minutesKnown: boolean;
  /** Any whole number that changes from pause to pause, such as today's opens. */
  turn: number;
};

export function choosePauseScene(input: SceneInput): PauseScene {
  if (input.block) return 'focus';
  const can = (scene: PauseScene) => (scene === 'pact' ? input.pactNow : scene === 'sand' ? input.minutesKnown : true);
  if (input.style !== 'rotate') return can(input.style) ? input.style : 'aurora';
  if (input.pactNow) return 'pact';
  if (input.overBudget && input.minutesKnown) return 'sand';
  const turns = TURNS.filter(can);
  const i = ((Math.trunc(input.turn) % turns.length) + turns.length) % turns.length;
  return turns[i]!;
}

/**
 * The words of a promise one by one, for SP5. Punctuation stays with its word,
 * so "23:00," never stands alone.
 */
export function promiseWords(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/** The name of a style in Settings → Pause style. */
export function pauseStyleName(style: PauseStyle): string {
  switch (style) {
    case 'aurora':
      return tr('Northern lights');
    case 'water':
      return tr('Dark water');
    case 'sand':
      return tr('Falling sand');
    case 'pact':
      return tr('Your pact in light');
    default:
      return tr('Taking turns');
  }
}
