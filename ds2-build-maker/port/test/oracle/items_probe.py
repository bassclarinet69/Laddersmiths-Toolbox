import uno, json, os, sys
from com.sun.star.beans import PropertyValue
SL = json.load(open(os.environ.get('SLOTS', 'slots.json')))
local = uno.getComponentContext()
ctx = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local).resolve("uno:socket,host=127.0.0.1,port=2002;urp;StarOffice.ComponentContext")
desk = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
p = PropertyValue(); p.Name = "Hidden"; p.Value = True
doc = desk.loadComponentFromURL(uno.systemPathToFileUrl(os.path.abspath(os.environ.get("ORACLE", "oracle.xlsx"))), "_blank", 0, (p,))
S = doc.Sheets.getByName('Stats&Gear')
cell = lambda a: S.getCellRangeByName(a)
for i in range(9): cell(f'D{4+i}').setValue(20)
for a in ['H4','H5','H6','H7','H9','H11','H12','H13','H14','H16']: cell(a).setString('')
cell('I1').setValue(0)
def read():
    doc.calculateAll()
    return dict(C=[cell(f'C{4+i}').getValue() for i in range(9)], L7=cell('L7').getValue(), L8=cell('L8').getValue())
out = {'base': read(), 'armor': {}, 'rings': {}, 'offhand': {}, 'items': {}}
for k, a in zip(('helms','chests','arms','legs'), ('H4','H5','H6','H7')):
    for n in SL[k]:
        if n == 'None': continue
        cell(a).setString(n); out['armor'][n] = read()
    cell(a).setString('')
R = doc.Sheets.getByName('Rings'); rings = [R.getCellRangeByName(f'A{r}').getString() for r in range(2, 124)]
for n in rings:
    cell('H11').setString(n); out['rings'][n] = read()
cell('H11').setString('')
O = doc.Sheets.getByName('Offhand')
for n in [O.getCellRangeByName(f'A{r}').getString() for r in range(2, 18)]:
    cell('H9').setString(n); out['offhand'][n] = read()
cell('H9').setString('')
I = doc.Sheets.getByName('Items')
for n in [I.getCellRangeByName(f'A{r}').getString() for r in range(2, 70)]:
    cell('H16').setString(n); r = read()
    if any(r['C']): out['items'][n] = r
json.dump(out, open('items.json', 'w')); print('ok', {k: len(v) for k, v in out.items() if k != 'base'})
