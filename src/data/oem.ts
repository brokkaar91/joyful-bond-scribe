import { tr } from '@/i18n';

/**
 * OEM guidance (SPEC.md "Native layer").
 *
 * Several Android skins kill background services aggressively, which silently
 * stops the pause from appearing. We cannot fix that from inside the app, and we
 * will NOT ask for a battery-optimization exemption (CLAUDE.md rule 4), so we
 * explain the steps instead and deep-link where the manufacturer allows it.
 */
export type OemGuide = {
  /** Matched against Build.MANUFACTURER, lowercased. */
  match: string[];
  name: string;
  steps: string[];
};

export const OEM_GUIDES: OemGuide[] = [
  {
    match: ['samsung'],
    name: 'Samsung',
    get steps() {
      return [
        tr('Settings → Battery → Background usage limits'),
        tr('Make sure ScreenLimit is NOT in "Sleeping apps" or "Deep sleeping apps"'),
        tr('Settings → Apps → ScreenLimit → Battery → Unrestricted'),
      ];
    },
  },
  {
    match: ['xiaomi', 'redmi', 'poco'],
    name: 'Xiaomi / Redmi / POCO',
    get steps() {
      return [
        tr('Settings → Apps → Manage apps → ScreenLimit → Autostart: on'),
        tr('Same screen → Battery saver → No restrictions'),
        tr('Recent apps → hold ScreenLimit → the padlock, so it is not swiped away'),
      ];
    },
  },
  {
    match: ['oppo', 'oneplus', 'realme'],
    name: 'OPPO / OnePlus / realme',
    get steps() {
      return [
        tr('Settings → Battery → Battery optimization → ScreenLimit → Don’t optimize'),
        tr('Settings → Apps → ScreenLimit → Allow auto-launch'),
        tr('Settings → Battery → More → Sleep standby optimization: off'),
      ];
    },
  },
  {
    match: ['huawei', 'honor'],
    name: 'Huawei / HONOR',
    get steps() {
      return [
        tr('Settings → Battery → App launch → ScreenLimit → Manage manually'),
        tr('Switch on Auto-launch, Secondary launch and Run in background'),
      ];
    },
  },
];

export function guideFor(manufacturer: string): OemGuide | null {
  const m = manufacturer.toLowerCase();
  return OEM_GUIDES.find((g) => g.match.some((x) => m.includes(x))) ?? null;
}
