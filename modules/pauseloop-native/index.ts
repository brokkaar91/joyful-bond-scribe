/**
 * The JavaScript side of this module lives in src/native/PauseLoopNative.ts, so
 * the app always talks to a typed wrapper that degrades gracefully when the
 * native module is absent (a simulator, or a build without it).
 */
export { PauseLoopNative, isNativeAvailable } from '../../src/native/PauseLoopNative';
export type {
  BrowserUrlEvent,
  FeedViewEvent,
  ForegroundEvent,
  InstalledApp,
  PermissionStatus,
  UsageTotals,
} from '../../src/native/PauseLoopNative';
