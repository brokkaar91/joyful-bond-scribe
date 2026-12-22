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
shot() { xcrun simctl io booted screenshot "$OUT/$1.png" >/dev/null 2>&1 || say "no picture $1"; }
running() { xcrun simctl spawn booted launchctl list 2>/dev/null | grep -q "UIKitApplication:$ID"; }

xcrun simctl launch booted "$ID" && say 'launch: ok' || say 'launch: FAILED'
sleep 12; shot 01-start
sleep 8; shot 02-start-later
running && say 'still running after 20 s: yes' || say 'still running after 20 s: NO'

xcrun simctl spawn booted log show --last 3m --style compact --predicate 'process == "ScreenLimit"' > "$OUT/app.log" 2>/dev/null
grep -iE 'error|fault|exception|fatal' "$OUT/app.log" | grep -viE 'CFNetwork|boringssl|nw_|com.apple' | head -40 > "$OUT/errors.txt"
say "lines with an error: $(wc -l < "$OUT/errors.txt")"
head -15 "$OUT/errors.txt"
cp ~/Library/Logs/DiagnosticReports/ScreenLimit*.ips "$OUT/" 2>/dev/null && say 'crash report: YES' || say 'crash report: none'
exit 0
