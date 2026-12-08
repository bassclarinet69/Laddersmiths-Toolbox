"""Side-by-side of each ring's modelled values and the wiki's effect text (read by hand).
    python3 audit/wiki_rings.py WIKI_JSON > audit/rings_vs_wiki.txt
Note: values equal to 1 are hidden as neutral multipliers, which also hides a spell_slots of 1."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, 'data', 'ds2_data.json'))); W = json.load(open(sys.argv[1]))
R = D['items']['rings']; cols = R['columns']
for r in R['rows'][1:]:
    name = str(r[0]); base = re.sub(r'\+\d$', '', name)
    pn = next((n for n in (name, base) if (W.get(n) or {}).get('text')), None); t = W[pn]['text'] if pn else ''
    lvl = re.search(r'\+(\d)$', name); tag = f'+{lvl.group(1)}_' if lvl else '+0_'
    def g(field):
        for key in (tag + field, field):
            m = re.search(r'\|\s*' + re.escape(key) + r'\s*=\s*([^\n|}]*)', t)
            if m and m.group(1).strip() and not m.group(1).strip().startswith(('Effect of', 'Weight of')): return m.group(1).strip()
    nz = {cols[c]: r[c] for c in range(5, 43) if c != 16 and r[c] not in (0, 1, '-', '', None)}
    print(f'{name} | data: {nz} | weight {r[16]} (wiki {g("Weight")})\n   wiki({pn}): {g("Effect")}')
