"""Bundle the PWA into one self-contained folder for any static host.

web/ imports the core from ../port/core and the data from ../data. This copies the app, the
core, the data, the stat icons and the item thumbnails into dist/web/ and rewrites those
paths, so the folder works wherever it is served (GitHub Pages, Netlify, a Claude artifact).

    python3 tools/build_web.py            # -> dist/web/
"""
import os, re, shutil, json

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
WEB, OUT = os.path.join(ROOT, 'web'), os.path.join(ROOT, 'dist', 'web')

SEARCH = ('A Dark Souls II build planner for phones: set a class and stats, equip armor, rings and weapons, '
          'and see HP, stamina, defenses and equip load. An armor optimizer ranks every helm, chest, arms and legs '
          'combination under your limits. Dark OLED theme with game item icons; also known as a DS2 build calculator.')

def rewrite_js(text, depth):
    """depth = folders below the app root (js/ = 1, js/views/ = 2)."""
    up = '../' * depth
    text = text.replace('../' * (depth + 1) + 'port/core/', up + 'core/')
    text = text.replace('../' * (depth + 1) + 'data/', up + 'data/')
    return text

def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    skip_dirs = {'Assets'}
    for dirpath, dirs, files in os.walk(WEB):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        rel = os.path.relpath(dirpath, WEB)
        for f in files:
            if f == 'README.md':
                continue
            src, dst = os.path.join(dirpath, f), os.path.join(OUT, rel, f)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if f.endswith('.js'):
                depth = 0 if rel == '.' else rel.count(os.sep) + 1
                with open(src, encoding='utf-8') as fh: text = fh.read()
                with open(dst, 'w', encoding='utf-8') as fh: fh.write(rewrite_js(text, depth))
            else:
                shutil.copy2(src, dst)
    # sw.js precaches ../port/core and ../data: point it at the bundled copies
    sw = os.path.join(OUT, 'sw.js')
    with open(sw, encoding='utf-8') as fh: text = fh.read()
    text = text.replace("'../port/core/", "'core/").replace("'../data/", "'data/")
    with open(sw, 'w', encoding='utf-8') as fh: fh.write(text)
    # search description for hosts that index it
    idx = os.path.join(OUT, 'index.html')
    with open(idx, encoding='utf-8') as fh: html = fh.read()
    if 'name="claude:search"' not in html:
        html = html.replace('</title>', f'</title>\n<meta name="claude:search" content="{SEARCH}">', 1)
    with open(idx, 'w', encoding='utf-8') as fh: fh.write(html)
    # core, data, icons
    shutil.copytree(os.path.join(ROOT, 'port', 'core'), os.path.join(OUT, 'core'))
    os.makedirs(os.path.join(OUT, 'data'))
    shutil.copy2(os.path.join(ROOT, 'data', 'ds2_data.json'), os.path.join(OUT, 'data'))
    shutil.copy2(os.path.join(ROOT, 'data', 'ds2_consumables.json'), os.path.join(OUT, 'data'))
    shutil.copy2(os.path.join(ROOT, 'data', 'ds2_damage.json'), os.path.join(OUT, 'data'))
    shutil.copy2(os.path.join(ROOT, 'data', 'ds2_frames.json'), os.path.join(OUT, 'data'))
    # only the icons the app can show: each item's thumbnail and the nine stat icons
    with open(os.path.join(ROOT, 'data', 'ds2_data.json'), encoding='utf-8') as fh: data = json.load(fh)
    prefix = {'helms': 'HQ_HD_IC_00', 'chests': 'HQ_BD_IC_00', 'arms': 'AM_IC_00', 'legs': 'HQ_LG_IC_00',
              'rings': 'AS_IC_00', 'weapons': 'HQ_WP_IC_'}
    # pack each kind's thumbnails into one sprite sheet (few requests on a phone, few files to host)
    from PIL import Image
    thumbs_in = os.path.join(WEB, 'Assets', 'Icons', 'Thumbs')
    icons_out = os.path.join(OUT, 'Assets', 'Icons')
    os.makedirs(icons_out)
    atlas = {}
    for kind, pre in prefix.items():
        ids = []
        for row in data['items'][kind]['rows'][1:]:
            if row and row[0] != 'None' and str(row[-1]) not in ids and os.path.exists(os.path.join(thumbs_in, f'{pre}{row[-1]}.webp')):
                ids.append(str(row[-1]))
        tile, cols = 112, max(1, int(len(ids) ** 0.5 + 0.999))
        rows = (len(ids) + cols - 1) // cols
        sheet = Image.new('RGBA', (cols * tile, rows * tile), (0, 0, 0, 0))
        for k, i in enumerate(ids):
            sheet.paste(Image.open(os.path.join(thumbs_in, f'{pre}{i}.webp')).convert('RGBA'), ((k % cols) * tile, (k // cols) * tile))
        name = f'atlas-{kind}.webp'
        sheet.save(os.path.join(icons_out, name), 'WEBP', quality=88, method=6)
        atlas[kind] = {'file': f'Assets/Icons/{name}', 'cols': cols, 'rows': rows, 'map': {i: k for k, i in enumerate(ids)}}
    with open(os.path.join(icons_out, 'atlas.json'), 'w', encoding='utf-8') as fh: json.dump(atlas, fh, separators=(',', ':'))
    stats_out = os.path.join(OUT, 'Assets', 'Icons', 'Stats')
    os.makedirs(stats_out)
    # every stat icon (91 small PNGs, ~370 KB): the attributes on the Build tab and the ones js/sicons.js uses
    for f in sorted(os.listdir(os.path.join(WEB, 'Assets', 'Icons', 'Stats'))):
        if f.endswith('.png'): shutil.copy2(os.path.join(WEB, 'Assets', 'Icons', 'Stats', f), stats_out)
    # the bottom-bar game icons (a tab's art)
    shutil.copytree(os.path.join(WEB, 'Assets', 'Icons', 'Nav'), os.path.join(OUT, 'Assets', 'Icons', 'Nav'))
    shutil.copy2(os.path.join(WEB, 'Assets', 'about.svg'), os.path.join(OUT, 'Assets'))
    # game menu art used as UI icons (dom.js ART, infusion chips, requirement badge, section rule)
    shutil.copytree(os.path.join(WEB, 'Assets', 'Icons', 'UI'), os.path.join(OUT, 'Assets', 'Icons', 'UI'))
    # the Android release workflow passes the release version; the app's update check reads it (js/updates.js)
    if os.environ.get('APP_VERSION'):
        with open(os.path.join(OUT, 'version.json'), 'w', encoding='utf-8') as fh: json.dump({'version': os.environ['APP_VERSION']}, fh)
    # sw.js precaches the stat icons sicons.js uses: the two lists must agree
    with open(os.path.join(WEB, 'js', 'sicons.js'), encoding='utf-8') as fh: sj = fh.read()
    files = re.findall(r":\s*'([A-Z][A-Za-z_]+)'", sj)
    armor = re.findall(r"'(\w+)'", re.search(r"new Set\(\[(.*?)\]\)", sj).group(1))
    want = set(files) | {re.search(rf"\b{k}: '(\w+)'", sj).group(1) + '_Armor' for k in armor}
    with open(os.path.join(WEB, 'sw.js'), encoding='utf-8') as fh: have = set(re.findall(r"'(\w+)'", re.search(r"STAT_ICONS = \[(.*?)\]", fh.read()).group(1)))
    if want != have: raise SystemExit(f'sw.js STAT_ICONS out of date: missing {sorted(want - have)}, extra {sorted(have - want)}')
    # report
    left = []
    for dirpath, _, files in os.walk(OUT):
        for f in files:
            if f.endswith('.js'):
                with open(os.path.join(dirpath, f), encoding='utf-8') as fh:
                    for m in re.findall(r"['\"](\.\./[^'\"]*)['\"]", fh.read()):
                        target = os.path.normpath(os.path.join(dirpath, m))
                        if not target.startswith(OUT):
                            left.append((os.path.relpath(os.path.join(dirpath, f), OUT), m))
    n = sum(len(fs) for _, _, fs in os.walk(OUT))
    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f'{n} files, {size / 1e6:.1f} MB in {os.path.relpath(OUT, ROOT)}')
    if left:
        print('paths still leaving the bundle:', left)
        raise SystemExit(1)

if __name__ == '__main__':
    main()
