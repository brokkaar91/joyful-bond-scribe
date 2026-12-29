import { poseOf, svgOf, thingOf, type Pose, type ThingName } from '@/turtle/art';
import type { SkinId } from '@/turtle/skins';

/** The pictures on our widgets, as SVG text (the only drawing a widget can do), and the colors around them. */

export const LOOK = {
  ink: '#10243E',
  soft: '#46586E',
  link: '#0B7A6E',
  lime: '#B2F21E',
  bar: '#8FDB12',
  track: '#CDEFE8',
  gold: '#F2B21D',
  goldText: '#805300',
  sky: '#59BDF2',
  skyTrack: '#CFEBFB',
  skyText: '#155E95',
  /** From the clouds at the top to the sand at the bottom. */
  from: '#DDF7F1',
  to: '#FFF9EF',
  nightFrom: '#D9EDFB',
  line: '#A9DED3',
} as const;

/** The turtle, `high` dp high. `drain`: how full the shield in front of him is. */
export function turtle(pose: Pose, high: number, { skin = 'classic', drain }: { skin?: SkinId; drain?: number } = {}): { svg: string; style: { width: number; height: number } } {
  const d = poseOf(pose);
  return { svg: svgOf(d, { skin, pad: 8, ...(drain === undefined ? {} : { drain }) }), style: { width: Math.round((high * (d.w + 16)) / (d.h + 16)), height: Math.round(high) } };
}

export const thing = (name: ThingName): string => svgOf(thingOf(name));
