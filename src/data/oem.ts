/**
 * OEM guidance (SPEC.md "Native layer").
 *
 * Several Android skins kill background services aggressively, which silently
 * stops the pause from appearing. We cannot fix that from inside the app, and we
 * will NOT ask for a battery-optimisation exemption (CLAUDE.md rule 4), so we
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
    steps: [
      'Settings → Battery → Background usage limits',
      'Make sure Screenlimit is NOT in "Sleeping apps" or "Deep sleeping apps"',
      'Settings → Apps → Screenlimit → Battery → Unrestricted',
    ],
  },
  {
    match: ['xiaomi', 'redmi', 'poco'],
    name: 'Xiaomi / Redmi / POCO',
    steps: [
      'Settings → Apps → Manage apps → Screenlimit → Autostart: on',
      'Same screen → Battery saver → No restrictions',
      'Recent apps → hold Screenlimit → the padlock, so it is not swiped away',
    ],
  },
  {
    match: ['oppo', 'oneplus', 'realme'],
    name: 'OPPO / OnePlus / realme',
    steps: [
      'Settings → Battery → Battery optimisation → Screenlimit → Don’t optimise',
      'Settings → Apps → Screenlimit → Allow auto-launch',
      'Settings → Battery → More → Sleep standby optimisation: off',
    ],
  },
  {
    match: ['huawei', 'honor'],
    name: 'Huawei / HONOR',
    steps: [
      'Settings → Battery → App launch → Screenlimit → Manage manually',
      'Switch on Auto-launch, Secondary launch and Run in background',
    ],
  },
];

export function guideFor(manufacturer: string): OemGuide | null {
  const m = manufacturer.toLowerCase();
  return OEM_GUIDES.find((g) => g.match.some((x) => m.includes(x))) ?? null;
}
