import { APP_NAME } from '@/config/trial';
import { tr } from '@/i18n';

/** What someone taps on Android's own pages to switch the Accessibility Service on, in order, for the example. */
export type TapStep = { type: 'row' | 'app' | 'switch' | 'button'; text: string };

const isXiaomi = (m: string) => ['xiaomi', 'redmi', 'poco'].includes(m);

export function switchSteps(manufacturer: string): TapStep[] {
  const m = manufacturer.toLowerCase();
  const app: TapStep = { type: 'app', text: APP_NAME };
  // Samsung and Xiaomi keep installed apps one page deeper; elsewhere the list is on the first page.
  const page = m === 'samsung' ? tr('Installed apps') : isXiaomi(m) ? tr('Downloaded apps') : null;
  return [...(page ? [{ type: 'row' as const, text: page }] : []), app, { type: 'switch', text: tr('Off') }, { type: 'button', text: tr('Allow') }];
}
