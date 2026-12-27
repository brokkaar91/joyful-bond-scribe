const {
  AndroidConfig,
  withAndroidManifest,
  withAndroidStyles,
  withGradleProperties,
  withStringsXml,
} = require('expo/config-plugins');

/**
 * Config plugin for modules/pauseloop-native.
 *
 * Expo regenerates android/ on every prebuild, so everything the native module
 * needs in the app's own manifest has to be added here rather than edited by
 * hand. The module's own manifest (modules/pauseloop-native/android/src/main/
 * AndroidManifest.xml) declares the services and receivers; this plugin adds the
 * app-level entries and the SDK levels.
 *
 * Deliberately NOT added, per CLAUDE.md rule 4: QUERY_ALL_PACKAGES, Device
 * Admin, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS.
 */

/** The apps in the launcher, and which app is the home screen itself. */
const MAIN_QUERIES = ['android.intent.category.LAUNCHER', 'android.intent.category.HOME'];

const mainQuery = (category) => ({
  intent: [
    {
      action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
      category: [{ $: { 'android:name': category } }],
    },
  ],
});

/** targetSdk 36 / minSdk 28, per CLAUDE.md "Tech stack". */
function withSdkVersions(config) {
  return withGradleProperties(config, (cfg) => {
    const set = (key, value) => {
      const existing = cfg.modResults.find((p) => p.type === 'property' && p.key === key);
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    };
    set('android.compileSdkVersion', '36');
    set('android.targetSdkVersion', '36');
    set('android.minSdkVersion', '28');
    return cfg;
  });
}

/**
 * The `<queries>` block. This is how the app lists the user's launcher apps
 * without QUERY_ALL_PACKAGES, and knows the home screen when it comes back.
 */
function withLauncherQueries(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    if (!Array.isArray(manifest.queries)) manifest.queries = [];
    const has = (category) =>
      manifest.queries.some((q) =>
        (q.intent ?? []).some(
          (i) =>
            (i.action ?? []).some((a) => a.$?.['android:name'] === 'android.intent.action.MAIN') &&
            (i.category ?? []).some((c) => c.$?.['android:name'] === category),
        ),
      );
    for (const category of MAIN_QUERIES) if (!has(category)) manifest.queries.push(mainQuery(category));
    return cfg;
  });
}

/**
 * The main activity has to be reachable over another app and must not leave a
 * card in recents when it was opened as a pause.
 */
function withPauseActivityFlags(config) {
  return withAndroidManifest(config, (cfg) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const activity = (application.activity ?? []).find(
      (a) => a.$?.['android:name'] === '.MainActivity',
    );
    if (activity) {
      // singleTask so a pause brings the existing instance forward instead of
      // stacking a second copy on top of the first.
      activity.$['android:launchMode'] = 'singleTask';
      activity.$['android:showWhenLocked'] = 'false';
      activity.$['android:turnScreenOn'] = 'false';
      activity.$['android:excludeFromRecents'] = 'false';
    }
    return cfg;
  });
}

/** The accessibility disclosure string, so Play review can find it in the APK. */
function withAccessibilityStrings(config) {
  return withStringsXml(config, (cfg) => {
    cfg.modResults = AndroidConfig.Strings.setStringItem(
      [
        {
          $: { name: 'pauseloop_accessibility_label', translatable: 'false' },
          // "ScreenLimit", or "ScreenLimit Test" for the trial app (app.config.ts).
          _: cfg.name,
        },
      ],
      cfg.modResults,
    );
    return cfg;
  });
}

/**
 * The app is dark, whatever the phone is set to. While it started, a phone in
 * light mode still drew a white strip behind Android's own buttons (seen on a
 * real Android 14, 2026-12-27).
 */
function withDarkBars(config) {
  return withAndroidStyles(config, (cfg) => {
    for (const style of cfg.modResults.resources.style ?? []) {
      if (!['AppTheme', 'Theme.App.SplashScreen'].includes(style.$.name)) continue;
      for (const name of ['android:windowLightStatusBar', 'android:windowLightNavigationBar']) {
        style.item = (style.item ?? []).filter((item) => item.$.name !== name);
        style.item.push({ $: { name }, _: 'false' });
      }
    }
    return cfg;
  });
}

module.exports = function withPauseLoopNative(config) {
  config = withSdkVersions(config);
  config = withLauncherQueries(config);
  config = withPauseActivityFlags(config);
  config = withAccessibilityStrings(config);
  config = withDarkBars(config);
  return config;
};
