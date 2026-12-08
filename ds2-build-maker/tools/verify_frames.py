"""Independent check of data/ds2_frames.json against the framedata sheet: every cell of every row, and every
app entry traced back to a row.   python3 tools/verify_frames.py Dark_Souls_2_Framedata_v2.0.xlsx [data/ds2_frames.json]"""
import json, sys, re, openpyxl
d = json.load(open(sys.argv[2] if len(sys.argv) > 2 else __import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'data', 'ds2_frames.json'))); wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
TABS = {'1hr1 (1)':'1hr1','1hr1 (2)':'1hr1b','1hrun':'1hrun','1hroll':'1hroll','1hr2 (1)':'1hr2','1hr2 (2)':'1hr2b','chain r1 (1)':'chain',
 '1h guard break':'1hgb','2hr1 (1)':'2hr1','2hr1 (2)':'2hr1b','2hrun':'2hrun','2hroll':'2hroll','2hr2 (1)':'2hr2','2hr2 (2)':'2hr2b',
 '2h guard break':'2hgb','psl1 (1)':'psl1','psl1 (2)':'psl1b','psl2':'psl2','bs grab':'bs','shield poke (1)':'poke','shield poke (2)':'pokeb','jump attack':'jump'}
F = {f['label']: f['key'] for f in d['fields']}
used = set(); bad = 0; n = 0
names = set(d['weapons'])
for tab, mid in TABS.items():
    rows = list(wb[tab].iter_rows(values_only=True)); hdr = rows[0]; seen = set()
    for r in rows[1:]:
        if not r or not r[0]: continue
        nm = str(r[0]).strip(); m = re.match(r'^(.*) \(([^()]+)\)$', nm)
        if nm in names: targets, var = [nm], None
        elif nm == 'Majestic Greatsword': targets, var = ['Majestic Greatsword L', 'Majestic Greatsword R'], None
        elif m: targets = [m.group(1)] if m.group(1) in names else ['Majestic Greatsword L', 'Majestic Greatsword R']; var = None if m.group(2) == 'Either Hand' else m.group(2)
        else: print('NO TARGET', tab, nm); bad += 1; continue
        if nm in seen:
            if tab == '2hr2 (1)': var = 'l2'
            else: print('skip dup', tab, nm); continue
        seen.add(nm)
        for t in targets:
            es = [i for i, e in enumerate(d['weapons'][t]['moves']) if e['move'] == mid and e.get('variant') == var]
            if len(es) != 1: print('ENTRY COUNT', tab, nm, t, len(es)); bad += 1; continue
            used.add((t, es[0])); e = d['weapons'][t]['moves'][es[0]]
            for i, hname in enumerate(hdr):
                if hname not in F: continue
                sv = r[i] if i < len(r) else None
                if sv in (None, '', '-') or (isinstance(sv, str) and sv.startswith('#')): sv = None
                if isinstance(sv, float) and sv.is_integer(): sv = int(sv)
                n += 1
                if e['f'].get(F[hname]) != sv: print('DIFF', tab, nm, t, hname, sv, e['f'].get(F[hname])); bad += 1
            for k in e.get('approx', []):
                if not isinstance(e['f'].get(k), int): print('APPROX ON NON-INT', t, mid, k); bad += 1
total = sum(len(w['moves']) for w in d['weapons'].values())
print(f'{n} sheet cells compared, {bad} problems; {len(used)}/{total} app entries traced to a sheet row')
# Majestic L vs R: shared rows equal, R2 rows differ
L, R = (d['weapons'][f'Majestic Greatsword {s}']['moves'] for s in 'LR')
print('Majestic differing moves:', [a['move'] for a, b in zip(L, R) if a != b])
