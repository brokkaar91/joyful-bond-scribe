import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './widgetTaskHandler';

/** The handler Android calls for the home-screen widgets, which can run while the app is closed. */
registerWidgetTaskHandler(widgetTaskHandler);
