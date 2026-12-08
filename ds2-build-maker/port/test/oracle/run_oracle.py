# Drive oracle.xlsx in LibreOffice with random builds; write every input and output to cases.json.
#   python3 run_oracle.py TRIALS SEED out.json
import uno, json, os, sys, random, sys
from com.sun.star.beans import PropertyValue
N, SEED, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
STATMODE = len(sys.argv) > 4 and sys.argv[4] == 'stats'  # slot-correct armor, few weapon rows
SL = json.load(open(os.environ.get('SLOTS', 'slots.json')))
rng = random.Random(SEED)
D = json.load(open(os.path.join(os.path.dirname(__file__), '../../../data/ds2_damage.json')))
legal = [(w['name'], r['inf']) for w in D['weapons'] for r in w['rows']]
INF = ['Base','Magic','Lightning','Fire','Dark','Poison','Bleed','Raw','Enchanted','Mundane']

local = uno.getComponentContext()
ctx = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local).resolve(
    "uno:socket,host=127.0.0.1,port=2002;urp;StarOffice.ComponentContext")
desk = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
p = PropertyValue(); p.Name = "Hidden"; p.Value = True
doc = desk.loadComponentFromURL(uno.systemPathToFileUrl(os.path.abspath(os.environ.get("ORACLE", "oracle.xlsx"))), "_blank", 0, (p,))
S, M, C, B, R, A, O, I, W = (doc.Sheets.getByName(n) for n in ['Stats&Gear','MeleeAR','CatalystAR','BowAR','Rings','Armors','Offhand','Items','Weapons'])
col = lambda sh, c, r0, r1: [sh.getCellRangeByName(f'{c}{r}').getString() for r in range(r0, r1)]
rings = [x for x in col(R, 'A', 2, 124) if x]
armors = [x for x in col(A, 'A', 3, 438) if x]
offh = [x for x in col(O, 'A', 2, 18) if x]
items = [x for x in col(I, 'A', 2, 70) if x]
buffs = col(doc.Sheets.getByName('Buffs'), 'A', 1, 23)
HOT = [r for r in rings if any(k in r for k in ["Flynn", "Ring of Blades", "Clutch", "King's Ring", "Crest", "Embedded", "Ring of Giants", "Covetous", "Stone Ring", "Ring of Strength", "Ring of the Embedded", "Ring of Steel", "Third Dragon", "Ring of Knowledge", "Ring of Prayer", "Ring of Endurance", "Ring of Life", "Ring of the Evil Eye", "Bracelet", "Spell Quartz", "Hawk Ring"])]
sanct = armors[313] if len(armors) > 314 else None  # F14 = 314 -> Armors!A316 (MATCH from A3)
GLOVES = [armors[313], armors[314]]

def setv(sh, a, v):
    c = sh.getCellRangeByName(a)
    if isinstance(v, bool): c.setValue(1 if v else 0)  # booleans: LibreOffice keeps TRUE as 1
    elif isinstance(v, (int, float)): c.setValue(v)
    else: c.setString(v)
def val(sh, a):
    c = sh.getCellRangeByName(a)
    return c.getValue() if c.getType().value == 'VALUE' or c.getError() == 0 and c.getString() != '' and c.getType().value == 'FORMULA' and c.FormulaResultType2 == 1 else c.getString()
def num(sh, a):
    c = sh.getCellRangeByName(a)
    if c.getError(): return 'ERR%d' % c.getError()
    return c.getValue()
TERMS = 'V W X Y Z AA AB AC AD AE AF AG AH AI AJ AK AL AM AN AO AP AQ AR AS AT AU AV AW AX AY AZ BA BB BC BD BE'.split()
from openpyxl.utils import column_index_from_string as ci, get_column_letter as gl
def rowvals(sh, r, c0, c1):
    rng_ = sh.getCellRangeByName(f'{c0}{r}:{c1}{r}')
    return list(rng_.getDataArray()[0])

