#!/usr/bin/env python3
"""Builds the app for a browser, with a made-up phone behind it (shims/phone.js, shims/seed.js),
so every screen can be looked at without a phone. See README.md in this folder.

First run: copies node_modules and adds three web packages (about a minute). After that: ten seconds.
PHONE=iphone builds the iPhone app instead, with shims/iphone.js as its phone.
"""
import os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.dirname(os.path.dirname(HERE))
W = os.environ.get('PREVIEW_DIR', '/tmp/screenlimit-preview')
IPHONE = os.environ.get('PHONE') == 'iphone'
DIST = 'dist-iphone' if IPHONE else 'dist'
WEB = ['react-dom@19.0.0', 'react-native-web@0.20.0', 'sql.js@1.13.0']

if not os.path.isdir(R + '/node_modules'):
    sys.exit('Run "npm ci" in the repo first.')
os.makedirs(W, exist_ok=True)
if not os.path.exists(W + '/node_modules/sql.js/package.json'):
    print('first run: copying node_modules …', flush=True)
    shutil.copy(R + '/package.json', W)
    shutil.copy(R + '/package-lock.json', W)
    subprocess.run(['cp', '-r', R + '/node_modules/.', W + '/node_modules/'], check=True)
    subprocess.run(['npm', 'i', '--no-save', '--no-audit', '--no-fund', '--legacy-peer-deps', '--ignore-scripts', *WEB], cwd=W, check=True, capture_output=True)

for d in ('src', 'assets', 'modules'):
    shutil.rmtree(f'{W}/{d}', ignore_errors=True)
    shutil.copytree(f'{R}/{d}', f'{W}/{d}', ignore=shutil.ignore_patterns('android', '__tests__'))
shutil.rmtree(W + '/shims', ignore_errors=True)
shutil.copytree(HERE + '/shims', W + '/shims')
for f in ('babel.config.js', 'tsconfig.json', 'index.js'):
    shutil.copy(f'{R}/{f}', W)
for f in ('metro.config.js', 'app.config.ts'):
    shutil.copy(f'{HERE}/{f}', W)


def sub(p, a, b):
    s = open(p).read()
    assert a in s, f'{p} changed, fix tools/preview/build.py: {a}'
    open(p, 'w').write(s.replace(a, b, 1))


# On an iPhone a file with ".ios" in its name takes the place of the one without.
for root, _, files in os.walk(W + '/src'):
    for f in files:
        if '.ios.' in f:
            q = os.path.join(root, f)
            if IPHONE:
                os.replace(q, q.replace('.ios.', '.'))
            else:
                os.remove(q)

# The phone parts: our own native module and a database that starts filled.
if IPHONE:
    sub(W + '/src/native/ScreenTimeNative.ts', "requireNativeModule<NativeShape>('ScreenTimeNative')",
        "(require('../../shims/iphone') as { phone: NativeShape }).phone")
    s = open(W + '/src/components/AppLabel.tsx').read()
    i = s.index('const Drawn = requireNativeView'); j = s.index(';\n', s.index(">('ScreenTimeNative')", i))
    open(W + '/src/components/AppLabel.tsx', 'w').write(s[:i] + "const Drawn = (require('../../shims/iphone') as { Drawn: React.ComponentType<Record<string, unknown>> }).Drawn" + s[j:])
    s = open(W + '/index.js').read()
    open(W + '/index.js', 'w').write('window.__iphone = true;\n' + s)
else:
    sub(W + '/src/native/PauseLoopNative.ts', "  if (Platform.OS !== 'android') return null;",
        "  if (typeof window !== 'undefined') return (require('../../shims/phone') as { phone: NativeModuleShape }).phone;")
sub(W + '/src/db/index.ts', '  await migrate(handle);\n',
    "  await migrate(handle);\n  await (require('../../shims/seed') as { seed: (h: unknown) => Promise<void> }).seed(handle);\n")
# The browser build copies getters by value; a phone does not.
sub(W + '/src/data/facts.ts', '  return {\n    ...rest,\n', '  return Object.defineProperties({\n')
s = open(W + '/src/data/facts.ts').read()
i = s.index('Object.defineProperties({\n'); j = s.index('  };\n});', i)
s = s[:j] + '  } as Fact, Object.getOwnPropertyDescriptors(rest));\n});' + s[j + len('  };\n});'):]
open(W + '/src/data/facts.ts', 'w').write(s)
# letters=1: first letters instead of other companies' logos, for the Play Store pictures.
sub(W + '/src/components/AppIcon.tsx', 'const brand = site ? undefined',
    "const brand = site || new URLSearchParams(window.location.search).get('letters') === '1' ? undefined")
sub(W + '/src/i18n/detect.ts', 'getCalendars()[0]?.uses24hourClock ?? true', "navigator.language !== 'en-US'")
for root, _, files in os.walk(W + '/src'):
    for f in files:
        if f.endswith(('.ts', '.tsx')):
            q = os.path.join(root, f); t = open(q).read()
            android, ios = ('false', 'true') if IPHONE else ('true', 'false')
            u = t.replace("Platform.OS === 'android'", android).replace("Platform.OS !== 'android'", ios).replace("Platform.OS === 'web'", 'false')
            u = u.replace("Platform.OS === 'ios'", ios).replace("Platform.OS !== 'ios'", android)
            if u != t:
                open(q, 'w').write(u)

env = dict(os.environ, CI='1', EXPO_NO_TELEMETRY='1')
r = subprocess.run(['npx', 'expo', 'export', '--platform', 'web', '--output-dir', DIST], cwd=W, env=env, capture_output=True, text=True)
print((r.stdout + r.stderr)[-1500:] if r.returncode else f'built in {W}/{DIST}')
sys.exit(r.returncode)
