# Laddersmith's Toolbox — mobile app (PWA)

The DS2 Build Maker as an installable, offline web app with an OLED/dark interface. It runs on
the clean core in `../port/core/` (every correction in `../CORRECTIONS.md` applied) and `../data/ds2_data.json`.

## Run it
Serve the `ds2-build-maker/` folder (not just `web/`, the app imports `../port/core` and `../data`)
from any static server and open `/web/`. For example:

    cd ds2-build-maker && python3 -m http.server 8000     # then open http://localhost:8000/web/

On Android, open it in Chrome and use "Install app" (Settings tab) or the browser menu.
Install and offline mode need HTTPS (GitHub Pages works; serve the repository and open
`/ds2-build-maker/web/`).

## Bundle for hosting
`python3 tools/build_web.py` writes `dist/web/`: one self-contained folder (app, core, data,
per-kind icon sprite sheets, about 40 files / 4 MB) that works on any static host or as a Claude
artifact. Inside a sandboxed frame (the artifact viewer) offline mode is skipped, and Export/Share
fall back to the clipboard.

## Tabs
| Tab | What it does |
|---|---|
| (all tabs) | Defenses, attack, stats and requirements use the game's own stat icons (`web/js/sicons.js`, `Assets/Icons/Stats`). |
| Build | Class, gender (only the Loyce and Ivory King armor's HP-from-kills effect uses it), the nine stats (tap the number to type, hold − / + to repeat), soul level, up to ten consumables (none by default), and notes that are saved and shared with the build. |
| Gear | Armor with upgrade level, 4 rings, 6 weapons (right hand 1-3, left hand 1-3), defenses, weight and roll tier, item effects. |
| Optimize | Rank by, max load, minimums, Flynn's Ring, Auto / Lock per slot, Allowed armor (the original's blacklist: untick pieces the search may not use, per slot or for all four), results with a before/after preview. Runs in a Web Worker; Cancel stops it. |
| Damage | Weapon attack rating from the build: infusion, upgrade, buff, balm, Sacred Oath, broken; per-element AR, poison / bleed, requirements and a term-by-term breakdown. Port of the v2.44 damage calculator sheet (`port/core/damage.js`, `port/DAMAGE.md`). Frame data per move (Framedata v2.0 sheet, `port/FRAMES.md`). |
| Saves | Named builds (save, load, rename, duplicate, delete), import/export JSON, share. |
| Settings | Theme, install, reset everything, and credits / about. |

The summary bar at the top (level, HP, stamina, load %, poise) is always visible; tap it for every
derived stat. Destructive actions show an Undo snackbar instead of a confirm dialog. Android's
back button closes the open sheet.

## Item icons
The app looks for the original program's icons at `web/Assets/Icons/Items/` and
`web/Assets/Icons/Stats/`, with the original file names (`HQ_HD_IC_00<id>.png` for helms,
`HQ_BD_IC_00` chests, `AM_IC_00` arms, `HQ_LG_IC_00` legs, `AS_IC_00` rings, `HQ_WP_IC_<id>`
weapons; `<id>` is each item's `icon_id`). They are the original `Assets` folder, unchanged.
Every item has its icon except the Torch (`HQ_WP_IC_0060420000.png` is not in the set), which
shows a line glyph. The game art is 1:2 with blank bands of varying size, so the lists use
square thumbnails trimmed to each item's own art (`web/Assets/Icons/Thumbs/*.webp`, about 6 KB
each, made by `python3 tools/make_thumbs.py`; rerun it if the icons change). The original image
is the fallback if a thumbnail is missing. Icons are cached for offline use as they are seen.

## Consumables
`data/ds2_consumables.json` lists 150 items from darksouls2.wiki.gg: the tables on the
Consumables page (grouped by its sections) plus the Soul Items category. Rebuild it with
`python3 tools/fetch_consumables.py`. Items are names only (no icons); a build holds at most
ten, each once. If the file is missing the app still runs and keeps any items already saved.

## Extending (damage calculator, frame data)
- **A new tab** is a module `{ id, label, icon, render(ctx, root) }` listed in `TABS` in
  `js/app.js`. `ctx` gives the data (`ctx.D`), the store (`ctx.store`), the memoised character
  sheet (`ctx.character(build)`) and `ctx.change(label, fn)` for an edit with Undo. `render` may
  return `{ update(why) }` to refresh in place instead of being redrawn.
- **Item pickers and detail sheets** are shared (`js/picker.js`, `js/catalog.js`). Other modules
  add tabs to an item's detail sheet with `registerDetailTab(kind, { id, label, order, render })`.
  `openPicker({ kind: 'weapons', detailTab: 'frames', ... })` opens a picker whose info buttons go
  straight to that tab, which is how the damage calculator offers frame data while choosing
  a weapon.
- **Frame data** (`js/frames.js`) registers the "Frame data" tab on every weapon. It reads
  `data/ds2_frames.json` (format at the top of `frames.js`, written by `tools/extract_frames.py`):
  moves grouped 1H / 2H / Powerstance / Other, startup, active and roll recovery per move, every
  field and the sheet's notes on tap, ±1 on values rounded up from a fractional frame count.
- Bump `VERSION` in `sw.js` when any precached file changes, so installed copies update.

## Files
`index.html`, `css/app.css` (themes and components), `js/app.js` (shell), `js/store.js`
(state, persistence, save format), `js/dom.js` (element builder, icons, sheets, snackbar,
steppers), `js/catalog.js`, `js/picker.js`, `js/frames.js`, `js/opt-worker.js`, `js/views/*.js`,
`sw.js`, `manifest.webmanifest`.

## Saved data and imported files

Saved builds and imported build files are data only. Nothing in them is run or shown as HTML: every name and note is put on the page as plain text. On load and import every field is checked:
- item, class and weapon names must be in the game data
- numbers are clamped
- names (60 characters) and notes (2,000) are plain text with control and invisible characters removed, including direction-changing marks
- unknown fields are dropped

Import files are limited to 1 MB, and the app keeps at most 200 saved builds, so storage can't fill up. If the browser refuses to store changes, the app says so once and suggests exporting.
