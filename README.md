# Laddersmith's Toolbox

Dark Souls II tools for Android/web view: a port of qui's build maker, armor optimizer and damage calculator,
and smujay's frame data, into a fast, offline Android app with a dark/OLED interface.

just a disclaimer: pretty much fully vibe coded with an extra layer of human verification on the accuracy of this apps calcs to the original sheets. u can spit on me if you want I'm sorry. I've locked Claude alone in a dark room and made it run 10s of thousands of checks against the original sheets this project pulls from.

- **Web app:** https://bassclarinet69.github.io/Laddersmiths-Toolbox/ds2/ (in Chrome on Android, use *Install app*)
- **Android APK:** [latest release](https://github.com/bassclarinet69/Laddersmiths-Toolbox/releases/latest). [Obtainium](https://github.com/ImranR98/Obtainium) can install it and keep it updated from this repo, or the app can check for updates itself if you turn that on.

## What it does

- **Build**: starting class, the nine stats (hold − / + to repeat, or tap to type), soul level and the soul memory it needs, gender, up to ten hotbar consumables and notes. Stat totals include bonuses from your gear.
- **Gear**: four armor slots with upgrade levels, four rings, three right-hand and three left-hand weapons. Every armor piece shows its weight, poise and each defense at your upgrade level; the tab totals your defenses, poise and equip load (with the roll you get), and lists item effects.
- **Optimize**: the original build maker's armor optimizer. Rank sets by any defense, poise or carry %, set a weight limit and minimums, lock pieces you want to keep and choose which armor is allowed. Every result can be applied to your build in one tap.
- **Damage**: attack rating for any weapon from qui's damage calculator: every infusion, upgrade level, resin and spell buff (tumblebuff too), balms, Sacred Oath and broken weapons. It shows your weapon's scaling as a percentage of each attack bonus, a per-term breakdown, requirements, and the catalyst spell attack for staves, chimes and flames.
- **Frame data**: smujay's frame data for every weapon (startup, active, recovery and every other field), one-handed, two-handed, powerstanced and the rest. Tap a move to open all of it.
- **Saves**: save as many builds as you like, share or export them as small JSON files and import them back. Everything stays on your device and works offline.
- **All stats**: the bar at the top always shows level, HP, stamina, load and poise; open it for soul memory, agility and i-frames, cast speed, spell slots and every attack bonus.

## Screenshots

<table>
<tr>
<td><img src="docs/screenshots/build.webp" width="200" alt="Build tab: class, gender and stats"></td>
<td><img src="docs/screenshots/all-stats.webp" width="200" alt="All derived stats opened from the top bar"></td>
<td><img src="docs/screenshots/gear.webp" width="200" alt="Gear tab: armor with per-defense values"></td>
<td><img src="docs/screenshots/gear-weapons.webp" width="200" alt="Gear tab: weapons and total defenses"></td>
</tr>
<tr>
<td align="center">Build</td><td align="center">All stats</td><td align="center">Gear: armor</td><td align="center">Gear: weapons and defenses</td>
</tr>
<tr>
<td><img src="docs/screenshots/optimize.webp" width="200" alt="Armor optimizer results"></td>
<td><img src="docs/screenshots/damage.webp" width="200" alt="Damage tab: attack rating and scaling"></td>
<td><img src="docs/screenshots/frames.webp" width="200" alt="Frame data with a move opened"></td>
<td><img src="docs/screenshots/saves.webp" width="200" alt="Saved builds"></td>
</tr>
<tr>
<td align="center">Optimizer</td><td align="center">Damage and scaling</td><td align="center">Frame data</td><td align="center">Saves</td>
</tr>
</table>

## Credits

- **qui**: the original DS2 Build Maker and its armor optimizer, and the Dark Souls 2 Damage
  Calculator sheet. The build logic, the optimizer, the item data and every attack rating, buff and
  spell attack number in the app are ported from them.
  [Dark Souls 2 Damage Calculator sheet](https://docs.google.com/spreadsheets/d/1IJ4O2hjBA_yQyNcbqnVRXVfCnBV7Ymwpa70kGq-T6wA)
- **smujay**: the Dark Souls II frame data sheet (Framedata v2.0), the source of every frame data
  value in the app. [Dark Souls 2 Framedata v2.0 sheet](https://docs.google.com/spreadsheets/d/1nuGx42C_Jj23nevhXE9S2Ntvr7-KNoBDTpaWgbnnarA/edit?usp=sharing)
- Item values were checked against [darksouls2.wiki.gg](https://darksouls2.wiki.gg); consumable and cut content stat icons were ripped from it.

Both qui and smujay have since left the Dark Souls II community entirely and almost definitely will never come back. This project exists to both keep their work accessible for the community and improve convenience for players. Qui deleted her published work when she left: the build
maker this port is based on was recovered from a copy shared on Discord, and may be an older version
than her last release. Her other works were all preserved I believe. Some of the problems listed in `ds2-build-maker/CORRECTIONS.md` may already
have been fixed in a later version that is no longer available. The original program is not included here.

A free fan-made tool, not affiliated with or endorsed by FromSoftware or Bandai Namco. Dark Souls II
and its item icons belong to their owners.

## Everything is inspectable

All of the app's source is here, along with how its data was made and checked. Nothing is minified or
generated out of sight: the site and the APK are built from this repo by the workflows in
`.github/workflows/`.

| Where | What |
|-------|------|
| `ds2-build-maker/web/` | The app: plain HTML, CSS and JavaScript modules, no framework, no tracking |
| `ds2-build-maker/port/core/` | The calculations: character stats, armor optimizer, damage (attack rating) |
| `ds2-build-maker/data/` | The data the app reads: items, damage tables, frame data, consumables |
| `ds2-build-maker/CORRECTIONS.md` | Every change made to the original data or logic, and why |
| `ds2-build-maker/AUDIT.md`, `audit/` | The item data compared with the wiki, with the scripts and full outputs |
| `ds2-build-maker/port/FRAMES.md` | How the frame data was extracted, the ±1 marks, accel, the left-hand rows |
| `ds2-build-maker/port/DAMAGE.md` | How the damage calculator was ported and checked |
| `ds2-build-maker/tools/` | Extractors for the two sheets, the frame data verifier, the web bundler |
| `ds2-build-maker/port/test/` | Tests, including a check of the damage engine against the recalculated sheet |
| `ds2-build-maker/android-app/` | The Android project (Capacitor): the same web app inside an APK |
| `site/` | The landing page |

### Check it yourself

You need Node.js and Python 3. The sheet checks need each sheet downloaded as .xlsx (File → Download → Microsoft Excel from the links above) and `pip install openpyxl`.

```sh
cd ds2-build-maker
node port/test/core_damage.mjs        # damage engine vs results recalculated from qui's sheet
node port/test/core_optimizer.mjs     # optimizer vs a brute-force search of every armor set
node port/test/core_consistency.mjs   # optimizer values vs the character sheet
node port/test/core_fixes.mjs         # each correction in CORRECTIONS.md
python3 tools/verify_frames.py Dark_Souls_2_Framedata_v2.0.xlsx   # every frame data cell vs smujay's sheet
python3 tools/extract_frames.py Dark_Souls_2_Framedata_v2.0.xlsx /tmp/frames.json   # rebuild it and diff with data/
```

### Run it locally

```sh
cd ds2-build-maker && python3 -m http.server 8000    # open http://localhost:8000/web/
python3 tools/build_web.py                            # the self-contained bundle in dist/web/
```

## Privacy

Builds, notes and settings stay on your device and are never sent anywhere. There are no analytics.
The web app checks its own site for a newer version when it opens.

The Android app stays offline unless you opt in to update checks. The first time it opens, it asks whether to
check for updates. If you turn this on, once a day it asks GitHub for the latest release and offers to download
it; nothing about you, your builds or your settings is sent. You can change this any time in Settings, or leave
it off and let Obtainium handle updates. The app only uses internet access for this check. Android grants that
permission when an app is installed and doesn't let apps ask for it later, so it shows up in the app's
permissions even if you never turn checking on. If your OS let's you deny network perms feel free.

Imported build files are treated as data only: every value is checked against the game data and every name and
note is shown as plain text.

## License

idc bro but you should credit the people who actually worked hard to scrape this info originally.
