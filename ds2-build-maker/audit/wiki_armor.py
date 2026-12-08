"""Compare the program's armor data with darksouls2.wiki.gg.

    python3 audit/wiki_armor.py WIKI_JSON > audit/armor_vs_wiki.txt

WIKI_JSON = {title: {page, text}} fetched from the wiki API (see audit/fetch_wiki.py).
Checks, per armor piece: +0 defenses (strike..curse), max-level defenses (wiki table at
the program's upgrade level vs base + level x per-level, and vs the optimizer table),
poise, weight, requirements, and upgrade cap. Only differences are printed."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, 'data', 'ds2_data.json')))
W = json.load(open(sys.argv[1]))
DEF = ['Strike', 'Slash', 'Thrust', 'Magic', 'Fire', 'Lightning', 'Dark', 'Poison', 'Bleed', 'Petrify', 'Curse']

def field(text, name):
    m = re.search(r'\|\s*' + re.escape(name) + r'\s*=\s*([^\n|}]*)', text)
    return m.group(1).strip() if m else None

def num(s):
    try: return float(s)
    except (TypeError, ValueError): return None

def table(text):
    """{level: {Strike: v, ...}} from the Armor upgrade table template."""
    m = re.search(r'\{\{Armor upgrade table \+?(\d+)', text)
    out = {}
    for lvl in range(0, 11):
        row = {d: num(field(text, f'{d} Reduction{lvl}')) for d in DEF}
        if all(v is not None for v in row.values()): out[lvl] = row
    return (int(m.group(1)) if m else None), out

def close(a, b, tol=0.51): return a is not None and b is not None and abs(a - b) <= tol

report, checked = [], 0
for part in ['helms', 'chests', 'arms', 'legs']:
    rows = D['items'][part]['rows']; opt = D['optimizer_tables'][part]['rows']
    for k, r in enumerate(rows):
        if k == 0 or r[0] in (None, 'None'): continue
        name = str(r[0]); w = W.get(name)
        if not w or not w['text']: report.append(f'{part} {k} {name}: no wiki page'); continue
        t = w['text']; checked += 1
        cap, tab = table(t); lvl = r[20]
        issues = []
        if 0 not in tab: issues.append('wiki has no upgrade table values')
        else:
            for i, d in enumerate(DEF):
                if not close(r[21 + i], tab[0][d], 0.01): issues.append(f'+0 {d}: data {r[21+i]} wiki {tab[0][d]}')
            if lvl and lvl in tab:
                for i, d in enumerate(DEF):
                    calc = r[21 + i] + lvl * r[32 + i]
                    if not close(calc, tab[lvl][d]): issues.append(f'+{lvl} {d}: data {calc:g} wiki {tab[lvl][d]:g}')
                for i, d in enumerate(DEF[:9]):
                    o = opt[k][9 + i]
                    if not close(o, tab[lvl][d]): issues.append(f'optimizer +{lvl} {d}: {o} wiki {tab[lvl][d]:g}')
            elif lvl: issues.append(f'wiki table has no +{lvl} row (wiki cap {cap})')
        if cap is not None and cap != lvl: issues.append(f'upgrade cap: data +{lvl} wiki +{cap}')
        for col, f in [(44, 'Poise'), (45, 'Weight'), (46, 'Strength Requirements'), (47, 'Dexterity Requirements'),
                       (48, 'Intelligence Requirements'), (49, 'Faith Requirements')]:
            v = num(field(t, f))
            if v is None: issues.append(f'{f}: wiki blank (data {r[col]})')
            elif not close(r[col], v, 0.01): issues.append(f'{f}: data {r[col]} wiki {v:g}')
        sc = field(t, 'Scaling'); m = re.search(r'(\d+)%', sc or '')
        if m and abs(r[43] * 100 - int(m.group(1))) > 1: issues.append(f'Scaling: data {r[43]} wiki {sc}')
        if issues: report.append(f'{part} {k} {name}' + (f' (wiki page {w["page"]})' if w['page'] != name else '') + ':\n    ' + '\n    '.join(issues))
print(f'checked {checked} armor pieces against the wiki; {len(report)} with differences\n')
print('\n'.join(report))
