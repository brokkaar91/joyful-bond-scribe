// The app's entry: Expo Router, plus the handler Android calls for the
// home-screen widget (src/widgets), which can run while the app is closed.
import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/widgets/widgetTaskHandler';

registerWidgetTaskHandler(widgetTaskHandler);
