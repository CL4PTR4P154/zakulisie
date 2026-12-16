"""Build the small geometric Cyrillic display font for the three top-level headings.

Run with Python and fonttools. The outlines are original, with the
angular Л and broad capitals drawn to match the supplied visual direction.
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

CAP = 700
WEIGHT = 116
glyphs = {}
metrics = {}
cmap = {}


def add(name, width, *outlines):
    pen = TTGlyphPen(None)
    for outline in outlines:
        pen.moveTo(outline[0])
        for item in outline[1:]:
            if isinstance(item[0], tuple):
                pen.qCurveTo(*item)
            else:
                pen.lineTo(item)
        pen.closePath()
    glyph = glyphs[name] = pen.glyph()
    metrics[name] = (width, min((pt[0] for pt in glyph.coordinates), default=0) if outlines else 0)
    if len(name) == 1:
        cmap[ord(name)] = name


def rect(x, y, w, h):
    return [(x,y), (x+w,y), (x+w,y+h), (x,y+h)]


def oval(x, y, w, h, hole=False):
    a, b = round(x+w/2), round(y+h/2)
    if hole:
        return [(a,y), ((x,y),(x,b)), ((x,y+h),(a,y+h)),
                ((x+w,y+h),(x+w,b)), ((x+w,y),(a,y))]
    return [(a,y), ((x+w,y),(x+w,b)), ((x+w,y+h),(a,y+h)),
            ((x,y+h),(x,b)), ((x,y),(a,y))]


add('.notdef', 600)
add(' ', 310)
add('А', 732, [(25,0),(311,700),(421,700),(707,0),(578,0),(514,164),
              (218,164),(154,0)], [(260,269),(472,269),(366,536)])
add('Е', 587, [(67,0),(539,0),(539,108),(183,108),(183,303),(504,303),
              (504,411),(183,411),(183,592),(535,592),(535,700),(67,700)])
add('И', 730, [(67,0),(180,0),(547,510),(547,0),(663,0),(663,700),
              (550,700),(183,191),(183,700),(67,700)])
add('Й', 730, [(67,0),(180,0),(547,510),(547,0),(663,0),(663,700),
              (550,700),(183,191),(183,700),(67,700)],
    [(218,894),(309,894),((309,818),(365,818)),((421,818),(421,894)),
     (512,894),((512,740),(365,740)),((218,740),(218,894))])
add('К', 646, [(67,0),(183,0),(183,307),(271,307),(519,0),(670,0),
              (367,367),(633,700),(491,700),(255,416),(183,416),(183,700),(67,700)])
add('Л', 723, [(25,0),(303,700),(420,700),(698,0),(568,0),(361,532),(155,0)])
add('М', 846, [(67,0),(183,0),(183,489),(396,166),(449,166),(663,489),
              (663,0),(779,0),(779,700),(669,700),(423,331),(177,700),(67,700)])
add('Н', 727, [(67,0),(183,0),(183,302),(544,302),(544,0),(660,0),
              (660,700),(544,700),(544,411),(183,411),(183,700),(67,700)])
add('О', 786, oval(33,-10,720,720), oval(153,101,480,498,True))
add('П', 722, [(67,0),(183,0),(183,590),(539,590),(539,0),(655,0),(655,700),(67,700)])
add('Р', 656, [(67,0),(183,0),(183,251),(382,251),((620,251),(620,475)),
              ((620,700),(382,700)),(67,700)],
    [(183,360),(183,591),(369,591),((503,591),(503,475)),((503,360),(369,360))])
add('С', 735, [(666,107),((565,-10),(390,-10)),((33,-10),(33,350)),
              ((33,710),(390,710)),((560,710),(668,596)),(581,517),
              ((505,599),(390,599)),((153,599),(153,350)),((153,101),(391,101)),
              ((512,101),(586,185))])
add('Т', 644, [(264,0),(380,0),(380,591),(619,591),(619,700),(25,700),
              (25,591),(264,591)])
add('Ц', 757, [(67,0),(621,0),(621,-147),(731,-147),(731,109),(651,109),(651,700),
              (535,700),(535,109),(183,109),(183,700),(67,700)])
add('Ы', 872, [(67,0),(337,0),((577,0),(577,226)),((577,453),(337,453)),
              (183,453),(183,700),(67,700)],
    [(183,109),(183,344),(326,344),((459,344),(459,226)),((459,109),(326,109))],
    rect(688,0,WEIGHT,CAP))

font = FontBuilder(1000, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=940, descent=-180)
font.setupNameTable({'familyName':'Backstage Section', 'styleName':'Bold',
                     'fullName':'Backstage Section Bold','psName':'BackstageSection-Bold',
                     'version':'Version 1.0'})
font.setupOS2(sTypoAscender=940, sTypoDescender=-180, usWinAscent=940,
              usWinDescent=180, sCapHeight=CAP, usWeightClass=700, fsSelection=0x20)
font.setupPost(keepGlyphNames=False)
font.font["head"].macStyle = 1
font.save(Path(__file__).resolve().parents[1] / 'public/assets/backstage-section.ttf')
