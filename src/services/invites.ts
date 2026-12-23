import { Platform } from 'react-native';
import * as Application from 'expo-application';
import Purchases from 'react-native-purchases';

import { INVITES_ENABLED } from '@/config/billing';
import { WEBSITE } from '@/config/contact';
import { IPHONE } from '@/config/phone';
import { getSetting, setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { codeFromReferrer, isAnonymousAppUser, readyToCount, withActiveDay } from '@/lib/invites';
import { billingAvailable } from '@/services/billing';
import { useSettings } from '@/store/settings';

/**
 * Invites (docs/DECISIONS.md, 2026-10-03). The second exception to "nothing
 * leaves the phone", after the newsletter: the app sends its anonymous
 * RevenueCat id to getscreenlimit.com — to get its invite link and count, or,
 * for an invited friend, once, to count for the person who invited them.
 * Never a name, never screen time or apps. The 3 days of use are counted here.
 */

export type InviteStatus = { code: string; link: string; count: number; checkedAt: number };

const STATUS = 'inviteStatus';
const INVITED_BY = 'invitedBy';
const REFERRER_READ = 'inviteReferrerRead';
const ACTIVE_DAYS = 'inviteActiveDays';
const COUNTED = 'inviteCounted';
const TRIED_ON = 'inviteTriedOn';

async function appUser(): Promise<string | null> {
  if (!INVITES_ENABLED || IPHONE || !billingAvailable()) return null;
  try {
    const id = await Purchases.getAppUserID();
    return isAnonymousAppUser(id) ? id : null;
  } catch {
    return null;
  }
}

async function post<T>(path: string, body: object, send: typeof fetch): Promise<T | null> {
  try {
    const response = await send(`${WEBSITE}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
    });
    return (await response.json().catch(() => null)) as T | null;
  } catch {
    return null;
  }
}

/** The last status seen, for Today when offline. */
export function cachedInviteStatus(): Promise<InviteStatus | null> {
  return getSetting<InviteStatus | null>(STATUS, null);
}

/** Your invite link and how many friends counted. Null when invites are off or unreachable. */
export async function fetchInviteStatus(send: typeof fetch = fetch): Promise<InviteStatus | null> {
  const user = await appUser();
  if (!user) return null;
  const body = await post<{ ok?: boolean; code?: string; link?: string; count?: number }>('/api/invite/status', { user }, send);
  if (!body?.ok || !body.code || !body.link) return null;
  const status: InviteStatus = { code: body.code, link: body.link, count: Math.max(0, Number(body.count) || 0), checkedAt: Date.now() };
  await setSetting(STATUS, status);
  return status;
}

/** Once, on the first start: did this phone install ScreenLimit from someone's link? */
async function readReferrer(): Promise<void> {
  if (Platform.OS !== 'android' || (await getSetting<boolean>(REFERRER_READ, false))) return;
  try {
    const code = codeFromReferrer(await Application.getInstallReferrerAsync());
    if (code) await setSetting(INVITED_BY, code);
    await setSetting(REFERRER_READ, true);
  } catch {
    // Google Play could not be asked now; try again next start.
  }
}

/**
 * At every start and return to the app: note the day, and once an invited
 * friend has set up and used ScreenLimit on 3 days, count them. A server that
 * says "too new" or cannot be reached is asked again another day.
 */
export async function trackInvite(send: typeof fetch = fetch): Promise<void> {
  if (!INVITES_ENABLED) return;
  await readReferrer();
  const invitedBy = await getSetting<string | null>(INVITED_BY, null);
  if (!invitedBy) return;
  const days = withActiveDay(await getSetting<string[]>(ACTIVE_DAYS, []), dayKey(new Date()));
  await setSetting(ACTIVE_DAYS, days);
  const counted = await getSetting<boolean>(COUNTED, false);
  if (!readyToCount({ invitedBy, counted, setUp: useSettings.getState().onboardingDone, activeDays: days })) return;
  // At most one try a day: "too new" or an unreachable server is asked again
  // tomorrow, not at every return to the app.
  const today = dayKey(new Date());
  if ((await getSetting<string | null>(TRIED_ON, null)) === today) return;
  const user = await appUser();
  if (!user) return;
  await setSetting(TRIED_ON, today);
  const body = await post<{ ok?: boolean; error?: string }>('/api/invite/join', { code: invitedBy, user }, send);
  // Counted, or a code that can never count (not ours, or your own): done either way.
  if (body?.ok || body?.error === 'invalid') await setSetting(COUNTED, true);
}
