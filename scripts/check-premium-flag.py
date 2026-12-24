#!/usr/bin/env python3
"""
Is Premium switched on in this app file? Reads it from the compiled code inside.

    python3 scripts/check-premium-flag.py app.aab off    a store file: must be off
    python3 scripts/check-premium-flag.py app.apk on     the Premium test build: must be on

EXPO_PUBLIC_PREMIUM_PREVIEW (src/config/billing.ts) is baked in while building. A leftover from
an earlier build once left it off in a test build; the other way around would give every
customer Premium for free. scripts/build-local.sh runs this after every build.
"""
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERMESC = Path(__file__).resolve().parent.parent / 'node_modules/react-native/sdks/hermesc/linux64-bin/hermesc'


def flag(path: str) -> bool:
    with zipfile.ZipFile(path) as z, tempfile.TemporaryDirectory() as tmp:
        name = next(n for n in z.namelist() if n.endswith('assets/index.android.bundle'))
        code, dump = Path(tmp) / 'app.hbc', Path(tmp) / 'app.txt'
        code.write_bytes(z.read(name))
        subprocess.run([HERMESC, '-b', '-dump-bytecode', '-out', dump, code], check=True, capture_output=True)
        # The value is loaded into a register right before it is stored: LoadConstTrue r5 … PutById r2, r5, 13, "PREMIUM_PREVIEW"
        loaded: dict[str, bool] = {}
        found: set[bool] = set()
        with dump.open(errors='replace') as lines:
            for line in lines:
                if m := re.match(r'\s+LoadConst(True|False)\s+(r\d+)', line):
                    loaded[m[2]] = m[1] == 'True'
                elif m := re.match(r'\s+Put\w+\s+r\d+, (r\d+), .*"PREMIUM_PREVIEW"', line):
                    if m[1] in loaded:
                        found.add(loaded[m[1]])
                elif m := re.match(r'\s+\w+\s+(r\d+)', line):
                    loaded.pop(m[1], None)
    if len(found) != 1:
        sys.exit(f'{path}: could not tell whether Premium is on')
    return found.pop()


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[2] not in ('on', 'off'):
        sys.exit(__doc__)
    on = flag(sys.argv[1])
    print(f'Premium is {"on" if on else "off"} in {Path(sys.argv[1]).name}')
    sys.exit(0 if on == (sys.argv[2] == 'on') else 1)
