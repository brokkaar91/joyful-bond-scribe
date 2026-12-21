const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const config = getDefaultConfig(__dirname);
const s = (f) => path.join(__dirname, 'shims', f);
const alias = {
  'expo-sqlite': s('expo-sqlite.js'), 'react-native-android-widget': s('widget.js'), 'expo-notifications': s('notifications.js'),
  'react-native-purchases': s('purchases.js'), '@react-native-google-signin/google-signin': s('empty.js'), 'expo-store-review': s('empty.js'),
  fs: s('empty.js'), path: s('empty.js'), crypto: s('empty.js'),
};
config.resolver.resolveRequest = (ctx, name, platform) => (alias[name] ? { type: 'sourceFile', filePath: alias[name] } : ctx.resolveRequest(ctx, name, platform));
module.exports = config;
