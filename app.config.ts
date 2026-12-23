import type { ExpoConfig } from 'expo/config';

/**
 * ScreenLimit — Expo config.
 * The Android manifest entries the native module needs (accessibility service,
 * foreground service, overlay permission, <queries>) are added by the config
 * plugin in modules/pauseloop-native/plugin.
 */
const android: ExpoConfig = {
  name: 'ScreenLimit',
  // The slug ties this app to its EAS project; it is never shown to anyone.
  slug: 'pauseloop8',
  scheme: 'screenlimit',
  version: '1.0.0',
  orientation: 'portrait',
  platforms: ['android'],
  // The app is dark (Aurora) everywhere, so the system UI matches it.
  userInterfaceStyle: 'dark',
  backgroundColor: '#070A12',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#070A12',
  },
  android: {
    // Permanent once published on Google Play: it can never change afterwards.
    package: 'com.getscreenlimit.app',
    // Usage data never leaves the phone (CLAUDE.md rule 1), so Android's
    // automatic backup to Google Drive is off too.
    allowBackup: false,
    // EAS keeps the real versionCode (eas.json: appVersionSource "remote") and
    // raises it on every production build; this is only the starting value.
    versionCode: 1,
    // Android 16 (targetSdk 36) always draws edge-to-edge; opting out is no
    // longer possible, so we declare it rather than be surprised by it.
    edgeToEdgeEnabled: true,
    // compileSdk 36 / targetSdk 36 / minSdk 28 are set by the config plugin,
    // which is where Expo expects gradle-level values to come from.
    // The shield with a pause (assets/brand). Android 13+ themed icons use the
    // monochrome layer.
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundImage: './assets/adaptive-background.png',
      monochromeImage: './assets/monochrome-icon.png',
      backgroundColor: '#1A1648',
    },
    // No QUERY_ALL_PACKAGES, no Device Admin, no battery-optimisation request.
    permissions: [
      'android.permission.PACKAGE_USAGE_STATS',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.VIBRATE',
    ],
    // expo-file-system asks for storage. We only write to our own cache (export,
    // shared week image), which needs no permission, so Play never lists "Storage".
    blockedPermissions: [
      'android.permission.QUERY_ALL_PACKAGES',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },
  plugins: [
    'expo-router',
    './modules/pauseloop-native/plugin/withPauseLoopNative',
    // The Focus widget on the home screen (src/widgets, Geoff 2026-12-13: W5).
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'Focus',
            label: '@string/screenlimit_widget_focus',
            // A reference, so Android shows it in the phone's language (res/values*/strings.xml).
            description: '@string/screenlimit_widget_focus_desc',
            minWidth: '250dp',
            minHeight: '110dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            previewImage: './assets/widget-focus-preview.png',
            updatePeriodMillis: 1800000,
          },
          {
            name: 'ScreenTime',
            label: '@string/screenlimit_widget_screentime',
            description: '@string/screenlimit_widget_screentime_desc',
            minWidth: '110dp',
            minHeight: '110dp',
            targetCellWidth: 2,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            previewImage: './assets/widget-screentime-preview.png',
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#8B6CFF',
        defaultChannel: 'pauseloop8-nudges',
      },
    ],
  ],
  experiments: { typedRoutes: true },
  // EAS cannot write into a dynamic (.ts) config, so the ids it hands out on
  // `eas init` are filled in here by hand. Neither is a secret: both appear in
  // the public expo.dev project URL.
  owner: 'brokkaar91',
  extra: {
    eas: { projectId: 'fa377303-4521-4cfb-b312-c796a2a3480f' },
  },
};

/**
 * The iPhone version (branch `iphone`, docs/IPHONE.md): the same app, plus
 * Apple's side. The Screen Time part (permission, shields, extensions) is in
 * modules/screentime-native and targets/.
 */
const IOS_BUNDLE_ID = 'com.getscreenlimit.app';
/** Shared by the app and its extensions; they run as separate programs and leave each other notes here. */
const APP_GROUP = `group.${IOS_BUNDLE_ID}`;
/**
 * Lets the user share their minutes and the names of their apps with us, which
 * Apple only allows in the EU. It stands apart from Screen Time itself: should
 * Apple hold it back, set this to false. Everything but the numbers still works.
 */
const MINUTES_FROM_APPLE = true;

const withIphone: ExpoConfig = {
  ...android,
  platforms: ['android', 'ios'],
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    // iPhone only; on an iPad it runs in the iPhone window.
    supportsTablet: false,
    // Only the encryption that is part of iOS itself (https), so no export form.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'en',
      CFBundleLocalizations: ['en', 'nl', 'de', 'fr'],
      CFBundleAllowMixedLocalizations: true,
    },
    entitlements: {
      'com.apple.developer.family-controls': true,
      ...(MINUTES_FROM_APPLE ? { 'com.apple.developer.family-controls.app-and-website-usage': true } : {}),
      'com.apple.security.application-groups': [APP_GROUP],
    },
  },
  // First in the list on purpose: Expo runs the last one first, and this one
  // takes away what expo-notifications adds (see withoutPush).
  plugins: ['./modules/screentime-native/plugin/withScreenTimeNative', ...(android.plugins ?? [])],
};

// An Android build on EAS gets exactly the config it had before the iPhone
// version existed, down to the last line (docs/IPHONE.md, limit 2).
export default process.env.EAS_BUILD_PLATFORM === 'android' ? android : withIphone;
