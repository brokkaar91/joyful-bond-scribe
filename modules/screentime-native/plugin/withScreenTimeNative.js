/* global __dirname */
// Config plugin for the iPhone side of ScreenLimit. It only touches the iOS
// project; the Android project is written by modules/pauseloop-native/plugin.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withEntitlementsPlist, withPodfile, withPodfileProperties, withXcodeProject } = require('expo/config-plugins');

const APP_GROUP = 'group.com.getscreenlimit.app';
const TARGETS = path.join(__dirname, '..', 'targets');
const SHARED = path.join(__dirname, '..', 'ios', 'Shared');

/**
 * The oldest iOS we support. The shield's button that opens ScreenLimit
 * (ShieldActionResponse.openParentalControlsApp) exists since iOS 26.5, and the
 * pause depends on it (docs/IPHONE.md).
 */
const DEPLOYMENT_TARGET = '26.5';

/** The app, its pods and its extensions all build for the same iOS version. */
function withDeploymentTarget(config) {
  config = withPodfileProperties(config, (c) => {
    c.modResults['ios.deploymentTarget'] = DEPLOYMENT_TARGET;
    return c;
  });
  return withXcodeProject(config, (c) => {
    for (const entry of Object.values(c.modResults.pbxXCBuildConfigurationSection())) {
      if (entry.buildSettings?.IPHONEOS_DEPLOYMENT_TARGET) entry.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = DEPLOYMENT_TARGET;
    }
    return c;
  });
}

/**
 * expo-notifications asks for push notifications from a server. ScreenLimit
 * only plans notifications on the phone itself (CLAUDE.md rule 1), so it does
 * not ask Apple for that permission.
 */
function withoutPush(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
}

/**
 * React Native 0.79 comes with fmt 11.0.2, a C++ library whose compile-time
 * checks the compiler of Xcode 26.4 and newer refuses. Switching those checks
 * off changes nothing in the app. React Native fixed it in later versions, so
 * this can go with the next Expo upgrade.
 */
const FMT_FIX = `
    # ScreenLimit: fmt 11.0.2 does not compile with Xcode 26.4+ (see withScreenTimeNative.js)
    fmt_header = File.join(installer.sandbox.root.to_s, 'fmt', 'include', 'fmt', 'base.h')
    if File.exist?(fmt_header)
      File.chmod(0644, fmt_header)
      File.write(fmt_header, File.read(fmt_header).gsub(/define FMT_USE_CONSTEVAL 1/, 'define FMT_USE_CONSTEVAL 0'))
    end
`;

function withFmtFix(config) {
  return withPodfile(config, (c) => {
    const start = 'post_install do |installer|';
    if (!c.modResults.contents.includes(start)) throw new Error('The Podfile has no post_install step to add the fmt fix to.');
    if (!c.modResults.contents.includes('FMT_USE_CONSTEVAL')) {
      c.modResults.contents = c.modResults.contents.replace(start, `${start}${FMT_FIX}`);
    }
    return c;
  });
}

/** What the three extensions have in common; each has its own expo-target.config.js. */
function extension(type, name) {
  return {
    type,
    name,
    // Geoff asks Apple for Family Controls for these ids, one by one (docs/IPHONE.md).
    bundleIdentifier: `.${name}`,
    deploymentTarget: DEPLOYMENT_TARGET,
    entitlements: {
      'com.apple.developer.family-controls': true,
      'com.apple.security.application-groups': [APP_GROUP],
    },
  };
}

/** Extensions are separate programs: each gets its own copy of ios/Shared, made anew on every prebuild. */
function withSharedCode(config) {
  return withDangerousMod(config, [
    'ios',
    (c) => {
      for (const target of fs.readdirSync(TARGETS)) {
        const copy = path.join(TARGETS, target, 'Shared');
        fs.rmSync(copy, { recursive: true, force: true });
        fs.cpSync(SHARED, copy, { recursive: true });
      }
      return c;
    },
  ]);
}

function withExtensions(config) {
  const withTargets = require('@bacons/apple-targets/app.plugin');
  return withTargets(withSharedCode(config), { root: './modules/screentime-native/targets' });
}

module.exports = function withScreenTimeNative(config) {
  return withExtensions(withFmtFix(withoutPush(withDeploymentTarget(config))));
};
module.exports.APP_GROUP = APP_GROUP;
module.exports.DEPLOYMENT_TARGET = DEPLOYMENT_TARGET;
module.exports.extension = extension;
