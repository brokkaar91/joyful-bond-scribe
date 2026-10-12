/**
 * The optional account against a fake Supabase: what is sent, what is kept,
 * and that nothing happens without the keys.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  deleteAccount,
  resetAccountClient,
  saveMarketingChoice,
  sendEmailCode,
  signInWithGoogle,
  verifyEmailCode,
} from '../../services/account';

let mockConfigured = true;
jest.mock('@/config/accounts', () => ({
  accountsAvailable: () => mockConfigured,
  googleAvailable: () => mockConfigured,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon',
  GOOGLE_WEB_CLIENT_ID: 'web-client',
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));

const mockSignIn = jest.fn();
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(async () => true), signIn: () => mockSignIn(), signOut: jest.fn() },
  isSuccessResponse: (r: { type: string }) => r.type === 'success',
}));

const user = { id: 'u1', email: 'geoff@example.com' };

function fakeClient() {
  const upsert = jest.fn(async () => ({ error: null }));
  const auth = {
    signInWithOtp: jest.fn(async () => ({ error: null })),
    verifyOtp: jest.fn(async () => ({ data: { user }, error: null })),
    signInWithIdToken: jest.fn(async () => ({ data: { user }, error: null })),
    getSession: jest.fn(async () => ({ data: { session: { user } } })),
    signOut: jest.fn(async () => ({ error: null })),
  };
  const rpc = jest.fn(async () => ({ error: null }));
  const from = jest.fn(() => ({ upsert }));
  return { client: { auth, rpc, from } as unknown as SupabaseClient, auth, rpc, from, upsert };
}

describe('the optional account', () => {
  beforeEach(() => {
    mockConfigured = true;
    mockSignIn.mockReset();
  });

  it('does nothing without Supabase keys', async () => {
    mockConfigured = false;
    resetAccountClient(null);
    expect(await sendEmailCode('geoff@example.com')).toEqual({ ok: false, error: 'unavailable' });
    expect(await signInWithGoogle()).toEqual({ ok: false, error: 'unavailable' });
  });

  it('sends the code to the cleaned-up address, and refuses a bad one without asking', async () => {
    const f = fakeClient();
    resetAccountClient(f.client);
    expect(await sendEmailCode('nope')).toEqual({ ok: false, error: 'invalid-email' });
    expect(f.auth.signInWithOtp).not.toHaveBeenCalled();
    expect(await sendEmailCode(' Geoff@Example.com ')).toEqual({ ok: true, value: undefined });
    expect(f.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'geoff@example.com', options: { shouldCreateUser: true } });
  });

  it('signs in with the code from the e-mail', async () => {
    const f = fakeClient();
    resetAccountClient(f.client);
    expect(await verifyEmailCode('geoff@example.com', '12')).toEqual({ ok: false, error: 'invalid-code' });
    expect(await verifyEmailCode('geoff@example.com', '123456')).toEqual({ ok: true, value: user });
    expect(f.auth.verifyOtp).toHaveBeenCalledWith({ email: 'geoff@example.com', token: '123456', type: 'email' });
  });

  it('treats closing Google’s picker as no error', async () => {
    const f = fakeClient();
    resetAccountClient(f.client);
    mockSignIn.mockResolvedValue({ type: 'cancelled', data: null });
    expect(await signInWithGoogle()).toEqual({ ok: false, error: 'cancelled' });
    mockSignIn.mockResolvedValue({ type: 'success', data: { idToken: 'tok' } });
    expect(await signInWithGoogle()).toEqual({ ok: true, value: user });
    expect(f.auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'tok' });
  });

  it('stores only the marketing choice with the account, unticked unless chosen', async () => {
    const f = fakeClient();
    resetAccountClient(f.client);
    const now = new Date('2026-10-12T18:00:00Z');
    await saveMarketingChoice(false, now);
    expect(f.from).toHaveBeenCalledWith('profiles');
    expect(f.upsert).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'u1', marketing_opt_in: false, marketing_opt_in_at: null }));
    await saveMarketingChoice(true, now);
    expect(f.upsert).toHaveBeenLastCalledWith(expect.objectContaining({ marketing_opt_in: true, marketing_opt_in_at: '2026-10-12T18:00:00.000Z' }));
  });

  it('deletes the account on the server, then signs out', async () => {
    const f = fakeClient();
    resetAccountClient(f.client);
    expect(await deleteAccount()).toEqual({ ok: true, value: undefined });
    expect(f.rpc).toHaveBeenCalledWith('delete_my_account');
    expect(f.auth.signOut).toHaveBeenCalled();
  });
});
