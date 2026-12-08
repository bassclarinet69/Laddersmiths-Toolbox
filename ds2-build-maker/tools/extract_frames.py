"""Extract per-weapon frame data from "Dark Souls 2 Framedata v2.0" into data/ds2_frames.json.

    python3 tools/extract_frames.py Dark_Souls_2_Framedata_v2.0.xlsx [data/ds2_frames.json]

Every value is the sheet's own (its cached result). Each derived cell is a formula over the
"Raw Animations (attacks)" tab: CEILING(fixed + part150 / speed150 + part151 / speed151, 1). This
re-evaluates every formula with exact fractions, checks it equals the sheet's value, and marks the
fields whose exact frame count was fractional, so rounding up could put the game one frame off
(the sheet's stated one-frame margin). The RC input window, computed from rounded values, is marked
when its exact value is fractional. Typed cells (multi-hit active strings such as "9, (23), 9") are
kept as text and never marked.
"""
import json, math, os, re, sys
from fractions import Fraction as Fr
import openpyxl
from openpyxl.utils import column_index_from_string as ci

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

MOVES = [  # tab -> (id, label, group)
    ('1hr1 (1)', '1hr1', 'R1', '1H'), ('1hr1 (2)', '1hr1b', 'R1 (2nd)', '1H'), ('1hrun', '1hrun', 'Running R1', '1H'),
    ('1hroll', '1hroll', 'Rolling R1', '1H'), ('1hr2 (1)', '1hr2', 'R2', '1H'), ('1hr2 (2)', '1hr2b', 'R2 (2nd)', '1H'),
    ('chain r1 (1)', 'chain', 'Chain R1', '1H'), ('1h guard break', '1hgb', 'Guard break', '1H'),
    ('2hr1 (1)', '2hr1', 'R1', '2H'), ('2hr1 (2)', '2hr1b', 'R1 (2nd)', '2H'), ('2hrun', '2hrun', 'Running R1', '2H'),
    ('2hroll', '2hroll', 'Rolling R1', '2H'), ('2hr2 (1)', '2hr2', 'R2', '2H'), ('2hr2 (2)', '2hr2b', 'R2 (2nd)', '2H'),
    ('2h guard break', '2hgb', 'Guard break', '2H'),
    ('psl1 (1)', 'psl1', 'L1', 'Powerstance'), ('psl1 (2)', 'psl1b', 'L1 (2nd)', 'Powerstance'), ('psl2', 'psl2', 'L2', 'Powerstance'),
    ('bs grab', 'bs', 'Backstab', 'Other'), ('shield poke (1)', 'poke', 'Shield poke', 'Other'),
    ('shield poke (2)', 'pokeb', 'Shield poke (2nd)', 'Other'), ('jump attack', 'jump', 'Jump attack', 'Other'),
]
FIELDS = [  # header -> key
    ('Startup', 'startup'), ('Startup (accel)', 'accel'), ('Last Cancel', 'lastCancel'), ('Active', 'active'),
    ('Recovery (roll)', 'recRoll'), ('Recovery (r1)', 'recR1'), ('Recovery (r2)', 'recR2'), ('Recovery (l1)', 'recL1'), ('Recovery (l2)', 'recL2'),
    ('Stun Duration (roll)', 'stunRoll'), ('Stun Duration (attk)', 'stunAttack'),
    ('Hyper Armor Start', 'haStart'), ('Hyper Armor Duration', 'haDur'), ('Super Armor Start', 'saStart'), ('Super Armor Duration', 'saDur'),
    ('Iframes Start', 'ifStart'), ('Iframes Duration', 'ifDur'), ('Poise Damage Reduction', 'poiseReduction'), ('RC Input Window', 'rcWindow'),
]
ALIASES = {'Majestic Greatsword': ['Majestic Greatsword L', 'Majestic Greatsword R']}  # one sheet row, two app weapons
# The Notes column is free text beside the table, so a note sits on whichever row was next to it.
# By its opening words: drop it (a key to the sheet's cell colours), keep it for the whole move
# (shown once above every weapon's table), or give it to every weapon of a class. Others stay on their row.
NOTE_SCOPE = [
    ('red means', None), ('green means', None), ('white means', None), ('most chain r1', None), ('The rolling attack? Why?', None),
    ('For 1-by-1 hit powerstance', 'move'), ('Some powerstance attacks', 'move'), ('Backstab grabs all', 'move'),
    ('The iframe columns', 'move'), ('Hilt backstabs', 'move'), ('While there are params', 'move'),
    ('Jumping attacks knock down', 'move'), ('This means jumping attacks', 'move'), ('Not all halberds', 'move'),
    ('1h curved swords parry', 'class'), ('1h fist weapons parry', 'class'), ('1h hammer runnings', 'class'),
    ('Other fists can', 'class'), ('Again, the roll cancel', 'class'),
    ('Chaos Rapier, Espada Ropera and Rapier', 'named'),
]
NAMED = {'Chaos Rapier, Espada Ropera and Rapier': ['Chaos Rapier', 'Espada Ropera', 'Rapier']}   # notes that list their weapons
def note_scope(text):
    return next((sc for pre, sc in NOTE_SCOPE if text.startswith(pre)), 'row')

