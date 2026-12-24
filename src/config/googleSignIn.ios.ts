/**
 * Not on an iPhone: next to "Continue with Google" Apple wants a button of its
 * own, so there it is the e-mail code for now (docs/IPHONE.md). Google's kit is
 * not in that app at all (react-native.config.js), and asking for it anyway,
 * even while signing out, would close the app.
 */
export const GOOGLE_SIGN_IN = false;
