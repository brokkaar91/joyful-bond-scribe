#!/usr/bin/env bash
# Runs on the build machine right after the iPhone simulator build: installs the
# app, taps through it like a user, takes pictures and keeps the logs. It never
# fails the build; what went wrong is in sim-output/result.txt, next to the pictures.
#
# With a yes to Apple's question the simulator lets us cover its own apps, such as
# Reminders, and wakes our extension when it should. It never draws the cover ("Nobody
# cares that effective settings changed in groups [shield]", in screen-time.log), and has
# no Instagram and no minutes of use. Those only exist on a real iPhone.
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=$PWD/sim-output
ID=com.getscreenlimit.app
GROUP=group.com.getscreenlimit.app
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
mkdir -p "$OUT"
say() { echo "$*" | tee -a "$OUT/result.txt"; }

APP=$(find ios/build -maxdepth 5 -name '*.app' -path '*simulator*' ! -path '*/PlugIns/*' | head -1)
say "app: ${APP:-not found}"
[ -n "$APP" ] || exit 0
ls "$APP/PlugIns" 2>/dev/null | sed 's/^/extension: /' | tee -a "$OUT/result.txt"
/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$APP/Info.plist" | sed 's/^/minimum iOS: /' | tee -a "$OUT/result.txt"
xcrun simctl list devices booted | tee -a "$OUT/result.txt"
UDID=$(xcrun simctl list devices booted | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1)

shot() { xcrun simctl io booted screenshot --type=jpeg "$OUT/$1.jpg" >/dev/null 2>&1 || say "no picture $1"; }
# Not `launchctl | grep -q`: with pipefail that fails exactly when the app is found.
running() { [[ "$(xcrun simctl spawn booted launchctl list 2>/dev/null)" == *"UIKitApplication:$ID"* ]]; }
fresh() {
  xcrun simctl uninstall booted "$ID" >/dev/null 2>&1
  xcrun simctl install booted "$APP" && say 'install: ok' || say 'install: FAILED'
}
# macOS has no `timeout`.
atmost() {
  local limit=$1; shift
  "$@" & local job=$!
  (sleep "$limit"; kill "$job") >/dev/null 2>&1 & local guard=$!
  wait "$job"; local code=$?
  kill "$guard" >/dev/null 2>&1
  return $code
}
# The app's own notes for the extensions: the plan, the alarms iOS took, what it refused.
notes() { cp -R "$(xcrun simctl get_app_container booted "$ID" "$GROUP")/ScreenTime" "$OUT/notes-$1" 2>/dev/null || say "no notes $1"; }
# walk <name> <flow> [<language> <region> <yes or no to Apple's question>]
walk() {
  local log=$OUT/maestro-$1.log
  atmost 480 maestro test --test-output-dir "$OUT/maestro-$1" -e WALK="$1" -e WALK_LANGUAGE="${3:-}" -e WALK_REGION="${4:-}" -e WALK_ANSWER="${5:-}" \
    "scripts/ios-walk/$2.yaml" > "$log" 2>&1 && say "walk $1: to the end" || say "walk $1: STOPPED EARLY, see maestro-$1.log"
  say "walk $1: $(grep -c WARNED "$log") steps were not there"
  running && say "still running after walk $1: yes" || say "still running after walk $1: NO"
}
# film <name> <command...>: the same with a video next to it, a good deal smaller than it comes.
film() {
  local name=$1; shift
  xcrun simctl io booted recordVideo --codec=h264 --force "$OUT/$name-full.mp4" >/dev/null 2>&1 & local video=$!
  "$@"
  kill -INT "$video" 2>/dev/null; (sleep 20; kill -9 "$video") >/dev/null 2>&1 & wait "$video" 2>/dev/null
  avconvert --preset Preset640x480 --source "$OUT/$name-full.mp4" --output "$OUT/$name.mp4" --replace >/dev/null 2>&1 \
    && rm "$OUT/$name-full.mp4" || say "video $name kept at full size"
}

fresh
xcrun simctl launch booted "$ID" && say 'launch: ok' || say 'launch: FAILED'
sleep 12; shot 01-start
running && say 'still running after 12 s: yes' || say 'still running after 12 s: NO'

# Links may open the app without iOS asking first; Expo's own tools do it this way.
/usr/libexec/PlistBuddy -c "Add :com.apple.CoreSimulator.CoreSimulatorBridge-->screenlimit string $ID" \
  ~/Library/Developer/CoreSimulator/Devices/"$UDID"/data/Library/Preferences/com.apple.launchservices.schemeapproval.plist

# The whole setup, tapped through: an American who says no to Apple's question, and
# someone from the Netherlands who says yes. What the second one set up stays.
walk setup-en setup en US no
notes setup-en
fresh
# Apple's question ends with a face: one the simulator knows, held in front of it all the time.
face() { xcrun simctl spawn booted notifyutil "$@" >/dev/null 2>&1; }
face -s com.apple.BiometricKit.enrollmentChanged 1; face -p com.apple.BiometricKit.enrollmentChanged
(while sleep 2; do face -p com.apple.BiometricKit_Sim.pearl.match; done) & faces=$!
film setup-nl walk setup-nl setup nl NL yes
kill "$faces"
notes setup-nl

