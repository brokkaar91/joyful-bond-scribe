#!/usr/bin/env bash
# Tests the iPhone's decision engine. Needs a Swift compiler, not a Mac: set
# SWIFTC, or have swiftc on the path. Skipped, and said so, when there is none.
set -euo pipefail
cd "$(dirname "$0")"
SWIFTC=${SWIFTC:-$(command -v swiftc || true)}
if [ -z "$SWIFTC" ]; then echo 'Engine tests skipped: no Swift compiler here.'; exit 0; fi
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
"$SWIFTC" -swift-version 5 -o "$out/engine" ../ios/Shared/{Plan,Engine,Alarms,ShieldText}.swift main.swift
"$out/engine"
