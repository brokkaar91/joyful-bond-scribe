import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

import { GOOGLE_WEB_CLIENT_ID, SUPABASE_ANON_KEY, SUPABASE_URL, accountsAvailable, googleAvailable } from '@/config/accounts';
import { isCode, isEmail, marketingConsent, normaliseEmail } from '@/lib/account';
import { language } from '@/i18n';

/**
 * The optional account (src/config/accounts.ts): Google or an e-mail code,
 * through Supabase in the EU. What it stores: the e-mail address, and in our
 * own `profiles` table only whether the person ticked "send me tips" and when,
 * plus the app language. Never screen time, apps or anything from the phone.
 */

export type AccountError = 'unavailable' | 'cancelled' | 'invalid-email' | 'invalid-code' | 'too-many' | 'network' | 'error';
export type AccountResult<T = void> = { ok: true; value: T } | { ok: false; error: AccountError };
export type Account = { id: string; email: string | null };

let client: SupabaseClient | null = null;

/** The Supabase client, made on first use so nothing loads without an account. */
async function supabase(): Promise<SupabaseClient | null> {
  if (!accountsAvailable()) return null;
  if (!client) {
    // Supabase needs URL and URLSearchParams as browsers have them.
    const { setupURLPolyfill } = await import('react-native-url-polyfill');
    setupURLPolyfill();
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });
  }
  return client;
}

/** For tests: start over with a fresh client. */
export function resetAccountClient(c: SupabaseClient | null = null): void {
  client = c;
}

function failure(error: unknown): AccountError {
  const e = error as { status?: number; code?: string; message?: string } | null;
  if (e?.status === 429 || e?.code === 'over_email_send_rate_limit') return 'too-many';
  if (e?.code === 'otp_expired' || e?.code === 'invalid_otp' || /token|otp/i.test(e?.message ?? '')) return 'invalid-code';
  if (/network|fetch/i.test(e?.message ?? '')) return 'network';
  return 'error';
}

/** The signed-in account on this phone, if any. */
export async function currentAccount(): Promise<Account | null> {
  const sb = await supabase();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? null } : null;
  } catch {
    return null;
  }
}

/** "Continue with Google": Android's own account picker, then Supabase checks Google's token. */
export async function signInWithGoogle(): Promise<AccountResult<Account>> {
  const sb = await supabase();
  if (!sb || !googleAvailable()) return { ok: false, error: 'unavailable' };
  try {
    const g = await import('@react-native-google-signin/google-signin');
    g.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    await g.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await g.GoogleSignin.signIn();
    if (!g.isSuccessResponse(response)) return { ok: false, error: 'cancelled' };
    const token = response.data.idToken;
    if (!token) return { ok: false, error: 'error' };
    const { data, error } = await sb.auth.signInWithIdToken({ provider: 'google', token });
    if (error || !data.user) return { ok: false, error: failure(error) };
    return { ok: true, value: { id: data.user.id, email: data.user.email ?? null } };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    // Closing the picker, or a sign-in already running, is not an error to show.
    if (code === 'SIGN_IN_CANCELLED' || code === '12501' || code === 'IN_PROGRESS') return { ok: false, error: 'cancelled' };
    return { ok: false, error: failure(error) };
  }
}

/** Step 1 with e-mail: a code is sent to the address (an account is made the first time). */
export async function sendEmailCode(input: string): Promise<AccountResult> {
  const sb = await supabase();
  if (!sb) return { ok: false, error: 'unavailable' };
  if (!isEmail(input)) return { ok: false, error: 'invalid-email' };
  try {
    const { error } = await sb.auth.signInWithOtp({ email: normaliseEmail(input), options: { shouldCreateUser: true } });
    return error ? { ok: false, error: failure(error) } : { ok: true, value: undefined };
  } catch (error) {
    return { ok: false, error: failure(error) };
  }
}

/** Step 2 with e-mail: the code from the e-mail signs in. */
export async function verifyEmailCode(input: string, code: string): Promise<AccountResult<Account>> {
  const sb = await supabase();
  if (!sb) return { ok: false, error: 'unavailable' };
  if (!isEmail(input)) return { ok: false, error: 'invalid-email' };
  if (!isCode(code)) return { ok: false, error: 'invalid-code' };
  try {
    const { data, error } = await sb.auth.verifyOtp({ email: normaliseEmail(input), token: code, type: 'email' });
    if (error || !data.user) return { ok: false, error: error ? failure(error) : 'invalid-code' };
    return { ok: true, value: { id: data.user.id, email: data.user.email ?? null } };
  } catch (error) {
    return { ok: false, error: failure(error) };
  }
}

/** The marketing choice, saved with the account (row-level security: only your own row). */
export async function saveMarketingChoice(optIn: boolean, now = new Date()): Promise<AccountResult> {
  const sb = await supabase();
  if (!sb) return { ok: false, error: 'unavailable' };
  try {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return { ok: false, error: 'error' };
    const { error } = await sb.from('profiles').upsert({ id, ...marketingConsent(optIn, now), language: language() });
    return error ? { ok: false, error: failure(error) } : { ok: true, value: undefined };
  } catch (error) {
    return { ok: false, error: failure(error) };
  }
}

/** Whether "send me tips" is on for this account. */
export async function marketingChoice(): Promise<boolean> {
  const sb = await supabase();
  if (!sb) return false;
  try {
    const { data } = await sb.from('profiles').select('marketing_opt_in').maybeSingle();
    return (data as { marketing_opt_in?: boolean } | null)?.marketing_opt_in === true;
  } catch {
    return false;
  }
}

async function signOutGoogle(): Promise<void> {
  if (!googleAvailable()) return;
  try {
    const g = await import('@react-native-google-signin/google-signin');
    await g.GoogleSignin.signOut();
  } catch {
    // Not signed in with Google on this phone: nothing to do.
  }
}

/** Sign out on this phone. The account stays. */
export async function signOut(): Promise<void> {
  const sb = await supabase();
  if (sb) await sb.auth.signOut().catch(() => undefined);
  await signOutGoogle();
}

/**
 * Delete the account and everything stored with it (Google Play requires this
 * in the app). The database function only ever deletes the caller's own user;
 * the profile row goes with it (on delete cascade).
 */
export async function deleteAccount(): Promise<AccountResult> {
  const sb = await supabase();
  if (!sb) return { ok: false, error: 'unavailable' };
  try {
    const { error } = await sb.rpc('delete_my_account');
    if (error) return { ok: false, error: failure(error) };
    await signOut();
    return { ok: true, value: undefined };
  } catch (error) {
    return { ok: false, error: failure(error) };
  }
}
