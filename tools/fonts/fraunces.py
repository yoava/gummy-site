"""Build src/fonts/fraunces-gummy.woff2 from the pinned @fontsource-variable/fraunces package (ADR-007).

Run from the repo root after `npm ci`:
  uv run --no-project --python 3.13 --with 'fonttools[woff]==4.60.1' python tools/fonts/fraunces.py

Keeps opsz and the weights the site uses, fixes SOFT at 100 and WONK at the font's own default (1),
and keeps Latin-1 plus common punctuation. The name table keeps the copyright and license (OFL 1.1).
"""

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2"
OUT = "src/fonts/fraunces-gummy.woff2"
CHARS = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x100),
    *(0x131, 0x152, 0x153, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E),
    *(0x2022, 0x2026, 0x20AC, 0x2122, 0x2190, 0x2192, 0x2212),
]

font = TTFont(SRC, recalcTimestamp=False)
font = instancer.instantiateVariableFont(font, {"SOFT": 100, "WONK": 1, "wght": (400, 650)})
options = subset.Options()
options.layout_features = ["*"]
options.name_IDs = ["*"]
options.notdef_outline = True
options.hinting = False
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=CHARS)
subsetter.subset(font)
font.flavor = "woff2"
font.save(OUT)
print(OUT)
