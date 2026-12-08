// Saves tab: named builds (save, load, rename, duplicate, delete), JSON import/export/share,
// and settings.
import { h, icon, sheet, actions, seg, snack } from '../dom.js';
import { FORMAT, FORMAT_VERSION, uid, sanitizeBuild, sanitizeOpt, sanitizeSave, cleanText, MAX_NAME, MAX_SAVES, MAX_IMPORT_BYTES } from '../store.js';
import { FIXES_ALL } from '../../../port/core/data.js';

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const when = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const fileName = (name) => `${(name || 'builds').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'build'}.ds2build.json`;
const pack = (saves) => ({ format: FORMAT, version: FORMAT_VERSION, exported: new Date().toISOString(), saves });

// In the Android app (Capacitor) a WebView can't download a blob or use the Web Share API, so files
// are written to the app's cache and handed to Android's share sheet (save to Drive / Files, send, ...).
// The page loads no Capacitor JS, so it calls the plugins through the native bridge directly.
const native = () => !!(window.Capacitor && typeof window.Capacitor.nativePromise === 'function');
async function nativeShare(name, obj) {
  const call = (plugin, method, opts) => window.Capacitor.nativePromise(plugin, method, opts);
  const { uri } = await call('Filesystem', 'writeFile', { path: name, data: JSON.stringify(obj, null, 2), directory: 'CACHE', encoding: 'utf8' });
  await call('Share', 'share', { title: name, files: [uri], dialogTitle: 'Save or send the build file' });
}
function download(name, obj) {
  if (native()) { nativeShare(name, obj).catch((e) => { if (!/cancel/i.test(String(e && e.message))) snack('Couldn\u2019t export the file'); }); return; }
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
async function share(name, obj) {
  if (native()) return download(fileName(name), obj);
  const text = JSON.stringify(obj);
  const file = new File([text], fileName(name), { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    if (navigator.share) { await navigator.share({ title: name, text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); snack('Copied to clipboard'); } catch { download(fileName(name), obj); snack('Downloaded'); }
}
function askName(title, value, onok) {
  const input = h('input.input', { value, maxlength: 60, 'aria-label': 'Name', enterkeyhint: 'done' });
  const ok = () => { const v = cleanText(input.value, MAX_NAME); if (!v) return; s.close(); onok(v); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
  const s = sheet({ title, foot: [h('button.btn', { onclick: () => s.close() }, 'Cancel'), h('button.btn.primary', { onclick: ok }, 'Save')] });
  s.body.append(input);
  setTimeout(() => { input.focus(); input.select(); }, 250);
}

// Credits and notes. Plain text only.
function about() {
  const credit = (who, what, link) => h('div.slot', { style: { cursor: 'default', alignItems: 'flex-start' } },
    h('div.grow', h('div', who), h('div.slot-meta', what),
      link ? h('a.about-link', { href: link[1], target: '_blank', rel: 'noopener noreferrer' }, link[0]) : null));
  return h('div.card.list.about',
    credit('smujay', 'Her extensive Dark Souls II frame data sheet (Framedata v2.0) is the source of every frame data value in this app.', ['Open the frame data sheet', 'https://docs.google.com/spreadsheets/d/1nuGx42C_Jj23nevhXE9S2Ntvr7-KNoBDTpaWgbnnarA/edit?usp=sharing']),
    credit('qui', 'The original DS2 Build Maker and its armor optimizer, and the damage calculator sheet. The build logic (stats, equip load, poise, defenses and derived stats), the optimizer and every attack rating, buff and spell attack number in this app are ported from them.', ['Open the damage calculator sheet', 'https://docs.google.com/spreadsheets/d/1IJ4O2hjBA_yQyNcbqnVRXVfCnBV7Ymwpa70kGq-T6wA']),
    credit('Data', `Item data is the DS2 Build Maker\u2019s, checked against darksouls2.wiki.gg, with ${FIXES_ALL.size} corrections applied. Optimizer values are at max upgrade.`),
    credit('Privacy', 'Builds, notes and settings stay on this device. The app sends nothing anywhere and has no tracking.'),
    credit('Source code', 'The app\u2019s code, its data and how the data was checked are all public. The code is under the 0BSD license: free to use for anything.', ['View on GitHub', 'https://github.com/bassclarinet69/Laddersmiths-Toolbox']),
    credit('Unofficial', 'A free fan-made tool, not affiliated with or endorsed by FromSoftware or Bandai Namco. Dark Souls II and its item icons belong to their owners.'));
}

export default {
  id: 'saves', label: 'Saves', icon: 'saves',
  render(ctx, root) {
    const { D, store } = ctx;
    const st = store.get(), ch = ctx.character();
    const active = st.saves.find((s) => s.id === st.activeSave);
    const dirty = active && !(same(active.build, st.build) && same(active.opt, st.opt));

    const full = () => { if (store.get().saves.length < MAX_SAVES) return false; snack(`You have ${MAX_SAVES} saved builds, the most the app keeps. Delete or export some first.`); return true; };
    const saveNew = () => !full() && askName('Save build as', st.buildName || `${st.build.class} SL ${ch.soulLevel}`, (name) => {
      const now = Date.now(), id = uid();
      ctx.change(`Saved “${name}”`, (s) => { s.saves.unshift({ id, name, created: now, updated: now, build: s.build, opt: s.opt }); s.activeSave = id; s.buildName = name; }, 'redraw');
    });
    const saveOver = () => ctx.change(`Updated “${active.name}”`, (s) => {
      const x = s.saves.find((v) => v.id === s.activeSave); x.build = s.build; x.opt = s.opt; x.updated = Date.now();
    }, 'redraw');

    // ---- current build ----
    const current = h('div.card.card-pad', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '12px' } },
      h('div.row', h('div.avatar', (active ? active.name : st.build.class).slice(0, 1).toUpperCase()),
        h('div.grow', h('div.slot-name.ellipsis', active ? active.name : 'Unsaved build'),
          h('div.slot-meta', `${st.build.class} · SL ${ch.soulLevel}`, active ? (dirty ? h('span.badge.warn', { style: { marginLeft: '8px' } }, 'Changed') : h('span.badge', { style: { marginLeft: '8px' } }, 'Saved')) : null))),
      h('div.row', active ? h('button.btn.primary.grow', { disabled: !dirty, onclick: saveOver }, 'Save') : null,
        h('button.btn.grow' + (active ? '' : '.primary'), { onclick: saveNew }, active ? 'Save as new' : 'Save build'),
        h('button.btn', { 'aria-label': 'New empty build', onclick: () => ctx.change('Started a new build', (s) => {
          s.build = sanitizeBuild(D, null); s.activeSave = null; s.buildName = '';
        }, 'load') }, 'New')));

    // ---- list ----
    const list = st.saves.length ? h('div.card.list', st.saves.map((sv) => h('button.save-row', { type: 'button', onclick: () => saveActions(sv) },
      h('div.avatar', sv.name.slice(0, 1).toUpperCase()),
      h('div.grow', h('div.slot-name.ellipsis', sv.name, sv.id === st.activeSave ? h('span.badge.acc', { style: { marginLeft: '8px' } }, 'Loaded') : null),
        h('div.slot-meta', `${sv.build.class} · SL ${ctx.character(sv.build).soulLevel} · ${when(sv.updated)}`),
        sv.build.notes ? h('div.slot-meta.ellipsis.faint', sv.build.notes.split('\n')[0]) : null),
      icon('more'))))
      : h('div.card.empty-state', icon('saves'), h('div', 'No saved builds yet.'), h('div.small', 'Save the current build to keep it, share it or come back to it.'));

    function saveActions(sv) {
      actions(sv.name, [
        { label: 'Load', icon: 'upload', onclick: () => ctx.change(`Loaded “${sv.name}”`, (s) => {
          s.build = sanitizeBuild(D, sv.build); if (sv.opt) s.opt = sanitizeOpt(sv.opt, D); s.activeSave = sv.id; s.buildName = sv.name;
        }, 'load') },
        { label: 'Rename', icon: 'edit', onclick: () => askName('Rename', sv.name, (name) => ctx.change('Renamed', (s) => {
          const x = s.saves.find((v) => v.id === sv.id); x.name = name; x.updated = Date.now(); if (s.activeSave === sv.id) s.buildName = name;
        }, 'redraw')) },
        { label: 'Duplicate', icon: 'copy', onclick: () => !full() && ctx.change(`Duplicated “${sv.name}”`, (s) => {
          const i = s.saves.findIndex((v) => v.id === sv.id); const now = Date.now();
          s.saves.splice(i + 1, 0, { ...structuredClone(sv), id: uid(), name: cleanText(`${sv.name} (copy)`, MAX_NAME), created: now, updated: now });
        }, 'redraw') },
        { label: 'Share', icon: 'share', onclick: () => share(sv.name, pack([sv])) },
        { label: 'Export file', icon: 'download', onclick: () => download(fileName(sv.name), pack([sv])) },
        { label: 'Delete', icon: 'trash', danger: true, onclick: () => ctx.change(`Deleted “${sv.name}”`, (s) => {
          s.saves = s.saves.filter((v) => v.id !== sv.id); if (s.activeSave === sv.id) s.activeSave = null;
        }, 'redraw') },
      ]);
    }

    // ---- import / export ----
    const fileInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      // Imported files are data only: every field goes through the same checks as the app's own saves
      // (known item names, clamped numbers, plain text), and nothing in them is ever run or shown as HTML.
      try {
        if (f.size > MAX_IMPORT_BYTES) throw new Error('the file is too big to be a build file');
        let j;
        try { j = JSON.parse(await f.text()); } catch { throw new Error('not a build file'); }
        if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not a build file');
        if (j.format !== undefined && j.format !== FORMAT) throw new Error('not a Laddersmith build file');
        const incoming = Array.isArray(j.saves) ? j.saves : j.build ? [j] : [];
        const room = MAX_SAVES - store.get().saves.length;
        if (!incoming.length) throw new Error('no builds in file');
        if (room <= 0) throw new Error(`you already have ${MAX_SAVES} saved builds, the most the app keeps`);
        const now = Date.now();
        const add = incoming.slice(0, room).map((x) => sanitizeSave(D, x, now)).filter((x) => x && x.build);
        if (!add.length) throw new Error('no builds in file');
        for (const x of add) { x.id = uid(); x.updated = now; }
        const msg = add.length < incoming.length ? `Imported ${add.length} of ${incoming.length} builds${incoming.length > room ? ` (the app keeps up to ${MAX_SAVES})` : ' (the rest were not builds)'}` : `Imported ${add.length} build${add.length === 1 ? '' : 's'}`;
        ctx.change(msg, (s) => { s.saves = [...add, ...s.saves]; }, 'redraw');
      } catch (err) { snack(`Couldn't import: ${err.message}`); }
    } });
    const io = h('div.grid2',
      h('button.btn', { onclick: () => fileInput.click() }, icon('upload'), 'Import'),
      h('button.btn', { disabled: !st.saves.length, onclick: () => download(`laddersmith-builds-${new Date().toISOString().slice(0, 10)}.json`, pack(st.saves)) }, icon('download'), 'Export all'));

    // ---- settings ----
    const settings = h('div.card.list',
      h('div.slot', { style: { cursor: 'default' } }, h('div.grow', h('div', 'Theme'), h('div.slot-meta', 'OLED is true black; Dark is softer for LCD screens')),
        seg([{ value: 'oled', label: 'OLED' }, { value: 'dark', label: 'Dark' }], st.settings.theme, (v) => store.update((s) => { s.settings.theme = v; }, 'redraw'))),
      installPrompt ? h('button.slot', { onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; ctx.rerender(); } },
        h('div.grow', h('div', 'Install app'), h('div.slot-meta', 'Adds it to your home screen; works offline')), icon('download')) : null,
      h('button.slot', { onclick: () => {
        ctx.change('App data reset', (s) => { s.build = sanitizeBuild(D, null); s.saves = []; s.activeSave = null; s.buildName = ''; s.recents = {}; s.opt = sanitizeOpt(null, D); }, 'load');
      } }, h('div.grow', h('div', { style: { color: 'var(--bad)' } }, 'Reset everything'), h('div.slot-meta', 'Clears the build and all saves (undo available for a few seconds)'))));

    root.append(h('div.sec-title', 'Current build'), current,
      h('div.sec-title', 'Saved builds', st.saves.length ? h('span.tiny.faint', `${st.saves.length}`) : null), list,
      h('div.sec-title', 'Files'), io, fileInput, h('p.hint', 'Build files are plain JSON and include optimizer settings. Share sends a file where the device supports it, otherwise copies it.'),
      h('div.sec-title', 'Settings'), settings,
      h('div.sec-title', 'About'), about());
  },
};
