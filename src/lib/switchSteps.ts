import { APP_NAME } from '@/config/trial';
import { tr } from '@/i18n';

/** What someone taps on Android's own pages, in order, for the example next to the question. */
export type SwitchKind = 'usage' | 'accessibility' | 'overlay';
export type TapStep = { type: 'row' | 'app' | 'switch' | 'button'; text: string };

const isXiaomi = (m: string) => ['xiaomi', 'redmi', 'poco'].includes(m);

export function switchSteps(kind: SwitchKind, manufacturer: string): TapStep[] {
  const m = manufacturer.toLowerCase();
  const app: TapStep = { type: 'app', text: APP_NAME };
  // Android opens ScreenLimit's own page here, so there is nothing to look up.
  if (kind === 'usage') return [{ type: 'switch', text: tr('Permit usage access') }];
  if (kind === 'overlay') {
    const on: TapStep = { type: 'switch', text: tr('Allow display over other apps') };
    // Samsung has the switches in the list itself.
    return m === 'samsung' ? [on] : [app, on];
  }
  // Samsung and Xiaomi keep installed apps one page deeper; elsewhere the list is on the first page.
  const page = m === 'samsung' ? tr('Installed apps') : isXiaomi(m) ? tr('Downloaded apps') : null;
  return [...(page ? [{ type: 'row' as const, text: page }] : []), app, { type: 'switch', text: tr('Off') }, { type: 'button', text: tr('Allow') }];
}
