/**
 * The JavaScript side of this module lives in src/native/TurtleNative.ts, so
 * the app always talks to a typed wrapper that degrades gracefully when the
 * native module is absent (a simulator, or a build without it).
 */
export { TurtleNative, isNativeAvailable } from '../../src/native/TurtleNative';
export type {
  BrowserUrlEvent,
  ForegroundEvent,
  InstalledApp,
  PermissionStatus,
} from '../../src/native/TurtleNative';
