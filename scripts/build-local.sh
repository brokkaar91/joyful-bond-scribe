#!/usr/bin/env bash
# Builds the app on this machine instead of on Expo's servers, for when the free cloud builds of
# the month are used up. Same profile, same version counter and the same signing key as a cloud
# build (eas-cli fetches the key; the work folder is removed afterwards).
#
#   EXPO_TOKEN=… bash scripts/build-local.sh [out.aab]             the store file (about 20 minutes, Linux x64)
#   EXPO_TOKEN=… bash scripts/build-local.sh --premium [out.apk]   to test on a phone, with Premium switched on
#   EXPO_TOKEN=… bash scripts/build-local.sh --proef [out.apk]     the separate "ScreenLimit Test" (docs/EENVOUDIG.md)
#   bash scripts/build-local.sh --setup                            only install the tools
#
# Tools (JDK 17, Android SDK and NDK, about 5 GB) go to $SCREENLIMIT_ANDROID and are kept.
set -euo pipefail
A=${SCREENLIMIT_ANDROID:-$HOME/.cache/screenlimit-android}
REPO=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$A/dl" "$A/gradle/init.d"

if [ ! -x "$A/jdk/bin/java" ]; then
  curl -sfL --retry 3 -o "$A/dl/jdk.tgz" "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse"
  mkdir -p "$A/jdk" && tar -xzf "$A/dl/jdk.tgz" -C "$A/jdk" --strip-components=1
fi
export JAVA_HOME=$A/jdk ANDROID_HOME=$A/sdk ANDROID_SDK_ROOT=$A/sdk PATH=$A/jdk/bin:$A/sdk/platform-tools:$PATH

if [ ! -d "$A/sdk/ndk/27.1.12297006" ]; then
  curl -sfL --retry 3 -o "$A/dl/tools.zip" "https://dl.google.com/android/repository/commandlinetools-linux-17093898_latest.zip"
  rm -rf "$A/sdk/cmdline-tools" && mkdir -p "$A/sdk/cmdline-tools"
  python3 -I -c "import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$A/dl/tools.zip" "$A/sdk/cmdline-tools"
  mv "$A/sdk/cmdline-tools/cmdline-tools" "$A/sdk/cmdline-tools/latest"
  chmod +x "$A"/sdk/cmdline-tools/latest/bin/*
  M=$A/sdk/cmdline-tools/latest/bin/sdkmanager
  { yes 2>/dev/null || true; } | "$M" --sdk_root="$A/sdk" --licenses >/dev/null 2>&1 || true
  "$M" --sdk_root="$A/sdk" "platform-tools" "platforms;android-35" "platforms;android-36" \
    "build-tools;35.0.0" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1" >/dev/null
fi

# Maven Central answers 404 at random to shared cloud addresses. Google's own copy of it comes
# first; the original stays behind it.
cat > "$A/gradle/init.d/mirror.gradle" <<'GRADLE'
def mirror = 'https://maven-central.storage-download.googleapis.com/maven2'
beforeSettings { s ->
  s.pluginManagement.repositories {
    maven { name = 'CentralMirror'; url = mirror }
    google()
    mavenCentral()
    gradlePluginPortal()
  }
}
allprojects {
  buildscript.repositories { maven { name = 'CentralMirror'; url = mirror } }
  repositories { maven { name = 'CentralMirror'; url = mirror } }
}
GRADLE

if [ "${1:-}" = "--setup" ]; then
  "$A/jdk/bin/java" -version 2>&1 | grep -m1 version
  ls "$A/sdk"
  exit 0
fi

PROFILE=production
OUT=${1:-$A/app.aab}
if [ "${1:-}" = "--premium" ]; then
  PROFILE=preview-premium # no store file, so it leaves the version counter alone
  OUT=${2:-$A/app-premium.apk}
  export ORG_GRADLE_PROJECT_reactNativeArchitectures=${SCREENLIMIT_ARCHS:-arm64-v8a,armeabi-v7a} # phones only, half the work
fi
if [ "${1:-}" = "--proef" ]; then
  PROFILE=proef
  OUT=${2:-$A/app-proef.apk}
  export ORG_GRADLE_PROJECT_reactNativeArchitectures=${SCREENLIMIT_ARCHS:-arm64-v8a,armeabi-v7a}
fi
trap 'rm -rf "$A/work" "$A/tmp"' EXIT # work holds the signing key while it builds
rm -rf "$A/work" "$A/tmp" && mkdir -p "$A/work" "$A/tmp"
# A temp folder of its own: the bundler keeps compiled files in there, with the profile's settings
# baked in, and would reuse them for another profile (Premium off in a test build, or on in a store file).
export TMPDIR=$A/tmp
export EAS_LOCAL_BUILD_WORKINGDIR=$A/work GRADLE_USER_HOME=$A/gradle CI=1
export GRADLE_OPTS="-Dorg.gradle.workers.max=4 -Dorg.gradle.daemon=false"
cd "$REPO"
npx --yes eas-cli@latest build --local --platform android --profile "$PROFILE" --non-interactive --output "$OUT"
WANT=off
if [ "$PROFILE" != "production" ]; then WANT=on; fi
if ! python3 "$REPO/scripts/check-premium-flag.py" "$OUT" "$WANT"; then
  mv "$OUT" "$OUT.wrong"
  echo "Premium should be $WANT in this build. Do not use $OUT.wrong." >&2
  exit 1
fi
echo "Ready: $OUT"
echo "Download link: npx eas-cli@latest upload --platform android --build-path $OUT"
