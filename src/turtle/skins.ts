/** The shells he can wear. Each rank brings one (src/game/ranks.ts). Drawn over the same turtle, so he is always himself. */
export type Skin = { shell: string; light: string; bars: string; rim: string };

export const SKINS = {
  classic: { shell: '#107E77', light: '#1B9A8C', bars: '#B2F21E', rim: '#F9EBC8' },
  sand: { shell: '#C98A4B', light: '#DDA266', bars: '#FFF3D6', rim: '#FFF7E6' },
  coral: { shell: '#D9534A', light: '#F2736A', bars: '#FFE9C9', rim: '#FFF1E8' },
  ocean: { shell: '#1F62C4', light: '#3C86EE', bars: '#BFF3FF', rim: '#EAF6FF' },
  berry: { shell: '#6A3FC8', light: '#8A5FE8', bars: '#FFD75E', rim: '#F4ECFF' },
  sunset: { shell: '#E0662B', light: '#F78C45', bars: '#FFF0A8', rim: '#FFE9D6' },
  forest: { shell: '#2F7D32', light: '#4CA64F', bars: '#FFE9A8', rim: '#F2F7DF' },
  night: { shell: '#1D2B57', light: '#2F4384', bars: '#9CE8FF', rim: '#DCE6FF' },
  rose: { shell: '#C23C82', light: '#E25BA2', bars: '#FFF2B8', rim: '#FFEAF4' },
  gold: { shell: '#D39512', light: '#F4BE37', bars: '#FFFFFF', rim: '#FFF6D8' },
} as const satisfies Record<string, Skin>;
export type SkinId = keyof typeof SKINS;

/** Every other color of the drawings, by the name it has in them (tools/turtle). */
export const PAINT: Record<string, string> = {
  ink: '#10243E', skin: '#48E3C2', skinShade: '#30BEA4', belly: '#F9EBC8', bellyShade: '#EDCD94', blush: '#F99A84', gold: '#F8CB3A', goldShade: '#E9A72B',
  white: '#FFFFFF', mouth: '#8E2F45', tongue: '#F2707A', sky: '#7FD6FF', bar: '#30BEA4', cap: '#4F8FD9', capLight: '#9CC9F5', fur: '#F6B765', furShade: '#E0954A',
  flame: '#FF7A3D', stone: '#A9B8BF', stoneLight: '#C6D2D6', silver: '#DCE6EA', wood: '#C98A4B', woodDark: '#A66B33', grape: '#A47BEF', grapeShade: '#8A5CDB',
};

export function paint(name: string, skin: Skin): string {
  if (name === 'shell' || name === 'front') return skin.shell;
  if (name === 'shellLight' || name === 'frontLight') return skin.light;
  if (name === 'lime') return skin.bars;
  return PAINT[name] ?? 'none';
}
