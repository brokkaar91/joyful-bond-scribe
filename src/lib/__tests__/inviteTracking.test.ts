const store: Record<string, unknown> = {};

jest.mock('@/config/billing', () => ({ INVITES_ENABLED: true }));
jest.mock('@/config/contact', () => ({ WEBSITE: 'https://getscreenlimit.com' }));
jest.mock('@/services/billing', () => ({ billingAvailable: () => true }));
jest.mock('react-native-purchases', () => ({ getAppUserID: async () => `$RCAnonymousID:${'a'.repeat(32)}` }));
jest.mock('expo-application', () => ({ getInstallReferrerAsync: async () => '' }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('@/store/settings', () => ({ useSettings: { getState: () => ({ onboardingDone: true }) } }));
jest.mock('@/db/repositories', () => ({
  getSetting: async (key: string, fallback: unknown) => (key in store ? store[key] : fallback),
  setSetting: async (key: string, value: unknown) => {
    store[key] = value;
  },
}));

// eslint-disable-next-line import/first
import { dayKey } from '@/lib/day';
// eslint-disable-next-line import/first
import { trackInvite } from '@/services/invites';

function reset() {
  for (const k of Object.keys(store)) delete store[k];
  store.invitedBy = 'CODE';
  // Three earlier days of use, so today makes it ready to count.
  store.inviteActiveDays = ['2026-09-28', '2026-09-29', '2026-09-30'];
}

function server(answer: object) {
  const calls: string[] = [];
  const send = (async (url: string) => {
    calls.push(String(url));
    return { json: async () => answer } as Response;
  }) as unknown as typeof fetch;
  return { send, calls };
}

describe('counting an invited friend', () => {
  beforeEach(reset);

  it('counts once the server says yes, and never asks again', async () => {
    const { send, calls } = server({ ok: true });
    await trackInvite(send);
    expect(calls).toEqual(['https://getscreenlimit.com/api/invite/join']);
    expect(store.inviteCounted).toBe(true);
    store.inviteTriedOn = null;
    await trackInvite(send);
    expect(calls).toHaveLength(1);
  });

  it('asks at most once a day while the server says "too new"', async () => {
    const { send, calls } = server({ ok: false, error: 'too-new' });
    await trackInvite(send);
    await trackInvite(send);
    await trackInvite(send);
    expect(calls).toHaveLength(1);
    expect(store.inviteCounted).toBeUndefined();
    expect(store.inviteTriedOn).toBe(dayKey(new Date()));
  });

  it('stops for good on a code that can never count', async () => {
    const { send, calls } = server({ ok: false, error: 'invalid' });
    await trackInvite(send);
    store.inviteTriedOn = null;
    await trackInvite(send);
    expect(calls).toHaveLength(1);
    expect(store.inviteCounted).toBe(true);
  });

  it('tries again another day when the server cannot be reached', async () => {
    const calls: string[] = [];
    const send = (async (url: string) => {
      calls.push(String(url));
      throw new Error('offline');
    }) as unknown as typeof fetch;
    await trackInvite(send);
    expect(store.inviteCounted).toBeUndefined();
    store.inviteTriedOn = '2026-01-01';
    await trackInvite(send);
    expect(calls).toHaveLength(2);
  });
});
