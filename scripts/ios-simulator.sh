#!/usr/bin/env bash
# Runs on the build machine right after the iPhone simulator build: installs the
# app, starts it, takes pictures and keeps the logs. It never fails the build;
# what went wrong is in sim-output/result.txt, next to the pictures.
set -uo pipefail
OUT=sim-output
ID=com.getscreenlimit.app
mkdir -p "$OUT"
say() { echo "$*" | tee -a "$OUT/result.txt"; }

APP=$(find ios/build -maxdepth 5 -name '*.app' -path '*simulator*' ! -path '*/PlugIns/*' | head -1)
say "app: ${APP:-not found}"
[ -n "$APP" ] || exit 0
ls "$APP/PlugIns" 2>/dev/null | sed 's/^/extension: /' | tee -a "$OUT/result.txt"
/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$APP/Info.plist" | sed 's/^/minimum iOS: /' | tee -a "$OUT/result.txt"
xcrun simctl list devices booted | tee -a "$OUT/result.txt"

xcrun simctl install booted "$APP" && say 'install: ok' || say 'install: FAILED'
shot() { xcrun simctl io booted screenshot --type=jpeg "$OUT/$1.jpg" >/dev/null 2>&1 || say "no picture $1"; }
# Not `launchctl | grep -q`: with pipefail that fails exactly when the app is found.
running() { [[ "$(xcrun simctl spawn booted launchctl list 2>/dev/null)" == *"UIKitApplication:$ID"* ]]; }

xcrun simctl launch booted "$ID" && say 'launch: ok' || say 'launch: FAILED'
sleep 12; shot 01-start
sleep 8; shot 02-start-later
running && say 'still running after 20 s: yes' || say 'still running after 20 s: NO'

# A walk past the screens, through the app's own links: screenlimit:///settings/apps
for path in onboarding/access onboarding/apps onboarding/timers onboarding/shield onboarding/done today blocks week more \
  settings/permissions settings/apps settings/budget settings/doomscroll settings/hard-block settings/deep-pause \
  settings/modules settings/nudges settings/about settings/site-key paywall help help/start/permissions 'pause/pause?demo=1'; do
  xcrun simctl openurl booted "screenlimit:///$path" || say "link failed: $path"
  sleep 4; shot "10-$(echo "$path" | tr '/?=' '---')"
done
running && say 'still running after the walk: yes' || say 'still running after the walk: NO'

# The same app on a Dutch phone.
xcrun simctl terminate booted "$ID"
xcrun simctl launch booted "$ID" -AppleLanguages '(nl)' -AppleLocale nl_NL && sleep 8 && shot 20-nl

xcrun simctl spawn booted log show --last 6m --style compact --predicate 'process == "ScreenLimit"' > "$OUT/app.log" 2>/dev/null
grep -iE 'error|fault|exception|fatal' "$OUT/app.log" | grep -viE 'CFNetwork|boringssl|nw_|com.apple' | head -40 > "$OUT/errors.txt"
say "lines with an error: $(wc -l < "$OUT/errors.txt")"
head -15 "$OUT/errors.txt"
cp ~/Library/Logs/DiagnosticReports/ScreenLimit*.ips "$OUT/" 2>/dev/null && say 'crash report: YES' || say 'crash report: none'
exit 0
