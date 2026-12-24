/**
 * What goes into the native apps, where that is not simply "every package".
 *
 * iPhone: there is no "Continue with Google" there (src/config/googleSignIn.ios.ts), so
 * Google's sign-in kit and everything it brings along stay out too. Its other half is
 * left out in package.json ("expo.autolinking.ios"). Android keeps it.
 */
module.exports = {
  dependencies: {
    '@react-native-google-signin/google-signin': { platforms: { ios: null } },
  },
};
