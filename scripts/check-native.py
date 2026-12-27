#!/usr/bin/env python3
"""
Structural checks on the Kotlin module.

The Kotlin cannot be compiled without the Android SDK, so this is not a
substitute for `npx expo run:android`. What it does catch, cheaply and in CI:
unbalanced delimiters, a wrong package, a manifest or module config pointing at
a class that does not exist, a missing string resource, and — the important one
— any of the permissions CLAUDE.md rule 4 forbids actually being declared.
"""
import glob
import os
import re
import sys

SRC = 'modules/pauseloop-native/android/src/main/java/app/pauseloop8/nativemodule'
MANIFEST = 'modules/pauseloop-native/android/src/main/AndroidManifest.xml'
STRINGS = 'modules/pauseloop-native/android/src/main/res/values/strings.xml'
SERVICE_XML = 'modules/pauseloop-native/android/src/main/res/xml/pauseloop_accessibility_service.xml'
MODULE_CFG = 'modules/pauseloop-native/expo-module.config.json'

# Calls that only exist on newer Android than minSdk 28. Each use needs a
# Build.VERSION check for (at least) that version within the lines just above,
# or the app crashes on older phones with NoSuchMethodError.
NEWER_API = {
    'canScheduleExactAlarms': 'S',
    'FOREGROUND_SERVICE_TYPE_SPECIAL_USE': 'UPSIDE_DOWN_CAKE',
    'RECEIVER_NOT_EXPORTED': 'TIRAMISU',
    'ResolveInfoFlags': 'TIRAMISU',
    'unsafeCheckOpNoThrow': 'Q',
    'setShortCriticalText': 'BAKLAVA',
    'LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS': 'R',
    'fitInsetsTypes': 'R',
    'boundingRects': 'Q',
}

FORBIDDEN_PERMISSIONS = [
    'QUERY_ALL_PACKAGES',
    'BIND_DEVICE_ADMIN',
    'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
]


def strip_literals(src: str) -> str:
    src = re.sub(r'"""[\s\S]*?"""', '""', src)
    src = re.sub(r'(?<!\\)"(?:[^"\\\n]|\\.)*"', '""', src)
    src = re.sub(r'//[^\n]*', '', src)
    return re.sub(r'/\*[\s\S]*?\*/', '', src)


def main() -> int:
    problems: list[str] = []
    declared: dict[str, str] = {}

    for path in sorted(glob.glob(f'{SRC}/*.kt')):
        src = open(path).read()
        name = os.path.basename(path)
        stripped = strip_literals(src)

        for opener, closer, label in (('{', '}', 'braces'), ('(', ')', 'parens'), ('[', ']', 'brackets')):
            delta = stripped.count(opener) - stripped.count(closer)
            if delta:
                problems.append(f'{name}: unbalanced {label} ({delta:+d})')

        package = re.search(r'^package\s+(\S+)', src, re.M)
        if not package:
            problems.append(f'{name}: no package declaration')
        elif package.group(1) != 'app.pauseloop8.nativemodule':
            problems.append(f'{name}: wrong package {package.group(1)}')

        for kind in ('class', 'object', 'interface'):
            for match in re.finditer(rf'^(?:\w+\s+)*{kind}\s+(\w+)', src, re.M):
                declared.setdefault(match.group(1), name)

        lines = src.split('\n')
        for i, line in enumerate(lines):
            code = line.split('//')[0]
            for call, level in NEWER_API.items():
                if re.search(rf'\b{call}\b', code) and not line.lstrip().startswith('import '):
                    window = '\n'.join(lines[max(0, i - 6): i + 1])
                    if f'VERSION_CODES.{level}' not in window:
                        problems.append(f'{name}:{i + 1}: {call} needs Android {level}; guard it with Build.VERSION_CODES.{level}')
        body = '\n'.join(line for line in lines if not line.startswith('import '))
        for line in (l for l in lines if l.startswith('import ')):
            symbol = line.replace('import ', '').strip().split('.')[-1]
            if symbol != '*' and not re.search(rf'\b{re.escape(symbol)}\b', body):
                problems.append(f'{name}: unused import {symbol}')

    manifest = open(MANIFEST).read()
    for match in re.finditer(r'android:name="\.(\w+)"', manifest):
        if match.group(1) not in declared:
            problems.append(f'AndroidManifest declares .{match.group(1)} but no such class exists')

    for match in re.finditer(r'"app\.pauseloop8\.nativemodule\.(\w+)"', open(MODULE_CFG).read()):
        if match.group(1) not in declared:
            problems.append(f'expo-module.config.json names {match.group(1)} but it does not exist')

    defined_strings = set(re.findall(r'<string name="(\w+)"', open(STRINGS).read()))
    for path in glob.glob(f'{SRC}/*.kt'):
        for match in re.finditer(r'R\.string\.(\w+)', open(path).read()):
            if match.group(1) not in defined_strings:
                problems.append(f'{os.path.basename(path)}: R.string.{match.group(1)} is not defined')

    # A real declaration is a <uses-permission> element or an Android permission
    # constant in Kotlin. Naming one in a comment is how we document the rule.
    for name in FORBIDDEN_PERMISSIONS:
        for element in re.findall(r'<uses-permission[^>]*>', manifest):
            if name in element:
                problems.append(f'forbidden permission declared in the manifest: {name}')
        for path in glob.glob(f'{SRC}/*.kt'):
            for line in open(path).read().split('\n'):
                code = line.split('//')[0]
                if re.search(rf'(Manifest\.permission\.{name}\b|"android\.permission\.{name}")', code):
                    problems.append(f'{os.path.basename(path)}: forbidden permission used: {name}')

    service_xml = open(SERVICE_XML).read()
    if re.search(r'android:isAccessibilityTool\s*=', service_xml):
        problems.append('isAccessibilityTool must not be set — we are not an accessibility tool (rule 2)')

    if problems:
        print('PROBLEMS:')
        for problem in problems:
            print(' -', problem)
        return 1

    print(f'Native structural check passed ({len(declared)} Kotlin types).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
