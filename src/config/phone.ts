import { Platform } from 'react-native';

/**
 * Is this an iPhone? Only for what a phone has or lacks. A text that differs is
 * in src/i18n/phoneTexts.ios.ts, a screen that works differently has an .ios file.
 */
export const IPHONE = Platform.OS === 'ios';
