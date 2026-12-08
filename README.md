# Laddersmith's Toolbox

Dark Souls II tools for Android/web view: a port of qui's build maker, armor optimizer and damage calculator,
and smujay's frame data, into a fast, offline Android app with a dark/OLED interface.

just a disclaimer: pretty much fully vibe coded with an extra layer of human verification on the accuracy of this apps calcs to the original sheets. u can spit on me if you want I'm sorry. I've locked Claude alone in a dark room and made it run 10s of thousands of checks against the original sheets this project pulls from.

- **Web app:** https://bassclarinet69.github.io/Laddersmiths-Toolbox/ds2/ (in Chrome on Android, use *Install app*)
- **Android APK:** [latest release](https://github.com/bassclarinet69/Laddersmiths-Toolbox/releases/latest). [Obtainium](https://github.com/ImranR98/Obtainium) can install it and keep it updated from this repo.

## Credits

- **qui**: the original DS2 Build Maker and its armor optimizer, and the Dark Souls 2 Damage
  Calculator sheet. The build logic, the optimizer, the item data and every attack rating, buff and
  spell attack number in the app are ported from them.
  [Dark Souls 2 Damage Calculator sheet](https://docs.google.com/spreadsheets/d/1IJ4O2hjBA_yQyNcbqnVRXVfCnBV7Ymwpa70kGq-T6wA)
- **smujay**: the Dark Souls II frame data sheet (Framedata v2.0), the source of every frame data
  value in the app. [Dark Souls 2 Framedata v2.0 sheet](https://docs.google.com/spreadsheets/d/1nuGx42C_Jj23nevhXE9S2Ntvr7-KNoBDTpaWgbnnarA/edit?usp=sharing)
- Item values were checked against [darksouls2.wiki.gg](https://darksouls2.wiki.gg); consumables come from it.

Both qui and smujay have since fucked off from the Dark Souls II community. This project exists to both keep their work accessible for the community and improve convenience for players. Qui deleted her published work when she left: the build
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

Builds, notes and settings stay on your device. The app sends nothing anywhere and has no analytics.
The Android app asks for no permissions, not even internet access. Imported build files are treated as
data only: every value is checked against the game data and every name and note is shown as plain text.

## License

The code in this repository is under the [BSD Zero Clause License (0BSD)](LICENSE): use it for anything, no conditions. The data comes from qui's and smujay's
sheets (linked above) and darksouls2.wiki.gg, and stays credited to them. Dark Souls II, its names and its
item icons belong to FromSoftware and Bandai Namco.
