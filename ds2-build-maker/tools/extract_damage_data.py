"""Extract the damage-calculator data from "Dark Souls 2 Damage Calculator v2.44.xlsx".

Values are copied at full precision (no rounding). Each weapon-infusion row keeps the
spreadsheet's own column letters, so port/core/damage.js can name every value the way the
sheet's MeleeAR formulas do (data.cols lists the letters; row.v holds the values in that order).

    python3 tools/extract_damage_data.py path/to/Dark_Souls_2_Damage_Calculator_v2.44.xlsx

Output: data/ds2_damage.json
"""
import json, os, sys
import openpyxl
from openpyxl.utils import column_index_from_string as ci, get_column_letter as gl

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'ds2_damage.json')
INFUSIONS = ['Base', 'Magic', 'Lightning', 'Fire', 'Dark', 'Poison', 'Bleed', 'Raw', 'Enchanted', 'Mundane']

# Weapons sheet columns used by the AR formulas (MeleeAR V:BS) or shown with a weapon.
COLS = (['F', 'I', 'N', 'O', 'P', 'Q', 'R', 'S', 'X', 'Y', 'Z', 'AA', 'AB', 'AC', 'AD']
        + ['AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV']          # Base Elements
        + ['AW', 'AX', 'AY', 'AZ', 'BA', 'BB', 'BC']          # Post-Infusion Elements
        + ['BD']                                              # Curved Nil Greatsword flat
        + ['BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BK']          # Damage at +0
        + ['BL', 'BM', 'BN', 'BO', 'BP', 'BQ', 'BR']          # damage per level
        + ['BS', 'BT', 'BU']                                  # BaseDmgMult, Element Count, InfMult
        + ['BV', 'BW', 'BX', 'BY', 'BZ', 'CA', 'CB']          # InfMod
        + ['FX', 'FY', 'FZ', 'GA', 'GB']                      # Mundane, Ring of Blades (+1, +2), Sacred Oath
        + ['GD', 'GE', 'GF', 'GG', 'GH', 'GJ', 'GK']          # clutch rings, King's, poison / bleed items
        + ['GN', 'GO'])                                       # Special Scaling, Block and Buff Infusion Correction
SCALING = ['CC', 'CN', 'CY', 'DJ', 'DU', 'EF', 'EQ', 'FB', 'FM']   # 11 levels each (+0..+10)
BUFF_COLS = ['AE', 'AF', 'AG']                                      # Resin, Spell, N/A (Buffs!E picks one)

def num(v, where, problems):
    """The value as the sheet's arithmetic sees it. Google stores some numbers as text."""
    if v is None or v == '': return 0
    if isinstance(v, bool): return int(v)
    if isinstance(v, (int, float)): return v
    try: return float(v)
    except ValueError:
        problems.append((where, v)); return None

def main(path):
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    rows = list(wb['Weapons'].iter_rows(min_row=1, max_row=wb['Weapons'].max_row, values_only=True))
    cat = {}
    for r in wb['Usable Weapons'].iter_rows(min_row=3, values_only=True):
        if r[8] and r[9] and not str(r[8]).startswith('='): cat.setdefault(r[8], r[9])
    problems, weapons = [], []
    cur = None
    for i in range(2, len(rows)):              # rows[2] is sheet row 3
        r = rows[i]
        if r[0] not in (None, ''):
            cur = {'name': r[0], 'cat': cat.get(r[0], 'Other'), 'rows': []}
            weapons.append(cur)
        if cur is None or r[ci('G') - 1] not in INFUSIONS: continue
        if r[ci('H') - 1] != 'Y': continue      # illegal infusion (the sheet's Check column)
        v = []
        for c in COLS:
            x = r[ci(c) - 1]
            if c == 'P' and x == '-': x = None  # hyperarmor: '-' means none (not used by AR)
            v.append(num(x, f'{c}{i + 1}', problems))
        lv = int(num(r[ci('I') - 1], f'I{i + 1}', problems))
        sc = []
        for c in SCALING:
            arr = [num(r[ci(c) - 1 + j], f'{gl(ci(c) + j)}{i + 1}', problems) for j in range(lv + 1)]
            sc.append(0 if all(a == 0 for a in arr) else arr)
        cur['rows'].append({'m': i - 1, 'inf': r[ci('G') - 1], 'v': v, 's': sc,
                            'buff': [r[ci(c) - 1] == 'Y' for c in BUFF_COLS]})
    weapons = [w for w in weapons if w['rows'] and w['name'] != 'None']
    pl = list(wb['PlayerLevels'].iter_rows(min_row=2, max_row=101, values_only=True))
    bonus = [[num(row[ci(c) - 1], f'PlayerLevels!{c}', problems) for row in pl] for c in ['N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V']]
    buffs = []
    for b in wb['Buffs'].iter_rows(min_row=1, max_row=22, max_col=5, values_only=True):
        buffs.append({'name': b[0], 'flat': num(b[1], 'Buffs!B', problems), 'mult': num(b[2], 'Buffs!C', problems),
                      'element': int(num(b[3], 'Buffs!D', problems)), 'type': int(num(b[4], 'Buffs!E', problems))})
    if problems:
        print('non-numeric values in used columns:', problems[:20], file=sys.stderr); raise SystemExit(1)
    out = {'source': 'Dark Souls 2 Damage Calculator v2.44 (community spreadsheet)', 'sheet': os.path.basename(path),
           'infusions': INFUSIONS, 'cols': COLS, 'scaling': SCALING, 'buffCols': BUFF_COLS,
           'bonusTables': ['STR', 'DEX', 'Magic', 'Lightning', 'Fire', 'Dark', 'Poison', 'Bleed', 'Mundane'],
           'bonus': bonus, 'buffs': buffs, 'weapons': weapons}
    with open(OUT, 'w', encoding='utf-8') as fh: json.dump(out, fh, separators=(',', ':'), ensure_ascii=False)
    n = sum(len(w['rows']) for w in weapons)
    print(f'{len(weapons)} weapons, {n} weapon-infusion rows, {len(buffs)} buffs -> {os.path.relpath(OUT)} ({os.path.getsize(OUT) / 1e6:.2f} MB)')

if __name__ == '__main__':
    main(sys.argv[1])
