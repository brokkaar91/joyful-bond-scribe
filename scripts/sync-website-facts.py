#!/usr/bin/env python3
"""
Copy the app's src/data/facts.json to website/src/data/facts.json.

The site's science page and the app's awareness library must cite the same
studies with the same wording, in English and Dutch, so the site uses the
app's file as it is. `npm run build` in website/ does this too.
"""
import pathlib
import shutil

root = pathlib.Path(__file__).resolve().parent.parent
shutil.copyfile(root / 'src/data/facts.json', root / 'website/src/data/facts.json')
print('website/src/data/facts.json updated')
