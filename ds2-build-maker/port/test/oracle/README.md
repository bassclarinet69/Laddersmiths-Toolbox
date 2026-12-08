# Spreadsheet oracle

Recalculates the original `Dark_Souls_2_Damage_Calculator_v2.44.xlsx` (not in the repo) in LibreOffice
with random builds, to check `port/core/damage.js` and the app's stat chain against it.

```sh
python3 make_template.py Dark_Souls_2_Damage_Calculator_v2.44.xlsx oracle.xlsx keep.json 120
soffice --headless --norestore --accept="socket,host=127.0.0.1,port=2002;urp;" &
node -e "…write slots.json: {helms, chests, arms, legs, weapons, rings} name lists from data/ds2_data.json…"
ORACLE=oracle.xlsx SLOTS=slots.json python3 run_oracle.py 300 42 cases.json          # AR: 168 weapon rows per setup
ORACLE=oracle.xlsx SLOTS=slots.json python3 run_oracle.py 400 7 chain.json stats     # stat chain: slot-correct armor
ORACLE=oracle.xlsx SLOTS=slots.json python3 items_probe.py                            # each item's stat bonus alone
```

`make_template.py` freezes every formula that cannot depend on the inputs to its saved value, keeps the rest
live, translates Google Sheets functions (LTE, GTE, GT, IFS, IFNA) for LibreOffice, restores the export's
truncated lookup ranges, anchors the drifting `Weapons!$GG2`-style references, and fills the AR sheets' blank
rows from row 4. `port/test/fixtures/damage_sheet.json.gz` is a slice of the results, checked by
`port/test/core_damage.mjs`.
