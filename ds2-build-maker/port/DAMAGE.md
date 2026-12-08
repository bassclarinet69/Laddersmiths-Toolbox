# Damage calculator: port notes

The Damage tab ports **Dark Souls 2 Damage Calculator v2.44** (the community Google Sheet). The weapon AR
engine is `port/core/damage.js`; its data is `data/ds2_damage.json`, extracted at full precision by
`tools/extract_damage_data.py` (328 weapons, 2,650 legal weapon-infusion rows, 22 buffs).

## How it was checked

The spreadsheet itself was recalculated in LibreOffice with random inputs (`port/test/oracle/`) and compared
number for number:

| Check | Result |
|---|---|
| AR with the sheet's own stats: 300 setups × 168 weapon rows (melee, catalyst, bow sheets), random levels, buffs, rings, Sacred Oath, broken, max upgrade | 50,398 / 50,400 rows identical in every term (MeleeAR V:BE) and output (BM:BS, BI:BO). The other 2 are `#DIV/0!` in the sheet (below). |
| Stat chain: 400 builds with slot-correct armor, offhand, rings, balm, through the app's own character sheet | identical effective stats, carry capacity, Flynn bonus, ring effects and AR, except builds hitting the differences below |
| Each armor piece, ring, offhand and consumable on its own | identical stat bonuses, capacity and weight except the items below |

`node port/test/core_damage.mjs` replays a slice of these results (6,720 + 1,360 weapon rows).

**Rounding.** The sheet's TRUNC sees values rounded to 15 significant digits (451.99999999999994 truncates to
452). Plain `Math.trunc` disagreed on 196 of the 50,400 rows; the engine rounds to 15 digits first.

## Where the app differs from the sheet, on purpose

1. **Sheet data errors, checked against the wiki** (darksouls2.wiki.gg): the app keeps its own values.
   - Crown of the Sunken King: the sheet leaves out its INT +1.
   - Desert Sorceress Hood: INT +3, the sheet has +1.
   - Insolent Helm: FTH +2, the sheet has +1.
   - Prisoner's Hood and Prisoner's Tatters are missing from the sheet's armor list (so it counts no weight for them).
2. **Ring of the Embedded.** The sheet's bonus for END reads natural VIT and the one for VIT reads natural END
   (`Rings!E124` / `F124`). The wiki describes each bonus as based on its own stat, which is what the app does.
   The sheet's table also stops at +3 above 46; the app goes 97 → 2, 98 → 1, 99 → 0 like the wiki, which
   gives the same total once stats cap at 99.
3. **Duplicate rings.** The sheet gives no stat bonus when the same stat ring is worn twice (`COUNTIF(...)=1`);
   the app adds both but flags the duplicate, which the game does not allow anyway. Clutch, crest and King's
   ring flats in buffs count each copy, as the sheet does.
4. **Buff restrictions and tumblebuff.** By default the app offers a resin only where `Weapons!AE` allows it
   (per infusion) and a spell only where `Weapons!AF` allows it (per weapon: 65 weapons take none, among them
   bows, crossbows, staves, chimes, the Moonlight / Majestic / Defender / Watcher greatswords and the Smelter
   swords). Weapon self-buffs (Defender Greatsword, Watcher Greatsword, Possessed Armor Sword, Bewitched
   Alonne Sword) point at the sheet's "N/A" column `AG`, which is blank: each goes on its own weapon only.
   The Tumblebuff toggle (the glitch that puts any buff on any weapon) lifts all of these limits. The
   sheet computes such buffs with the same formulas, but divides by zero on rows whose `BT` is 0 (Moonlight
   Greatsword with Great Magic Weapon shows `#DIV/0!`); there the engine divides by `MAX(1, BT)`, as the
   sheet's bleed column and scaling terms do. Every other value is the sheet's.
5. **Lookup bugs fixed.** The sheet's King's Ring, Fire Clutch, Dark Clutch, Crest of the Rat and Sanctum
   gauntlet columns read `Weapons!$GG2`-style references with no row anchor, which point at the wrong row
   below MeleeAR row 4. The engine reads row 2, as row 4 does. Some lookups also used truncated ranges
   (`Weapons!$A$3:$A24`, `Rings!$A$2:$A38`, `Armors!$A$3:$A38`); the engine has the full lists.

## Things the sheet models that the app takes from the build

- Effective stats: the app's character sheet (armor, rings, and every equipped weapon's stat bonus; the sheet
  takes one "offhand" item from a list of 16, which are the same items).
- One active balm (Old Growth = STR, Vine = DEX, Blackweed = INT, Goldenfruit = FTH, +5 each, not stacking),
  chosen on the Damage tab from any balm.
- Flynn's Ring follows maximum carry capacity, not burden (sheet and wiki agree). **Correction (not in the
  sheet):** darksouls2.wiki.gg says the ring "will show an increase to the AR, but not increase the actual
  damage dealt of arrows or any form of critical damage." The AR keeps the bonus, as the sheet and game menu
  show it; with the ring on, the tab adds the AR without it (`flynnCorrection`): for bows and greatbows as
  arrow and critical damage, for other weapons as critical damage. Crossbows get no correction (bolts are
  not named, and crossbows make no critical attacks).
- Sanctum Soldier Gauntlet and Shadow Gauntlets effects follow the equipped arms piece.
- Two-handing: like the sheet, AR is one-handed; the requirement line says "Two-hand only" when STR is
  at least half the requirement.
- Catalysts (staves, chimes, pyromancy flames): the sheet's CatalystAR page "allows you to set up catalysts for
  the SpellDamage page", so each element is the catalyst's spell attack for spells of that element. The tab
  shows them per element under "Spell attack" and leaves out the total (Black Witch's Staff, with all four
  elements at 220 base, would otherwise read 1000+). The numbers are the sheet's.
- Unmet requirements are flagged, with a warning, but not applied: the sheet's requirement columns (MeleeAR R:U)
  only produce the "Reqs not met" / "Two Hand Only" text and no AR term reads them, and no source we could reach
  (darksouls2.wiki.gg) gives the game's numbers beyond "significantly less damage".
