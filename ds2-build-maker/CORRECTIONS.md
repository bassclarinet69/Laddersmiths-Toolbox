# Corrections

The build planner and armor optimizer are ported from qui's DS2 Build Maker, and their item data
(`data/ds2_data.json`) is its tables. While porting, some values and behaviours turned out to
disagree with the game, the item descriptions or darksouls2.wiki.gg. This page lists each of them
and what the app does. The copy of the build maker the port started from was recovered
from Discord after qui removed her work, and may be an older version, so some of these may have
been fixed in a later release. The numbers match the comments in `port/core/` and the checks in
`port/test/core_fixes.mjs`.

Corrections are applied when the data loads (`loadData(json, FIXES_ALL)` in `port/core/data.js`).
`loadData(json, new Set())` gives the original values, so every change can be compared and undone.
The wiki comparison behind most of them is in `AUDIT.md` and `audit/`.

## Applied

| # | Area | Before | In the app |
|---|------|--------|------------|
| 1 | Optimizer, bleed | The search counted the legs' bleed resistance twice and the chest's not at all. The results list was right, so a shown set could disagree with what was filtered. | The chest's own bleed counts. |
| 2 | Optimizer, weight | The arms-level weight check ignored the arm piece's own equip-load bonus. | The bonus counts. |
| 3 | Weapons, lightning | Lightning defense from weapons read the fire value, so Dragon Tooth (+50 magic and fire) also gave +50 lightning. | Lightning reads its own value. |
| 4 | Weapons, petrify/curse | Petrify and curse from weapons read the bleed value. That value is shared by all three in the data, and the only weapon that sets it (Yorgh's Spear) gives the same to all three, so results don't change. | Kept, documented as one shared value. |
| 6 | Optimizer | Impossible limits could stop the search with an error instead of "no matches". | Shows that no set fits. |
| 7 | Optimizer, requirements | Armor stat bonuses were allowed for with a fixed margin (+1 STR, +2 DEX, +3 INT, +4 FTH) before the exact check. | Each piece's actual bonuses are used, so no valid set is wrongly dropped or kept. |
| 8 | Optimizer, bonuses | Per-item stat and equip-load bonuses were a separate hand-written list, which disagreed with the item tables in places (#17, #19). | Taken from the item tables. |
| 9 | Optimizer, ties | Sets tied with the 50th result were dropped. | Kept, in a fixed tie order. |
| 10 | Rings | A duplicate-ring check compared the wrong pair of slots (same result). | Cleaned up. |
| 11 | Gear | Some change listeners weren't removed on reset (only extra recalculation). | Fixed by design in the new core. |
| 12 | Ring of the Embedded | Its VGR/END/VIT bonus was worked out once with every stat at 0, so it was always +7. | The wiki's stepped bonus from each stat's current level: 4-6 +7, 7-19 +6, 20-33 +5, 34-46 +4, 47-96 +3, 97 +2, 98 +1, 99 +0. |
| 13 | Rampart Golem Helm | Picking it used Northwarder Hood's stats. | Its own stats (matched to the wiki). |
| 14 | Pharros Mask | The Gear tab included its Wet effect (+100 fire, -100 lightning) and the optimizer didn't. | Both include it. |
| 15 | Rings | The same ring in two slots stopped the stat update, leaving weight and stats stale. | The game doesn't allow it; the app marks the duplicate and keeps updating. |
| 16 | Armor, petrify/curse | All values were a tenth of the wiki's, and the "per level" value held the max-level value. | Wiki values: base ×10, per level = (max - base) / max level. |
| 17 | Helm INT/FTH bonuses | In the optimizer, Black Dragon Helm, Black Witch Hat and Black Witch Veil had bonuses that belong to Archdrake Helm (INT +1), Black Hollow Mage Hood (INT +1) and Black Hood (INT +2, FTH +2). | Each helm has its own bonus, as in the item tables and the wiki. |
| 18 | Desert Sorceress Hood | INT +1. | INT +3 (its description and the wiki). |
| 19 | Peasant Long Gloves | The optimizer left out their INT -1. | Included. |
| 20 | Insolent Helm | FTH +1. | FTH +2 (wiki). |
| 21 | Black Witch Veil | No INT requirement. | INT 20 (wiki). |
| 22 | Traveling Merchant Hat | Item discovery 15. | 25 (wiki). |
| 23 | Chime of Screams | A flat FTH +2. | The wiki's bonus by base FTH: 4-6 +8, 7-15 +7, 16-24 +6, 25-33 +5, 34-42 +4, 43-51 +3, 52-97 +2, 98 +1, 99 +0. |
| 25 | Optimizer, flat defenses | The search left out flat defenses from rings and weapons (Quartz rings, Dispelling Ring, Ring of Steel Protection, Clutch rings, Dragon Tooth...), though the results included them. | They count during the search too. The wiki gives none of them a PvE/PvP split. |
| 26 | Weight % | Only recalculated on a gear change, so changing VIT or class left it stale. | Always computed from the current totals. |
| 27 | Optimizer, caps | The search didn't cap elemental defenses and resistances at 900 like the character sheet. | Capped at 0-900. |

## Checked and kept

| # | What | Why |
|---|------|-----|
| 5 | Two-handing halves the STR requirement (rounded down) | That is what the wiki's Strength page says. |
| 24 | Vanquisher's Seal weighs 0 as a weapon | It is a ring that changes bare fists; its 0.2 weight is counted once, in the ring list. |
| - | Aurous Set (Invisible) | All four pieces match the wiki's "Aurous Set (Transparent)" page, including the equip-load bonuses. |

## Not modelled

Effects the data only describes in text:
- Ring of Steel Protection's extra PvE damage negation.
- Black Witch Domino Mask: the text says -10 % HP, the wiki says -15 %.
- Northwarder Manchettes: the text says 10 %, the wiki says 12.5 %.
- Black Hood: cast time ×0.9 in the data, "12 % faster" on the wiki.

The King's set INT/FTH requirements are blank on the wiki (0 in the data).