cases = []
for t in range(N):
    stats = [rng.choice([rng.randint(1, 99), rng.randint(5, 60), 99, 1]) if rng.random() < 0.3 else rng.randint(5, 70) for _ in range(9)]
    for i, v in enumerate(stats): setv(S, f'D{4+i}', v)
    arm = [rng.choice([x for x in SL[k] if x in armors]) if rng.random() < 0.8 else '' for k in ('helms','chests','arms','legs')] if STATMODE else [rng.choice(armors) if rng.random() < 0.7 else '' for _ in range(4)]
    if rng.random() < 0.3: arm[2] = rng.choice(GLOVES)
    for i, v in enumerate(arm): setv(S, f'H{4+i}', v); setv(S, f'I{4+i}', rng.randint(0, 10))
    rr = [(rng.choice(HOT) if rng.random() < 0.6 else rng.choice(rings)) if rng.random() < 0.8 else '' for _ in range(4)]
    for i, v in enumerate(rr): setv(S, f'H{11+i}', v)
    off = rng.choice(offh) if rng.random() < 0.4 else ''; setv(S, 'H9', off)
    con = rng.choice(items[:4] if rng.random() < 0.6 else items) if rng.random() < 0.5 else ''; setv(S, 'H16', con)
    flags = dict(maxArmor=rng.random() < 0.3, oath=rng.random() < 0.3, maxUp=rng.random() < 0.2, buffsOn=rng.random() < 0.6, broken=rng.random() < 0.1)
    setv(S, 'I1', flags['maxArmor']); setv(S, 'L1', flags['oath'])
    for sh in (M, C, B):
        setv(sh, 'A1', flags['maxUp']); setv(sh, 'A2', flags['buffsOn']); setv(sh, 'A3', flags['broken'])
    rows = {}
    for sh, name, n in ((M, 'melee', 4 if STATMODE else 120), (C, 'cat', 0 if STATMODE else 24), (B, 'bow', 0 if STATMODE else 24)):
        rs = []
        for k in range(n):
            w, inf = rng.choice(legal); lv = rng.randint(0, 10); bf = rng.choice(buffs) if rng.random() < 0.7 else 'None'
            r = 4 + k
            setv(sh, f'E{r}', w); setv(sh, f'F{r}', INF[inf - 1] if isinstance(inf, int) else inf); setv(sh, f'H{r}', lv); setv(sh, f'I{r}', bf)
            rs.append([w, inf, lv, bf])
        rows[name] = rs
    doc.calculateAll()
    out = dict(stats=stats, armor=arm, armorLv=[num(S, f'I{4+i}') for i in range(4)], rings=rr, offhand=off, consumable=con, flags=flags,
               C=[num(S, f'C{4+i}') for i in range(9)], E=[num(S, f'E{4+i}') for i in range(9)],
               L=[num(S, f'L{r}') for r in range(3, 31)], I=[num(S, f'I{r}') for r in (9, 11, 12, 13, 14, 16)], F=[num(S, f'F{r}') for r in (12, 13, 14, 16)],
               GC2=num(W, 'GC2'),
               hdr={k: num(M, k) for k in 'X1 AH1 AL2 AQ1 AQ2 AU1 AZ1 AZ2 BE1 BE2 V2 W2 AC2 AF2 AJ2 AN2 AS2 AW2 BB2'.split()},
               rows={})
    for sh, name, last in ((M, 'melee', 'BS'), (C, 'cat', 'BO'), (B, 'bow', 'BO')):
        res = []
        for k, inp in enumerate(rows[name]):
            r = 4 + k
            vals = rowvals(sh, r, 'J', last)  # J..last
            res.append(dict(inp=inp, J=vals[0], M=vals[ci('M') - ci('J')], N=vals[ci('N') - ci('J')], vals=vals))
        out['rows'][name] = res
    cases.append(out)
    if t % 10 == 0: print('trial', t, file=sys.stderr)
json.dump(dict(cols_from='J', cases=cases), open(OUT, 'w'))
print('wrote', len(cases), OUT)