RAW_TAB, HA_TAB = 'Raw Animations (attacks)', 'Hyper Armor Multipliers'


def split_top(s):
    out, d, cur, q = [], 0, '', False
    for ch in s:
        if ch == '"': q = not q
        if not q:
            if ch == '(': d += 1
            elif ch == ')': d -= 1
            elif ch == ',' and d == 0: out.append(cur); cur = ''; continue
        cur += ch
    out.append(cur)
    return out


def lazy_if(s):
    """IF(c, a, b) -> ((a) if (c) else (b)), so only the taken branch is evaluated."""
    i = s.find('IF(')
    while i != -1:
        if i > 0 and (s[i - 1].isalnum() or s[i - 1] == '_'):
            i = s.find('IF(', i + 1); continue
        j, d, q = i + 3, 1, False
        while d:
            c = s[j]
            if c == '"': q = not q
            elif not q and c == '(': d += 1
            elif not q and c == ')': d -= 1
            j += 1
        args = [lazy_if(a) for a in split_top(s[i + 3:j - 1])]
        if len(args) == 2: args.append('""')
        rep = '((' + args[1] + ') if (' + args[0] + ') else (' + args[2] + '))'
        s = s[:i] + rep + s[j:]
        i = s.find('IF(', i + len(rep))
    return s


def translate(fx):
    s = fx[1:]
    s = re.sub(r"(?<!')\$?\b([A-Z]{1,2})\$?(\d+)\b(?!:)", r"C('\1')", s)
    s = re.sub(r"VLOOKUP\(C\('(\w+)'\), '" + re.escape(RAW_TAB).replace("\\ ", " ") + r"'!\$1:\$\d+, (\d+), false\)", r"RAW(C('\1'),\2)", s)
    s = re.sub(r"VLOOKUP\(C\('(\w+)'\), '" + HA_TAB + r"'!\$1:\$\d+, (\d+), false\)", r"HAM(C('\1'),\2)", s)
    s = s.replace('<>', '!=')
    s = re.sub(r"(?<![<>!=])=(?!=)", "==", s)
    s = s.replace('CEILING(', 'CEIL(').replace('CONCATENATE(', 'CAT(').replace('false', 'False').replace('true', 'True')
    return lazy_if(s)


def frac(x):
    return Fr(str(x)) if isinstance(x, (int, float)) and not isinstance(x, bool) else x


