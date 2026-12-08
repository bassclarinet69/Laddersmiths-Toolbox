"""Compare the program's weapon weights and requirements with darksouls2.wiki.gg, and list
weapons whose stat-bonus/defense columns are set, with the wiki's notes on them.
    python3 audit/wiki_weapons.py WIKI_JSON"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, 'data', 'ds2_data.json'))); W = json.load(open(sys.argv[1]))
ALIAS = {'Majestic Greatsword L': 'Majestic Greatsword', 'Majestic Greatsword R': 'Majestic Greatsword',
         "Santier's Spear (Broken)": "Santier's Spear", "Santier's Spear (Unbroken)": "Santier's Spear"}
def field(t, n):
    m = re.search(r'\|\s*' + re.escape(n) + r'\s*=\s*([^\n|}]*)', t); return m.group(1).strip() if m else None
def num(s):
    m = re.match(r'\s*(-?[\d.]+)', s or ''); return float(m.group(1)) if m else None
cols = D['items']['weapons']['columns']; bad, special, n = [], [], 0
for r in D['items']['weapons']['rows'][1:]:
    name = str(r[0]); key = ALIAS.get(name, name); w = W.get(key) or {}
    if name == 'None': continue
    t = w.get('text')
    if not t: bad.append(f'{name}: no wiki page'); continue
    n += 1; issues = []
    for c, f in [(15, 'Weight'), (3, 'Strength Requirements'), (4, 'Dexterity Requirements'),
                 (5, 'Intelligence Requirements'), (6, 'Faith Requirements')]:
        v = num(field(t, f)); v = 0.0 if v is None and c != 15 else v
        if v is None or abs(r[c] - v) > 0.01: issues.append(f'{f}: data {r[c]} wiki {field(t, f)}')
    if issues: bad.append(f'{name}: ' + '; '.join(issues))
    nz = {cols[c]: r[c] for c in list(range(7, 15)) + list(range(16, 22)) if r[c]}
    nz.update({cols[c]: r[c] for c in range(22, 28) if r[c] != 1})
    if nz:
        notes = [l.strip('* ') for l in t.split('\n') if l.startswith('*') and re.search(
            r'(?i)defen|resist|absor|reduc|increas|boost|\+\d', l) and not re.search(r'(?i)bonfire|treasure|drop', l)]
        special.append(f'{name}: {nz}\n    wiki: ' + ' | '.join(notes[:3]))
print(f'checked {n} weapons; {len(bad)} weight/requirement differences')
print('\n'.join(bad)); print(f'\n{len(special)} weapons with stat/defense/multiplier columns set:'); print('\n'.join(special))
