#!/usr/bin/env python3
"""The letters for the widgets and the pill next to the clock: Baloo 2 and Nunito with less air above and below.

Android gives every line the full height the font asks for, and Baloo asks for 1.6 times its size: in a widget of one
row nothing else would fit. Same shapes (SIL Open Font License, see assets/fonts/OFL.txt), under a name of their own.

    python3 tools/turtle/fonts.py      → assets/fonts/TurtleRound.ttf, TurtleText.ttf    (needs fonttools)
                                       → clock-digits.ttf in the native module: only the digits
"""
import pathlib

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = pathlib.Path(__file__).resolve().parents[2]
FONTS = HERE / 'node_modules/@expo-google-fonts'
# Latin with its accents, dashes, quotes, the euro and the arrows of the screen time.
KEEP = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x202F, 0x20AC, 0x00D7, 0x25B2, 0x25BC]

for source, name, up, down in [
    ('baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf', 'TurtleRound', 0.90, 0.25),
    ('nunito/700Bold/Nunito_700Bold.ttf', 'TurtleText', 0.95, 0.24),
]:
    font = TTFont(FONTS / source)
    options = subset.Options()
    options.layout_features = ['kern', 'mark', 'mkmk', 'liga']
    options.name_IDs = ['*']
    options.notdef_outline = True
    s = subset.Subsetter(options)
    s.populate(unicodes=KEEP)
    s.subset(font)
    em = font['head'].unitsPerEm
    glyphs = font['glyf']
    highest = max((glyphs[g].yMax, g) for g in font.getGlyphOrder() if hasattr(glyphs[g], 'yMax'))
    lowest = min((glyphs[g].yMin, g) for g in font.getGlyphOrder() if hasattr(glyphs[g], 'yMin'))
    up, down = round(up * em), round(down * em)
    font['hhea'].ascent, font['hhea'].descent, font['hhea'].lineGap = up, -down, 0
    o = font['OS/2']
    o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap, o.usWinAscent, o.usWinDescent = up, -down, 0, up, down
    # Android takes the room above the first line from here; fontTools would work it out again.
    font.recalcBBoxes = False
    font['head'].yMax, font['head'].yMin = up, -down
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = name
    out = HERE / 'assets/fonts' / f'{name}.ttf'
    font.save(out)
    print(name, f'{out.stat().st_size // 1024} kB, line {(up + down) / em:.2f}, highest {highest[0] / em:.2f} ({highest[1]}), lowest {lowest[0] / em:.2f} ({lowest[1]})')

digits = TTFont(HERE / 'assets/fonts/TurtleRound.ttf')
options = subset.Options()
options.layout_features = []
options.name_IDs = ['*']
s = subset.Subsetter(options)
s.populate(text='0123456789:')
s.subset(digits)
digits.recalcBBoxes = False
digits.save(HERE / 'modules/pauseloop-native/android/src/main/assets/clock-digits.ttf')
