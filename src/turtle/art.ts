import POSES from './poses.json';
import THINGS from './things.json';
import { PAINT, SKINS, paint, type SkinId } from './skins';

/**
 * The drawings (tools/turtle makes them). A shape is a color name, a path, and
 * sometimes the width of the ink around it; with 'line' it is only a line.
 */
export type Shape = [color: string, path: string, ink?: number, line?: string];
export type Drawing = { w: number; h: number; p: Shape[]; /** From where to where the shield in front of him is full. */ drain?: [number, number] };

export type Pose = keyof typeof POSES;
export type ThingName = keyof typeof THINGS;
export const poseOf = (pose: Pose): Drawing => POSES[pose] as unknown as Drawing;
export const thingOf = (name: ThingName): Drawing => ({ w: 240, h: 240, p: THINGS[name] as unknown as Shape[] });

/** One of them as SVG text, for where there are no components: the widgets and the pictures. */
export function svgOf(d: Drawing, { skin = 'classic', drain, drained = '#DDF3EE', pad = 0 }: { skin?: SkinId; drain?: number; drained?: string; pad?: number } = {}): string {
  const look = SKINS[skin];
  const shape = ([color, path, ink, line]: Shape): string => {
    const fill = paint(color, look);
    if (line || (color === 'none' && ink)) return `<path d="${path}" fill="none" stroke="${color === 'none' ? PAINT.ink : fill}" stroke-width="${ink}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<path d="${path}" fill="${fill}"${ink ? ` stroke="${PAINT.ink}" stroke-width="${ink}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`;
  };
  const cut = drain !== undefined && d.drain ? d.drain[0] + (d.drain[1] - d.drain[0]) * (1 - Math.min(1, Math.max(0, drain))) : null;
  let n = 0;
  const body = d.p.map((s) => {
    if (cut === null || (s[0] !== 'front' && s[0] !== 'frontLight')) return shape(s);
    const id = `c${n++}`;
    const empty = s[0] === 'front' ? `<path d="${s[1]}" fill="${drained}"/>` : '';
    return `<defs><clipPath id="${id}"><path d="${s[1]}"/></clipPath></defs>${empty}<rect x="0" y="${cut}" width="${d.w}" height="${d.h}" fill="${paint(s[0], look)}" clip-path="url(#${id})"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${d.w + 2 * pad} ${d.h + 2 * pad}">${body.join('')}</svg>`;
}
