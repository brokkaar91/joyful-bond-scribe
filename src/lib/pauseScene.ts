import { tr } from '@/i18n';

/**
 * Which picture the pause shows (Geoff, 2026-10-05: SP1–SP5, "kunnen ze niet
 * roulerend voorkomen?"). Not a lottery: the moment picks first, and only an
 * ordinary pause takes turns. Pure, so it is tested without React Native.
 *
 * - doors  SP4: the shield closes over the app like doors, then breathes and
 *          counts down (Geoff, 2026-10-12: the strict block's doors on the
 *          ordinary pause too). The default.
 * - focus  BS1: a Focus or a block is running; the app is drawn into the shield.
 * - sand   SP3: the app's timer or the daily limit is used up; every grain a minute.
 * - aurora SP1: the whole screen breathes along.
 * - water  SP2: the app sinks into dark water.
 */
export type PauseScene = 'doors' | 'aurora' | 'water' | 'sand' | 'focus';

/** What the person can pick in Settings: take turns, or one picture always. */
export type PauseStyle = 'doors' | 'rotate' | 'aurora' | 'water' | 'sand';

export const PAUSE_STYLES: PauseStyle[] = ['doors', 'rotate', 'aurora', 'water', 'sand'];

/** The style until the person picks another one. */
export const DEFAULT_PAUSE_STYLE: PauseStyle = 'doors';

/** Taking turns: the doors most often, the breath and the water, now and then the sand. */
const TURNS: PauseScene[] = ['doors', 'aurora', 'doors', 'water', 'sand'];

export type SceneInput = {
  style: PauseStyle;
  /** A Focus or a block is running for this app. */
  block: boolean;
  /** The app's timer or the daily limit is used up. */
  overBudget: boolean;
  /** Minutes in this app today are known and above zero; the sand counts them. */
  minutesKnown: boolean;
  /** Any whole number that changes from pause to pause, such as today's opens. */
  turn: number;
};

export function choosePauseScene(input: SceneInput): PauseScene {
  if (input.block) return 'focus';
  const can = (scene: PauseScene) => (scene === 'sand' ? input.minutesKnown : true);
  if (input.style !== 'rotate') return can(input.style) ? input.style : 'doors';
  if (input.overBudget && input.minutesKnown) return 'sand';
  const turns = TURNS.filter(can);
  const i = ((Math.trunc(input.turn) % turns.length) + turns.length) % turns.length;
  return turns[i]!;
}

/** The name of a style in Settings → Pause style. */
export function pauseStyleName(style: PauseStyle): string {
  switch (style) {
    case 'doors':
      return tr('The shield closes');
    case 'aurora':
      return tr('Northern lights');
    case 'water':
      return tr('Dark water');
    case 'sand':
      return tr('Falling sand');
    default:
      return tr('Taking turns');
  }
}
