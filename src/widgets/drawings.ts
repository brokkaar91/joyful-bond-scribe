import { BRAND_ICONS } from '@/data/brandIcons';
import type { Tone } from '@/lib/timeLeft';

/** The pictures on our widgets, as SVG text (the only drawing a widget can do). */

export const TONES: Record<Tone, `#${string}`> = { turns: '#C4B5FD', runs: '#6EE7B7', closed: '#7DD3FC', out: '#8E97AE' };

const SHIELD = 'M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z';
const TOP = 20;
const BOTTOM = 306;

/**
 * The ScreenLimit shield. With a level it is filled that far with its color,
 * like a glass that empties during the day.
 */
export function shieldSvg(level?: { share: number; tone: Tone }): string {
  // A gradient with a hard edge at the level: no clipping needed.
  const edge = level ? 1 - Math.min(1, Math.max(0, level.share)) : 1;
  const color = level ? TONES[level.tone] : '#7C6CFF';
  const fill = level
    ? `<linearGradient id="l" x1="0" y1="${TOP}" x2="0" y2="${BOTTOM}" gradientUnits="userSpaceOnUse"><stop offset="${edge.toFixed(3)}" stop-color="${color}" stop-opacity="0.08"/><stop offset="${edge.toFixed(3)}" stop-color="${color}" stop-opacity="0.85"/></linearGradient>`
    : '';
  // A plain color, not a see-through one: Android's drawing library (AndroidSVG 1.4) gives an outline with a
  // gradient the opacity of the inside, so the logo lost its violet edge on a real phone.
  const inside = level ? 'fill="url(#l)"' : 'fill="#191A37"';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 272 326"><defs><linearGradient id="g" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6F6BFF"/><stop offset="1" stop-color="#C77DFF"/></linearGradient>${fill}</defs>` +
    `<path d="${SHIELD}" ${inside} stroke="url(#g)" stroke-width="${level ? 24 : 30}" stroke-linejoin="round"/>` +
    '<rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/><rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/></svg>'
  );
}

export const SHIELD_SVG = shieldSvg();

/** The built-in icon of a well-known app, for when the phone gives none (as src/components/AppIcon.tsx does). */
export function brandSvg(pkg: string): string | null {
  const b = BRAND_ICONS[pkg];
  if (!b) return null;
  const instagram = b.bg === 'instagram';
  const colors = [['0', '#FEDA75'], ['0.25', '#FA7E1E'], ['0.5', '#D62976'], ['0.75', '#962FBF'], ['1', '#4F5BD5']];
  const defs = instagram
    ? `<defs><linearGradient id="i" x1="0" y1="40" x2="40" y2="0" gradientUnits="userSpaceOnUse">${colors.map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${defs}<rect width="40" height="40" rx="10.5" fill="${instagram ? 'url(#i)' : b.bg}"/>` +
    `<path transform="translate(8.4 8.4) scale(0.967)" d="${b.d}" fill="${b.fg}" fill-rule="${b.evenOdd ? 'evenodd' : 'nonzero'}"/></svg>`
  );
}

/** On the button that closes everything for a while: the shield, going up. */
export const SHIELD_UP_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 272 326"><path d="${SHIELD}" fill="#17405C" stroke="${TONES.closed}" stroke-width="24" stroke-linejoin="round"/>` +
  '<path d="M136 224 L136 112 M88 158 L136 110 L184 158" fill="none" stroke="#F1EDFF" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/></svg>';
