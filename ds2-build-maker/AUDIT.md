# Audit

## Layer 3a: item data vs darksouls2.wiki.gg (2026-12-08)

Source: wikitext of every item page, fetched through the wiki API (`audit/fetch_wiki.py`, 50 titles per
request). It covers 878 program items; upgraded rings (+1/+2/+3) were read from their base pages. The
snapshot (12 MB) is not committed, so rerun the fetch to reproduce. Scripts and full outputs are in
`audit/`. The wiki is a community source; where it contradicts itself, both readings are noted.

### What matches
- **Armor (429 pieces)**: +0 and max-level strike/slash/thrust/magic/fire/lightning/dark/poison/bleed,
  poise, weight, STR/DEX/INT/FTH requirements, and defense scaling. Exceptions are listed below.
  - The optimizer table equals the wiki's max-level row.
  - The Gear table interpolates linearly between +0 and max. The game uses a stepped table, so
    intermediate levels come out up to 1 point high (16,954 values exact, 9,776 off by under 1.5,
    none worse). Max level is exact.
  - The wiki also lists a "Standard" physical value, which the program doesn't use.
- **Weapons (328)**: weight and all four requirements match, except Vanquisher's Seal's weight
  (0 vs 0.2). Claws and Fists have no infobox values on the wiki.
  - The stat bonuses of Handmaid's Ladle, Vessel Shield and Work Hook match.
  - The defense effects of Dragon Tooth, Blue Dagger and Yorgh's Spear match, given the column
    order below.
  - The spell multipliers of Azal's Staff and Disc Chime match.
- **Weapon defense columns (settles the column order)**: Dragon Tooth's +50 is in columns 16 and 18,
  and the wiki says it raises magic and fire. So the columns are 16 magic, 17 lightning, 18 fire,
  19 dark, 20 poison, and 21 one value shared by bleed, petrify and curse (Yorgh's Spear: 70 to all
  three per the wiki).
- **Rings**: defense, resistance, HP, stamina, equip-load, poise, cast-speed and stat values match.
  - Quartz rings +1 = 80: the infobox says 75, but the page's own detailed list says 80.
  - Northern Ritual Band +1 = −25 % HP: the infobox says 35 %, but the detailed list says 25 %.
  - Dragon rings, Royal Soldier's, Life Ring, Ring of Giants and Ring of Steel Protection match.
  - Not modelled: Ring of Steel Protection's extra PvE damage negation (10 % / 10 % / 12.5 %), which
    would be a defense multiplier.
- **Optimizer per-item cases (#8)**: the equip-load multipliers (helm 46, helm 84, chest 7, arms 34,
  legs 55) and almost all stat cases agree with the item tables The
  exceptions are corrections #17–19 in CORRECTIONS.md.
- **Aurous "(Invisible)" pieces** (helm 46, chest 7, arms 34, legs 55) match the wiki page
  "Aurous Set (Transparent)" exactly, including the equip-load bonuses. The "(Visible)" pieces match
  the regular Aurous Set page.

### Flat defenses from rings and weapons (checked for correction #25)
The wiki gives every flat value with no PvE/PvP split, and the data matches it:
- Quartz rings (+50/+80/+100/+150), Dispelling Ring (+60/+120 to all four elements), Clutch rings
  (−80 strike/slash/thrust), Poisonbite, Bloodbite, Ring of Resistance.
- Ring of Steel Protection (+50/+75/+100 physical). The only PvE-only part is its extra % damage
  negation, which the program doesn't model (noted above).
- Dragon Tooth (+50 magic and fire "while equipped"), Blue Dagger (−200 elemental "when held"),
  Yorgh's Spear (−70 elemental, +200 poison, +70 bleed/petrify/curse "in an active weapon slot").
  The program adds all four weapon slots, so a Blue Dagger or Yorgh's Spear sitting in a slot you
  aren't holding still counts.

### Can't be verified on the wiki
- **King's set** INT/FTH requirements are blank on the wiki (0 in the data).
- **Effects the program only describes in text** (not modelled):
  - Black Witch Domino Mask: −10 % HP in the text, −15 % on the wiki.
  - Northwarder Manchettes: 10 % in the text, 12.5 % on the wiki.
  - Black Hood: cast-time ×0.9 in the data, "12 % faster" on the wiki.

### Differences
These are #16–24 in CORRECTIONS.md, which also gives the wiki verdicts on #3, #4, #5, #12, #13 and #14
and what the app does about each.