def main():
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'data', 'ds2_frames.json')
    wf = openpyxl.load_workbook(src, read_only=True)
    wv = openpyxl.load_workbook(src, read_only=True, data_only=True)
    raw, ham = {}, {}
    for r in wv[RAW_TAB].iter_rows(min_row=3, values_only=True):
        if r[0]: raw.setdefault(r[0], list(r))          # VLOOKUP takes the first match
    for r in wv[HA_TAB].iter_rows(values_only=True):
        if r[0] is not None: ham.setdefault(r[0], list(r))
    with open(os.path.join(ROOT, 'data', 'ds2_data.json'), encoding='utf-8') as fh:
        app = json.load(fh)
    app_weapons = {row[0] for row in app['items']['weapons']['rows']}

    weapons, unmatched, checked, marked = {}, set(), 0, 0
    move_notes, class_notes, named_notes, wclass, seen = {}, [], [], {}, set()
    for tab, mid, label, group in MOVES:
        F = list(wf[tab].iter_rows(values_only=True)); V = list(wv[tab].iter_rows(values_only=True))
        hdr = F[0]; col = {h: i for i, h in enumerate(hdr) if h}
        for ri in range(1, len(F)):
            f, v = F[ri], V[ri]
            if not f or not f[0]: continue
            name = str(v[0]).strip()
            base, variant = name, None
            if base not in app_weapons and base not in ALIASES:
                m = re.match(r'^(.*) \(([^()]+)\)$', name)
                if m and (m.group(1) in app_weapons or m.group(1) in ALIASES): base, variant = m.group(1), m.group(2)
                else: unmatched.add(name); continue
            if variant == 'Either Hand': variant = None          # the same in either hand: no variant
            # A weapon listed twice on a tab with no suffix: on an R2 tab the second row is its unique L2
            # ("weapons with unique l2s have a second entry under r2"; Watcher Greatsword lacks the "(l2)").
            # On a second-hit tab there is no L2 follow-up to be, so the copy is left out.
            if (tab, name) in seen:
                if tab.endswith('r2 (1)') and variant is None and (tab, name + ' (l2)') not in seen: variant = 'l2'
                else: print(f'  duplicate row left out: {tab} | {name}'); continue
            seen.add((tab, name))

            C = lambda L: frac(v[ci(L) - 1]) if ci(L) - 1 < len(v) else None
            def RAW(a, k):
                x = raw[a][k - 1]; return frac(x) if x is not None else Fr(0)
            def HAM(a, k):
                r = ham.get(a); x = r[k - 1] if r else None
                return frac(x) if x is not None else Fr(0)
            trace = []
            def CEIL(x, sig=1):
                if isinstance(x, str): return x
                trace.append(x); return math.ceil(x)
            env = {'C': C, 'RAW': RAW, 'HAM': HAM, 'CEIL': CEIL, 'OR': lambda *a: any(a), 'AND': lambda *a: all(a),
                   'CAT': lambda *a: ''.join(str(x) for x in a)}
            vals, approx, exact = {}, [], {}
            for h, key in FIELDS:
                if h not in col: continue
                i = col[h]; fx, val = f[i], v[i]
                if val is None or val == '' or val == '-' or (isinstance(val, str) and val.startswith('#')): continue  # sheet errors
                if isinstance(val, float) and val.is_integer(): val = int(val)
                vals[key] = val
                if isinstance(fx, str) and fx.startswith('=') and ('Raw Animations' in fx or 'CEILING(' in fx):
                    trace.clear()
                    try:
                        res = eval(translate(fx), env)
                    except KeyError:
                        continue
                    except TypeError as e:   # a speed given as text ('N/A'): report, keep the sheet's value
                        print(f'  not re-evaluated: {tab} | {name} | {h} = {val!r} ({e})'); continue
                    if not isinstance(res, str):
                        if frac(val) != res:
                            raise SystemExit(f'{tab} {name} {h}: sheet {val} != recomputed {res}')
                        checked += 1
                        exact[key] = trace[-1] if len(trace) == 1 else None
                        if any(t.denominator != 1 for t in trace): approx.append(key)
            # RC window = (last cancel - 1) - (startup - startup accel), from rounded values
            if 'rcWindow' in vals and isinstance(vals['rcWindow'], int):
                e, s, d = exact.get('lastCancel'), exact.get('startup'), exact.get('accel')
                if None not in (e, s, d) and ((e - 1) - (s - d)).denominator != 1: approx.append('rcWindow')
            marked += len(approx)
            entry = {'move': mid}
            if variant: entry['variant'] = variant
            entry['f'] = vals
            if approx: entry['approx'] = approx
            note = v[col['Notes']] if 'Notes' in col and col['Notes'] < len(v) else None
            note = str(note).strip() if note else ''
            sc = note_scope(note) if note else None
            if sc == 'row': entry['notes'] = note
            elif sc == 'move': move_notes.setdefault(mid, []).append(note)
            elif sc == 'class': class_notes.append((mid, v[1], note))
            elif sc == 'named': named_notes.append((mid, note))
            wclass[name] = v[1]
            for b in ALIASES.get(base, [base]):
                wd = weapons.setdefault(b, {'cls': str(v[1]).strip(), 'moves': []})
                wd['moves'].append(entry)

    for mid, cls, note in class_notes:          # every weapon of that class, each variant row of the move
        for name, c in wclass.items():
            if c != cls: continue
            base = name if name in weapons else re.sub(r' \([^()]+\)$', '', name)
            for b in ALIASES.get(base, [base]):
                for e in weapons.get(b, {}).get('moves', []):
                    if e['move'] == mid and note not in e.get('notes', ''):
                        e['notes'] = (e['notes'] + '\n' if e.get('notes') else '') + note
    for mid, note in named_notes:
        names = next(v for k, v in NAMED.items() if note.startswith(k))
        for b in names:
            for e in weapons.get(b, {}).get('moves', []):
                if e['move'] == mid and note not in e.get('notes', ''):
                    e['notes'] = (e['notes'] + '\n' if e.get('notes') else '') + note
    data = {
        'format': 'laddersmith-ds2-frames', 'version': 2,
        'source': 'Dark Souls 2 Framedata v2.0 (frames at 60 fps; the sheet rounds fractional frame counts up)',
        'moves': [{'id': mid, 'label': label, 'group': group, **({'notes': move_notes[mid]} if mid in move_notes else {})}
                  for _, mid, label, group in MOVES],
        'fields': [{'key': k, 'label': h} for h, k in FIELDS],
        'weapons': weapons,
    }
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(weapons)} weapons, {sum(len(w["moves"]) for w in weapons.values())} moves; '
          f'{checked} formula cells re-evaluated and equal to the sheet; {marked} values marked ±1 -> {out}')
    missing = sorted(app_weapons - set(weapons) - {'None'})
    print('sheet rows with no app weapon:', sorted(unmatched))
    print(f'app weapons with no frame data ({len(missing)}):', missing)


if __name__ == '__main__':
    main()
