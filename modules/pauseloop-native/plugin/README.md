# pauseloop-native

The Android half of PauseLoop8: it notices which app came to the front and puts
the pause on screen. Everything else — whether to pause, how long, what the
budget means — is decided in TypeScript (`src/lib`, `src/services`).

## What the native side does

| File | Job |
|---|---|
| `ForegroundBus` | The one place foreground info flows through. Both detectors publish here; the module subscribes. Holds the watched-packages and content-reading allow-lists. |
| `PauseLoopAccessibilityService` | The fast detector: `TYPE_WINDOW_STATE_CHANGED` → package name. |
| `ForegroundPollService` | The fallback (rule 3): polls `UsageStatsManager.queryEvents` every ~700 ms, only while the fast path is down. `specialUse` foreground service. |
| `UsageReader` | Per-package totals from events, attributed to real local days. |
| `AppList` | Launcher apps with icons, via `<queries>` — never `QUERY_ALL_PACKAGES`. |
| `PauseActivity` | Brings the RN pause UI over the other app; "Let it go" → HOME. |
| `FeedFilterReader` / `BrowserUrlReader` | Module-gated. Only run for packages in the content allow-list. |
| `Scheduler` / `ScheduleReceiver` | Deep Pause and hard-block windows. |
| `PermissionStatus` | What we may do, and whether the service is actually running (HealthCheck). |
| `SettingsLauncher` | Deep links into the settings screens, incl. OEM autostart. |
| `plugin/withPauseLoopNative.js` | Manifest and SDK entries, since `android/` is regenerated on prebuild. |

## The privacy boundary

`ForegroundBus.contentReadingPackages` is the whole of it. It is **empty** unless
the user switched on Feed filter or Browser AI, and the accessibility service
returns immediately for any package that is not in it. So:

- Normally the service reads **one thing**: the package name of the window in
  front.
- With Feed filter on, it also checks whether a known endless surface (Reels,
  Shorts, For You) is on screen — for the chosen apps only.
- With Browser AI on, it also reads the **host** in the URL bar — for the listed
  browsers only.

It never reads messages or typed text, never taps, types or scrolls in another
app, and never sends anything anywhere. `isAccessibilityTool` is not set.

## Why `specialUse`

None of the predefined foreground-service types describes "notice which app came
to the front so a pause the user configured can be shown". The manifest carries a
plain-language subtype explaining exactly that, which is what the Play
declaration then repeats.

## Testing it

The module cannot be exercised on a simulator or in Expo Go. Use a development
build on a real phone:

```sh
npx expo run:android
```

See `TESTING.md` in the repo root for the step-by-step checks (in Dutch).
