import type { ExpoConfig } from 'expo/config';

/**
 * Only for the preview in a browser (build.py). The real one is app.config.ts in the root.
 */
const config: ExpoConfig = {
  name: 'Turtle Mode',
  slug: 'turtle-mode',
  scheme: 'turtlemode',
  version: '1.0.0',
  orientation: 'portrait',
  platforms: ['android', 'web'],
  web: { bundler: 'metro', output: 'single' },
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
};

export default config;
