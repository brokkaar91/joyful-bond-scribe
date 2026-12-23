import type { PhoneManual } from './manual';

/** What this phone's manual says differently. Android: nothing, manual.json is written for it. iPhone: manualPhone.ios.ts. */
export const PHONE_MANUAL: PhoneManual = { hide: [], texts: {} };
