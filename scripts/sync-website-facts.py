#!/usr/bin/env python3
"""
Generate website/src/data/facts.json from the app's src/data/facts.json.

The site's "science" page and the app's awareness library must cite the same
studies with the same wording, so the site's copy is derived rather than
retyped. Run this after editing the app's facts, and commit the result.
"""
import json
import pathlib

BADGES = {
    'strong': 'Strong · randomised trial',
    'study': 'Study · association',
    'early': 'Early · small study',
}

THEMES = {
    'scroll': 'Scrolling & habit',
    'ai': 'AI & your thinking',
    'sleep': 'Sleep',
    'mood': 'Mood & body',
    'attention': 'Attention',
    'time': 'Time',
}

root = pathlib.Path(__file__).resolve().parent.parent
source = json.loads((root / 'src/data/facts.json').read_text())

out = [
    {
        'theme': THEMES[fact['theme']],
        'text': fact['text'],
        'source': fact['source'],
        'year': fact['year'],
        'badge': BADGES[fact['badge']],
        'url': fact['url'],
    }
    for fact in source
]

target = root / 'website/src/data/facts.json'
target.write_text(json.dumps(out, indent=2, ensure_ascii=False) + '\n')
print(f'Wrote {len(out)} facts to {target.relative_to(root)}')
