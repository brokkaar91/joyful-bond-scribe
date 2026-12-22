/**
 * The colors of Android's own settings, so the example looks like the page that
 * opens next. Not ScreenLimit's colors, on purpose (Geoff, 2026-12-22).
 */
export type Skin = Record<
  'page' | 'group' | 'text' | 'soft' | 'line' | 'blank' | 'pressed' | 'accent' | 'trackOn' | 'trackOff' | 'knobOn' | 'knobOff' | 'mainOn' | 'mainOff' | 'dialog' | 'edge',
  string
> & { radius: number };

const SAMSUNG_DARK: Skin = {
  page: '#010101', group: '#171719', text: '#FAFAFA', soft: '#8F8F94', line: '#303033', blank: '#2E2E32', pressed: '#2C2C30',
  accent: '#5C9DFF', trackOn: '#3E82F7', trackOff: '#4A4A4F', knobOn: '#FFFFFF', knobOff: '#E4E4E8', mainOn: '#1B2B49', mainOff: '#2A2A2E',
  dialog: '#252528', edge: '#55575E', radius: 22,
};
const SAMSUNG_LIGHT: Skin = {
  page: '#F2F2F5', group: '#FCFCFE', text: '#0B0B0D', soft: '#76767C', line: '#E3E3E8', blank: '#DDDDE3', pressed: '#E6E6EC',
  accent: '#0B6BF2', trackOn: '#387AFF', trackOff: '#A5A5AC', knobOn: '#FFFFFF', knobOff: '#FFFFFF', mainOn: '#D5E3FF', mainOff: '#E2E2E8',
  dialog: '#FCFCFE', edge: '#55575E', radius: 22,
};
const ANDROID_DARK: Skin = {
  page: '#121316', group: '#121316', text: '#E3E2E6', soft: '#C4C6D0', line: 'transparent', blank: '#33353A', pressed: '#2A2C31',
  accent: '#A8C7FA', trackOn: '#A8C7FA', trackOff: '#45474D', knobOn: '#062E6F', knobOff: '#8E9099', mainOn: '#2B4678', mainOff: '#2F3136',
  dialog: '#2A2C31', edge: '#55575E', radius: 0,
};
const ANDROID_LIGHT: Skin = {
  page: '#FAF9FD', group: '#FAF9FD', text: '#1A1B1F', soft: '#44474E', line: 'transparent', blank: '#DFE0E6', pressed: '#E8E8EE',
  accent: '#0B57D0', trackOn: '#0B57D0', trackOff: '#E1E2E9', knobOn: '#FFFFFF', knobOff: '#74777F', mainOn: '#D3E3FD', mainOff: '#E4E5EB',
  dialog: '#ECEDF3', edge: '#55575E', radius: 0,
};

export function skinFor(manufacturer: string, dark: boolean): Skin {
  if (manufacturer.toLowerCase() === 'samsung') return dark ? SAMSUNG_DARK : SAMSUNG_LIGHT;
  return dark ? ANDROID_DARK : ANDROID_LIGHT;
}
