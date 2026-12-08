# Build oracle.xlsx: the original workbook with data cells frozen to their saved values, every
# formula that can depend on the inputs kept live and translated from Google Sheets to Excel
# syntax for LibreOffice, the export's truncated ranges restored, and MeleeAR extended to more rows.
#   python3 make_template.py calc.xlsx oracle.xlsx keep.json
import json, re, sys
import openpyxl
from openpyxl.formula.translate import Translator

src, out, keep_out = sys.argv[1:4]
EXTRA_ROWS = int(sys.argv[4]) if len(sys.argv) > 4 else 400
wbF = openpyxl.load_workbook(src)
wbV = openpyxl.load_workbook(src, data_only=True)

LIVE_SHEETS = {'Stats&Gear', 'MeleeAR', 'CatalystAR', 'BowAR', 'Rings', 'Armors', 'Offhand', 'Items'}
INPUT_REFS = re.compile(r"Stats&Gear|MeleeAR|CatalystAR|BowAR|Buffs!")

def split_args(s):
    out, depth, cur, q = [], 0, '', False
    for ch in s:
        if ch == '"': q = not q
        if not q:
            if ch == '(': depth += 1
            elif ch == ')': depth -= 1
            elif ch == ',' and depth == 0: out.append(cur); cur = ''; continue
        cur += ch
    out.append(cur); return out

CMP = {'LTE': '<=', 'GTE': '>=', 'GT': '>', 'LT': '<', 'EQ': '='}
FN = re.compile(r'(?<![A-Za-z_.])([A-Za-z_][A-Za-z0-9_.]*)\(')

def translate(f):
    """Google Sheets formula text -> Excel formula text (outside string literals)."""
    res, i, n = '', 0, len(f)
    while i < n:
        ch = f[i]
        if ch == '"':
            j = f.index('"', i + 1); res += f[i:j + 1]; i = j + 1; continue
        m = FN.match(f, i)
        if m and (i == 0 or not (f[i - 1].isalnum() or f[i - 1] in '_.$')):
            name = m.group(1).upper()
            # find the matching parenthesis
            j, depth, q = m.end(), 1, False
            while depth:
                c = f[j]
                if c == '"': q = not q
                elif not q and c == '(': depth += 1
                elif not q and c == ')': depth -= 1
                j += 1
            inner = f[m.end():j - 1]
            if name in CMP:
                a, b = split_args(inner)
                res += f'(({translate(a)}){CMP[name]}({translate(b)}))'
            else:
                if name in ('IFS', 'IFNA'): name = '_xlfn.' + name
                res += name + '(' + ','.join(translate(a) for a in split_args(inner)) + ')'
            i = j; continue
        res += ch; i += 1
    return res

FIX_RANGES = [
    (re.compile(r'Weapons!\$A\$3:\$A\d+\b'), 'Weapons!$A$3:$A$3823'),
    (re.compile(r'Rings!\$A\$2:\$A38\b'), 'Rings!$A$2:$A$124'),
    (re.compile(r'Armors!\$A\$3:\$A38\b'), 'Armors!$A$3:$A$438'),
]
# MeleeAR / CatalystAR / BowAR: King's Ring, Fire / Dark Clutch and the poison columns read
# Weapons!$GG2-style references with no row anchor (a bug in the sheet's export). Anchor them.
UNANCHORED = re.compile(r'Weapons!\$(G[A-Z])(\d+)\b')

keep = []
for ws in wbF.worksheets:
    wv = wbV[ws.title]
    for row in ws.iter_rows():
        for c in row:
            v = c.value
            if not (isinstance(v, str) and v.startswith('=')): continue
            live = (ws.title in LIVE_SHEETS and c.column > 1) or (ws.title == 'Weapons' and INPUT_REFS.search(v))
            if ws.title == 'Stats&Gear' and c.column == 1: live = False
            if not live:
                c.value = wv[c.coordinate].value
                continue
            t = translate(v)
            for rx, rep in FIX_RANGES: t = rx.sub(rep, t)
            if ws.title in ('MeleeAR', 'CatalystAR', 'BowAR'): t = UNANCHORED.sub(lambda m: f'Weapons!${m.group(1)}$2', t)
            c.value = t
            keep.append([ws.title, c.coordinate])

# The export holds formulas only in some rows (MeleeAR 4-13, a few CatalystAR / BowAR rows).
# Fill every test row from row 4, which every other formula row copies (they differ only in IF / if case).
from openpyxl.utils import get_column_letter as gl
for name, last in (('MeleeAR', 3 + EXTRA_ROWS), ('CatalystAR', 27), ('BowAR', 27)):
    M = wbF[name]
    tmpl = {gl(col): M.cell(4, col).value for col in range(1, 80)}
    for r in range(5, last + 1):
        for c, v in tmpl.items():
            if isinstance(v, str) and v.startswith('='):
                M[f'{c}{r}'] = Translator(v, origin=f'{c}4').translate_formula(f'{c}{r}')
                keep.append([name, f'{c}{r}'])
        M[f'E{r}'] = 'None'; M[f'F{r}'] = 'Base'; M[f'H{r}'] = 0; M[f'I{r}'] = 'None'
wbF.save(out)
json.dump(keep, open(keep_out, 'w'))
print('live formulas', len(keep), '->', out)
