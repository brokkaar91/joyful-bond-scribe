#!/usr/bin/env bash
# Tests the iPhone's Swift without a Mac: the engine by itself (main.swift), then our
# extensions on a pretend iPhone (phone.swift, apple/). Needs a Swift compiler: set
# SWIFTC, or have swiftc on the path. Skipped, and said so, when there is none.
set -euo pipefail
cd "$(dirname "$0")"
SWIFTC=${SWIFTC:-$(command -v swiftc || true)}
if [ -z "$SWIFTC" ]; then echo 'Swift tests skipped: no Swift compiler here.'; exit 0; fi
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
swift() { "$SWIFTC" -swift-version 5 -I "$out" "$@"; }

engine() {
  swift -o "$out/engine" ../ios/Shared/{Plan,Engine,Alarms,ShieldText}.swift main.swift
  "$out/engine"
}
phone() {
  for m in ManagedSettings UIKit UserNotifications SwiftUI DeviceActivity FamilyControls ManagedSettingsUI; do
    swift -parse-as-library -module-name $m -emit-module -emit-module-path "$out/$m.swiftmodule" -emit-object -o "$out/$m.o" apple/$m.swift
  done
  # Each extension is compiled by itself on the build machine, so here too.
  for t in ActivityMonitor ShieldAction ShieldConfiguration; do
    swift -typecheck -application-extension ../ios/Shared/*.swift ../targets/$t/*.swift & jobs+=($!)
  done
  swift -parse-as-library -o "$out/phone" "$out"/*.o ../ios/Shared/*.swift ../ios/UsageData.swift \
    ../targets/{ActivityMonitor,ShieldAction}/*.swift phone.swift & jobs+=($!)
  for job in "${jobs[@]}"; do wait "$job"; done
  TMPDIR="$out" "$out/phone"
}
jobs=()
engine & first=$!
phone
wait "$first"
