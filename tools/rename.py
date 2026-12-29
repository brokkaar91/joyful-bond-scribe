#!/usr/bin/env python3
"""Gives the app another name everywhere it is said out loud: every text in every language, the native texts, the comments.

    python3 tools/rename.py "ScreenLimit" "Turtle Mode"

The one place for the name in code is src/config/brand.ts. Not touched: the package id and links (permanent, or not ours
to change here), the website, the store texts and docs/, and src/simple/RealAppCard.tsx, which is about the other app.
"""
import json
import pathlib
import re
import sys

old, new = sys.argv[1], sys.argv[2]
ROOT = pathlib.Path(__file__).resolve().parents[1]
WORD = re.compile(rf'(?<![\w/.]){re.escape(old)}(?!\w)')
KEEP_FILES = {'src/simple/RealAppCard.tsx', 'tools/rename.py'}
# Texts about the real app next to the test app: their names stay as they are.
about_real = set(re.findall(r"tr\('((?:[^'\\]|\\.)*)'", (ROOT / 'src/simple/RealAppCard.tsx').read_text())) if (ROOT / 'src/simple/RealAppCard.tsx').exists() else set()

files = [p for folder, kinds in [('src', ('.ts', '.tsx')), ('modules/pauseloop-native', ('.kt', '.xml', '.js', '.ts')), ('plugins', ('.js',)), ('tools', ('.js', '.py', '.sh'))] for p in (ROOT / folder).rglob('*') if p.suffix in kinds and 'node_modules' not in p.parts and 'build' not in p.parts]
files += [ROOT / 'app.config.ts', ROOT / 'scripts/build-local.sh']
total = 0
for path in files:
    if str(path.relative_to(ROOT)) in KEEP_FILES or not path.exists():
        continue
    text = path.read_text()
    text, n = WORD.subn(new, text)
    if n:
        path.write_text(text)
        total += n
for path in (ROOT / 'src/i18n').glob('*.json'):
    data = json.loads(path.read_text())
    done = {}
    for key, value in data.items():
        if key in about_real:
            done[key] = value
            continue
        done[WORD.sub(new, key)] = WORD.sub(new, value) if isinstance(value, str) else value
        total += WORD.search(key) is not None
    path.write_text(json.dumps(done, ensure_ascii=False, indent=1) + '\n')
print(total, 'places')