FILES=$(xcrun simctl get_app_container booted "$ID" "$GROUP")/ScreenTime
write() { python3 scripts/ios-walk/shield.py "$FILES" "$@" || say "not written down: $*"; }
# choose <our id> <name>: one more app chosen, by hand, with the setup behind us.
choose() {
  xcrun simctl terminate booted "$ID" >/dev/null 2>&1
  sqlite3 "$(xcrun simctl get_app_container booted "$ID" data)/Documents/SQLite/pauseloop8.db" \
    "insert or replace into apps (package, label, category, selected) values ('$1', '$2', 'scroll', 1);
     insert or replace into settings (key, value) values ('onboardingDone', 'true');" || say "not written down: $2"
}
grep -q com.apple.reminders "$FILES/plan.json" || say 'Reminders was not chosen in the setup, so written down by hand'
choose ios.com.apple.reminders Reminders
# Next to it an app that is not here, with a key iOS cannot read: Reminders has to stay covered.
choose com.instagram.android Instagram
write app
xcrun simctl launch booted "$ID"; sleep 10; shot 02-with-an-app
notes with-an-app
xcrun simctl terminate booted "$ID"

# The tap on Apple's screen over Reminders is written down by hand. The rest is real: the
# pause, "Open anyway", a while in the app. Then both are closed, and after three quiet
# minutes iOS has to wake our extension, which covers Reminders again.
write tapped com.apple.reminders
film pause walk pause pause
notes after-the-pause
xcrun simctl launch booted com.apple.reminders >/dev/null; sleep 75; notes in-the-app
xcrun simctl terminate booted com.apple.reminders; xcrun simctl terminate booted "$ID"
sleep 200; notes left-alone
xcrun simctl launch booted "$ID" >/dev/null; sleep 8
# Again, with ScreenLimit still running behind another app and the paywall open in it.
xcrun simctl openurl booted 'screenlimit:///paywall'; sleep 4
xcrun simctl launch booted com.apple.Preferences >/dev/null; sleep 3
write tapped com.burbn.instagram
film pause-again walk pause-again pause-again

# Fresh for the rest: nothing left open underneath.
xcrun simctl terminate booted "$ID"; xcrun simctl launch booted "$ID" >/dev/null; sleep 6
# Past the other screens, through the app's own links: screenlimit:///settings/apps
# Full-screen pages last: iOS makes a card of what opens on top of one.
for path in today blocks week more settings/permissions settings/apps settings/budget settings/doomscroll settings/hard-block \
  settings/deep-pause settings/modules settings/nudges settings/about settings/site-key settings/subscription \
  settings/block-editor settings/library settings/pause-style help help/start/permissions onboarding/access health paywall \
  'pause/pause?demo=1' 'pause/doomscroll?demo=1&label=Instagram&minutes=10&loops=1'; do
  xcrun simctl openurl booted "screenlimit:///$path" || say "link failed: $path"
  sleep 4; shot "10-$(echo "$path" | tr '/?=&' '----' | cut -c1-40)"
done
running && say 'still running after the links: yes' || say 'still running after the links: NO'
walk language language

# Maestro's pictures next to the others, a good deal smaller. Of the ones it makes itself
# only where a walk stopped, not of every step that was not there.
find "$OUT" -name 'screenshot-*.png' ! -name '*❌*' -delete
find "$OUT" -name '*.png' | while read -r png; do
  sips -s format jpeg -s formatOptions 80 "$png" --out "$OUT/$(basename "$png" .png).jpg" >/dev/null 2>&1 && rm "$png"
done
xcrun simctl spawn booted log show --last 50m --style compact --predicate 'process == "ScreenLimit"' > "$OUT/app.log" 2>/dev/null
xcrun simctl spawn booted log show --last 50m --style compact \
  --predicate 'subsystem IN {"com.apple.DeviceActivity", "com.apple.FamilyControls", "com.apple.ManagedSettings"}
    OR process IN {"ActivityMonitor", "ShieldAction", "ShieldConfiguration"}' > "$OUT/screen-time.log" 2>/dev/null
# Every time a cover came or went, and who did it: the app or its extension.
grep -E 'Successfully (set|deleted) .*shield.applications' "$OUT/screen-time.log" | cut -c1-200 | sed 's/^/cover: /' | tee -a "$OUT/result.txt"
grep -iE 'error|fault|exception|fatal' "$OUT/app.log" | grep -viE 'CFNetwork|boringssl|nw_|com.apple' | head -40 > "$OUT/errors.txt"
say "lines with an error: $(wc -l < "$OUT/errors.txt")"
head -15 "$OUT/errors.txt"
cp ~/Library/Logs/DiagnosticReports/ScreenLimit*.ips "$OUT/" 2>/dev/null && say 'crash report: YES' || say 'crash report: none'
exit 0
