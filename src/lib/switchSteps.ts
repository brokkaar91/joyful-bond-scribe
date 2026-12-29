import { LISTED_NAME } from '@/config/trial';
import { tr } from '@/i18n';

/** What someone taps on Android's own pages, in order, for the picture next to the question. */
export type SwitchKind = 'usage' | 'accessibility' | 'overlay';
export type TapStep = { type: 'row' | 'app' | 'switch' | 'button'; text: string };

export function switchSteps(kind: SwitchKind, manufacturer: string): TapStep[] {
  const app: TapStep = { type: 'app', text: LISTED_NAME };
  if (kind === 'usage') return [app, { type: 'switch', text: tr('Allow usage access') }];
  if (kind === 'overlay') return [app, { type: 'switch', text: tr('Show on top of other apps') }];
  const m = manufacturer.toLowerCase();
  // Samsung and Xiaomi keep installed apps one page deeper; elsewhere the list is on the first page.
  const page = m === 'samsung' ? tr('Installed apps') : ['xiaomi', 'redmi', 'poco'].includes(m) ? tr('Downloaded apps') : null;
  return [
    ...(page ? [{ type: 'row' as const, text: page }] : []),
    app,
    { type: 'switch', text: tr('Switch on') },
    { type: 'button', text: tr('Allow') },
  ];
}
