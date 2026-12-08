"""App icon from assets/ladder-miniature.png (the DS2 Ladder Miniature item icon). The opening
screen picture is assets/launch-cover.png, shown by the app itself as web/launch.webp.

    python3 tools/make_icons.py              # writes assets/*.png, then run `npm run icons`
    python3 tools/make_icons.py --mipmaps    # after `npm run icons`: sharp launcher layers

Adaptive icon: black with a dim warm glow behind the art, art 54% of the 108dp layer tall, so it
stays inside the 66dp safe circle on every launcher shape. assets/icon-*.png hold the visible
72dp area (capacitor-assets insets them by 16.7%). capacitor-assets writes the layers at 192 px for
xxxhdpi, which the launcher stretches to 288 px; --mipmaps rewrites them at the exact size per density.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(HERE)
ASSETS = os.path.join(APP, 'assets'); RES = os.path.join(APP, 'android', 'app', 'src', 'main', 'res')
ART_FRAC, GLOW = 0.54, (60, 30, 10)
art = Image.open(os.path.join(ASSETS, 'ladder-miniature.png')).convert('RGBA')
art = art.crop(art.getchannel('A').getbbox())

def background(n, r=0.42, drop=0.04):
    g = Image.new('L', (n, n), 0); R = int(n * r); cy = n // 2 + int(n * drop)
    ImageDraw.Draw(g).ellipse((n // 2 - R, cy - R, n // 2 + R, cy + R), fill=255)
    g = g.filter(ImageFilter.GaussianBlur(n * 0.12))
    bg = Image.new('RGBA', (n, n), (0, 0, 0, 255)); bg.paste(Image.new('RGBA', (n, n), GLOW + (255,)), (0, 0), g); return bg

def foreground(n, frac):
    out = Image.new('RGBA', (n, n), (0, 0, 0, 0)); h = int(n * frac); w = int(art.width * h / art.height)
    out.alpha_composite(art.resize((w, h), Image.LANCZOS), ((n - w) // 2, (n - h) // 2)); return out

def visible(n):
    """(foreground, background) of the middle 72dp of the 108dp layer, n px square."""
    L = n * 3 // 2; c0 = (L - n) // 2
    return foreground(L, ART_FRAC).crop((c0, c0, c0 + n, c0 + n)), background(L).crop((c0, c0, c0 + n, c0 + n))

if '--mipmaps' in sys.argv:
    for d, px in {'mdpi': 72, 'hdpi': 108, 'xhdpi': 144, 'xxhdpi': 216, 'xxxhdpi': 288}.items():
        fg, bg = visible(px)
        fg.save(os.path.join(RES, f'mipmap-{d}', 'ic_launcher_foreground.png'))
        bg.save(os.path.join(RES, f'mipmap-{d}', 'ic_launcher_background.png'))
else:
    fg, bg = visible(1024)
    fg.save(os.path.join(ASSETS, 'icon-foreground.png')); bg.save(os.path.join(ASSETS, 'icon-background.png'))
    full = bg.copy(); full.alpha_composite(fg); full.save(os.path.join(ASSETS, 'icon-only.png'))
    # system launch screen: the icon on black, as Android 12+ shows it; then the app's own opening
    # screen shows assets/launch-cover.png (web/launch.webp), so it isn't repeated in every density here
    S = 2732; sp = background(S, r=0.16, drop=0); sp.alpha_composite(foreground(S, 0.24))
    for n in ('splash.png', 'splash-dark.png'): sp.convert('RGB').save(os.path.join(ASSETS, n))
