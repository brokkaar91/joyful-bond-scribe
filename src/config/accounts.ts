import { GOOGLE_SIGN_IN } from './googleSignIn';

/**
 * Optional accounts (Geoff, 2026-10-12): Google or an e-mail code, offered
 * before the paywall and skippable, for marketing e-mail (only with a separate
 * opt-in) and for group leaderboards later. Stored by Supabase in the EU
 * (Frankfurt). Screen time and apps never go to the account.
 *
 * The keys come from the build environment (EAS), never from the repository:
 * the URL and anon key are public by design (row-level security protects the
 * data), the Google web client id is public too. Without them the account step
 * and the Settings row simply do not appear.
 */
export const ACCOUNTS_ENABLED = true;

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
/** The OAuth "Web application" client id; Google signs the ID token for it. */
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';

/** Accounts can be used in this build: the flag is on and Supabase is configured. */
export const accountsAvailable = (): boolean => ACCOUNTS_ENABLED && SUPABASE_URL !== '' && SUPABASE_ANON_KEY !== '';

/** "Continue with Google" can be offered as well. */
export const googleAvailable = (): boolean => GOOGLE_SIGN_IN && accountsAvailable() && GOOGLE_WEB_CLIENT_ID !== '';
