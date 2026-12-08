"""Square, trimmed thumbnails of the item icons for the app's list boxes.

The game art is 1:2 with blank bands whose size varies by item, so one fixed crop cuts some
pieces off. Each thumbnail is cropped to its own visible art, centred on a square with a small
margin and resized to SIZE px. Originals in web/Assets/Icons/Items are left untouched.

    python3 tools/make_thumbs.py        # writes web/Assets/Icons/Thumbs/<same name>.webp
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'web', 'Assets', 'Icons', 'Items')
DST = os.path.join(HERE, '..', 'web', 'Assets', 'Icons', 'Thumbs')
SIZE, MARGIN, ALPHA_MIN = 112, 0.06, 24

def thumb(path):
    im = Image.open(path).convert('RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > ALPHA_MIN else 0).getbbox()
    if not bb:
        return None
    art = im.crop(bb)
    side = int(max(art.size) * (1 + 2 * MARGIN)) or 1
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(art, ((side - art.width) // 2, (side - art.height) // 2))
    return sq.resize((SIZE, SIZE), Image.LANCZOS)

def main():
    os.makedirs(DST, exist_ok=True)
    n = skipped = 0
    for name in sorted(os.listdir(SRC)):
        if not name.lower().endswith('.png'):
            continue
        t = thumb(os.path.join(SRC, name))
        if t is None:
            skipped += 1
            continue
        t.save(os.path.join(DST, name[:-4] + '.webp'), 'WEBP', quality=88, method=6)
        n += 1
    print(f'{n} thumbnails, {skipped} blank icons skipped')

if __name__ == '__main__':
    main()
