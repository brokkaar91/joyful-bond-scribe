// Config plugin for the iPhone side of ScreenLimit. It only touches the iOS
// project; the Android project is written by modules/pauseloop-native/plugin.
const { withEntitlementsPlist, withPodfileProperties, withXcodeProject } = require('expo/config-plugins');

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

module.exports = function withScreenTimeNative(config) {
  return withoutPush(withDeploymentTarget(config));
};
module.exports.DEPLOYMENT_TARGET = DEPLOYMENT_TARGET;
