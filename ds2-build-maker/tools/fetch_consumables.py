"""Build data/ds2_consumables.json from darksouls2.wiki.gg.

Only items that can go on the item hotbar are kept (NOT_HOTBAR lists the rest).

Source: the wiki's "Consumables" page (its item tables, grouped by section) plus the
"Soul Items" category (soul items are consumed for souls). Each entry: name, group, use.

    python3 tools/fetch_consumables.py
"""
import json, os, re, ssl, urllib.parse, urllib.request
from datetime import date

API = 'https://darksouls2.wiki.gg/api.php'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'ds2_consumables.json')

def api(**params):
    params['format'] = 'json'
    req = urllib.request.Request(API + '?' + urllib.parse.urlencode(params), headers={'User-Agent': 'ds2-build-tool'})
    cafile = os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE')
    with urllib.request.urlopen(req, timeout=30, context=ssl.create_default_context(cafile=cafile)) as r:
        return json.load(r)

def clean(t):
    t = re.sub(r'<ref.*?</ref>|<ref[^>]*/>', '', t, flags=re.S)
    t = re.sub(r'\[\[File:[^\]]*\]\]', '', t)
    t = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r"'''?|<br\s*/?>|<[^>]+>|\{\{[^}]*\}\}", ' ', t)
    t = re.sub(r'^\s*[*:]+\s*', '', t, flags=re.M)
    lines = [re.sub(r'\s+', ' ', l).strip(' .') for l in t.split('\n')]
    return '. '.join(l for l in lines if l)

def parse_tables(w):
    """Rows of the page's wikitables: the first cell links the item, the second says what it does."""
    section, sub, out = '', '', []
    for block in re.split(r'\n\|-', w):
        cells = re.split(r'\n\|(?!\+|\})', '\n' + block.split('|}')[0])[1:]
        if len(cells) >= 2:
            first = cells[0].split('|', 1)[1] if re.match(r'\s*style=', cells[0]) else cells[0]
            links = re.findall(r'\[\[(?!File:)([^\]|]+)(?:\|([^\]]*))?\]\]', first)
            if links:
                out.append({'name': clean(links[-1][1] or links[-1][0]), 'group': sub or section, 'use': clean(cells[1])[:240]})
        # headings after this row's table apply to the next rows
        for m in re.finditer(r'^(==+)\s*(.*?)\s*\1\s*$', block, re.M):
            name = clean(m.group(2))
            if len(m.group(1)) == 2: section, sub = name, ''
            else: sub = name
    return out

# Items that can't be put on the item hotbar and used from it: they're handed to an NPC, offered to a
# covenant, burned at a bonfire or used through an interaction prompt. Soapstones and red eye orbs are left
# out too (multiplayer-only, not part of a build's loadout).
NOT_HOTBAR = {
    'Estus Flask Shard', 'Sublime Bone Dust', 'Bonfire Ascetic', 'Fragrant Branch of Yore', "Pharros' Lockstone",
    'Smelter Wedge', 'Petrified Something', 'Rubbish', 'Soul Vessel',
    'Awestone', 'Dragon Scale', 'Petrified Egg', 'Rat Tail', 'Sunlight Medal',
    'White Sign Soapstone', 'Red Sign Soapstone', 'Small White Sign Soapstone', 'Cracked Red Eye Orb', 'Crushed Eye Orb',
}

def main():
    w = api(action='parse', page='Consumables', prop='wikitext', redirects=1)['parse']['wikitext']['*']
    items = parse_tables(w)
    souls = api(action='query', list='categorymembers', cmtitle='Category:Soul Items', cmlimit=500, cmtype='page')['query']['categorymembers']
    # the category also holds its own index page and the Soul of a Giant (a key item for the Memories)
    skip = {'Soul Items', 'Soul of a Giant'}
    generic = re.compile(r'^(Fading Soul|(Large )?Soul of an? (Lost Undead|Nameless Soldier|Proud Knight|Brave Warrior|Hero|Great Hero))$')
    for s in sorted(x['title'] for x in souls if x['title'] not in skip):
        items.append({'name': s, 'group': 'Soul Items',
                      'use': 'Consumed for souls' if generic.match(s) else 'Boss soul: consumed for souls, or traded to Straid or Ornifex'})
    seen, res = set(), []
    for o in items:
        if o['name'] and o['name'] not in seen and o['name'] not in NOT_HOTBAR:
            seen.add(o['name']); res.append(o)
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump({'source': 'https://darksouls2.wiki.gg/wiki/Consumables and Category:Soul Items', 'fetched': date.today().isoformat(), 'items': res},
                  fh, indent=1, ensure_ascii=False)
    print(len(res), 'consumables ->', os.path.relpath(OUT))

if __name__ == '__main__':
    main()
