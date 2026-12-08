# Frame data: port notes

The "Frame data" tab on every weapon (detail sheet, weapon picker, Damage tab) shows **Dark Souls 2
Framedata v2.0** (the community sheet). `tools/extract_frames.py` writes `data/ds2_frames.json` from it:

    python3 tools/extract_frames.py Dark_Souls_2_Framedata_v2.0.xlsx

`tools/verify_frames.py` (same argument) checks the result cell by cell against the sheet. The workbook is not in the repository. 208 app weapons have data (4,278 move rows, 22 moves in 1H, 2H,
Powerstance and Other); shields, bows, crossbows, staves, chimes, flames and the torch are not in the sheet.

## Values and the ±1 mark

Every number shown is the sheet's own. Each derived cell is
`CEILING(fixed + part150 / speed150 + part151 / speed151, 1)` over the "Raw Animations (attacks)" tab
(stun: `CEILING(46 / speed)` and `CEILING(54 / speed)`; the RC input window is
`(last cancel - 1) - (startup - startup accel)` from the rounded values). The extractor re-evaluates all
47,802 formula cells with exact fractions and stops on any difference from the sheet: there is none.

The sheet states a one-frame margin of error. It comes from that rounding: a fractional frame count is
rounded up, so the game can be one frame off. A value whose exact count was fractional carries a **±1**
mark (28,534 values); the RC window is marked when its exact value is fractional. Typed values, such as
multi-hit active frames ("9, (23), 9") or "RC Impossible", are shown as text and never marked.

## Sheet rows the extractor adjusts

- "Majestic Greatsword" and "Majestic Greatsword (Either Hand)" rows go to both Majestic Greatsword L and R;
  the sheet's own "Majestic Greatsword L" / "R" rows (their R2s differ by hand) go to each.
- Rows named "Weapon (something)", e.g. "Ivory King Ultra Greatsword (Laser)", become a variant of that
  move, shown with a tag.
- Watcher Greatsword is listed twice on the 2H R2 tab with no "(l2)": the second row is its L2 (same
  animation and note as the Defender Greatsword's "(l2)" row, and the sheet says unique L2s get a second
  entry under R2). It is listed twice on the 2H R2 (2nd) tab too, where an L2 follow-up makes no sense; the
  second copy (roll recovery 59 instead of 48) is left out.
- Iron King Hammer 2H R2 (2nd): the sheet's stun cells are `#VALUE!` (a speed typed as text); they are left blank.
- The Notes column is free text beside the table, so a note sits on whichever row was next to it.
  Notes about the sheet's cell colours are dropped; notes about a whole move (powerstance, backstab,
  jump attack, shield poke) are shown under every weapon's move; notes about a class (curved sword and
  fist offhand parries, hammer running attacks, fist "rollpunch") go to every weapon of that class.
  The note naming Chaos Rapier, Espada Ropera and Rapier goes to all three. The rest stay on their row.

## How the tab shows it

- Compact row per move: startup, active, recovery until you can roll. Tap for every field and the notes.
- **Accel.** The sheet's notes: "startup (accel) refers to the startup of the attack when using the faster
  version of the attack. this is triggered by doing another attack first (so, for example, second r1s are
  virtually always accel'd), or using quick attack or torch speedy tech." So second hits (R1, R2, L1 and
  shield poke 2nd) and the chain R1 show accel startup, tagged "accel". On a first R1 (1H and 2H) the accel field is
  labelled "Startup (QA)", since quick attack is how you get it there.
- **Chain R1** is always cancelled out of an attack, so it shows accel startup too. The sheet's note that
  most chain R1s are "weaker or sidegrades" compares them with the first R1 (its colouring checks the
  animation, the two speed multipliers and hitstun speed), not normal against accel startup.
- A weapon's unique L2 (the sheet's "l2" rows under R2) shows as its own "L2" move after R2 (2nd).
- **Left hand, not powerstanced.** The sheet has no left-hand data (every raw animation is a right-hand `_R_` one);
  its Notes tab says "offhand attacks are generally identical to mainhand attacks, other than weapons that parry
  with offhand l2 and the Majestic Greatsword". A "Left hand" section under the 1H moves repeats the 1H R1 / R2 rows as L1, L1 (2nd),
  L2, L2 (2nd). Curved swords and fists ("parry in the offhand") show L2 as a parry with no frames. Both
  Majestic Greatsword items take L2 from the sheet's "Majestic Greatsword L" rows. Rapier, Espada Ropera and
  Chaos Rapier parry on R2 in either hand, so their R2 / L2 have no frames (the sheet's note now shows on all three).
- On 22 second-hit rows (great hammers' 1H R1 2nd, some greataxes' and curved greatswords' 1H R2 2nd) the
  sheet's accel startup is one frame *slower* than normal startup (e.g. 49 vs 50). The tab shows the sheet's value.
- "What the fields mean" under the table explains every field, from the sheet's Notes tab.
