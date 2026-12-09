// App shell: loads data, owns the store, the pinned summary bar and the bottom tabs.
// A tab is a module { id, label, icon, art?, render(ctx, root), soon? } (art: a game-icon name in Assets/Icons/Nav, shown in place of the glyph). Adding the damage
// calculator or anything else = write a module and list it in TABS.
import { sico } from './sicons.js';
import { loadData, FIXES_ALL } from '../../port/core/data.js';
import { computeCharacter } from '../../port/core/character.js';
import { formatLoadPercent, formatWeight, formatEquipLoad, formatCastSpeed } from '../../port/core/format.js';
import { h, icon, clear, snack } from './dom.js';
import { createStore } from './store.js';
import { initCatalog } from './catalog.js';
import { initPicker } from './picker.js';
import { initConsumables } from './consumables.js';
import './frames.js';
import { watchForUpdates } from './updates.js';
import { loadTier, loadTierLabel } from './util.js';
import buildView from './views/build.js';
import gearView from './views/gear.js';
import optimizeView from './views/optimize.js';
import damageView from './views/damage.js';
import savesView from './views/saves.js';
import settingsView from './views/settings.js';

const TABS = [buildView, gearView, optimizeView, damageView, savesView, settingsView];


// The Android app's opening screen: stays at least MIN ms, until the app is ready; a tap skips it.
const launchEl = document.getElementById('launch'), launchStart = performance.now();
function endLaunch(now = false) {
  if (!launchEl || launchEl.hidden || launchEl.classList.contains('out')) return;
  const MIN = 1500, wait = now ? 0 : Math.max(0, MIN - (performance.now() - launchStart));
  setTimeout(() => { launchEl.classList.add('out'); setTimeout(() => launchEl.remove(), 350); }, wait);
}
if (launchEl) launchEl.addEventListener('click', () => endLaunch(true));

async function boot() {
  const viewEl = document.getElementById('view');
  viewEl.append(h('div.empty-state', h('div.spinner', { style: { margin: '40px auto 10px' } }), 'Loading game data…'));
  const json = await (await fetch(new URL('../../data/ds2_data.json', import.meta.url))).json();
  const D = loadData(json, FIXES_ALL);
  // the bundled build (tools/build_web.py) ships icon sprite sheets; development uses single files
  const atlas = await fetch(new URL('../Assets/Icons/atlas.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  initCatalog(D, atlas);
  // consumables are optional: the app works without the file
  initConsumables(await fetch(new URL('../../data/ds2_consumables.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const store = createStore(D);
  store.onSaveError(() => snack('Your browser would not store the latest changes (storage full or blocked). Export your builds to keep them.'));
  initPicker({
    get: (kind) => (store.get().recents[kind] || []),
    push: (kind, name) => store.update((s) => { const r = (s.recents[kind] || []).filter((n) => n !== name); r.unshift(name); s.recents[kind] = r.slice(0, 8); }, 'recents'),
  });

  // memoised character sheet for the current build
  let charFor = null, charVal = null;
  const ctx = {
    D, store,
    character(build = store.get().build) {
      if (build === charFor) return charVal;
      const v = computeCharacter(D, build);
      if (build === store.get().build) { charFor = build; charVal = v; }
      return v;
    },
    go(tab) { store.update((s) => { s.tab = tab; }, 'tab'); },
    /** update with an Undo snackbar */
    change(label, fn, why = 'edit') { const snap = store.snapshot(); store.update(fn, why); snack(label, { undo: () => store.restore(snap) }); },
    rerender: () => render(true),
  };

  // ---- theme ----
  const applyTheme = (t) => {
    t = t === 'dark' ? 'dark' : 'oled';
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]').setAttribute('content', t === 'dark' ? '#121214' : '#000000');
  };

  // ---- summary bar ----
  const sumEl = document.getElementById('summary');
  let sumOpen = false;
  function renderSummary() {
    const st = store.get(), ch = ctx.character();
    const tier = loadTier(ch.loadRatio);
    const cell = (label, value, cls = '') => h('div.sum-cell', h('b', { class: cls }, value), h('span', label));
    const row = h('button.sum-row', { type: 'button', 'aria-expanded': String(sumOpen), 'aria-label': 'Show all derived stats',
      onclick: () => { sumOpen = !sumOpen; renderSummary(); } },
    cell('Level', ch.soulLevel), cell('HP', ch.hp), cell('Stamina', ch.stamina),
    cell('Load', formatLoadPercent(ch.loadRatio), 'tier-' + tier), cell('Poise', Math.trunc(ch.poise)));
    const kv = (label, v, ic) => h('div', h('span.ico-label', ic ? sico(ic, { size: 15 }) : null, label), h('b', v));
    const more = h('div.sum-more', h('div.kv3',
      kv('Soul memory', ch.soulMemoryMin.toLocaleString(), 'soulMemory'), kv('Weight', `${formatWeight(ch.weight)} / ${formatEquipLoad(ch.equipLoad)}`, 'weight'), kv('Roll', loadTierLabel(ch.loadRatio), 'equipLoad'),
      kv('Agility', ch.agility, 'agility'), kv('Roll i-frames', ch.rollIframes, 'agility'), kv('Backstep', ch.backstepIframes, 'agility'),
      kv('Cast speed', formatCastSpeed(ch.castSpeed), 'castSpeed'), kv('Spell slots', ch.spellSlots, 'slots'), kv('Item discovery', ch.itemDiscovery, 'itemDiscovery'),
      kv('STR bonus', ch.atkStr, 'bonus.str'), kv('DEX bonus', ch.atkDex, 'bonus.dex'), kv('Phys def base', ch.physicalDefense, 'phys'),
      kv('Magic bonus', ch.magicBonus, 'bonus.magic'), kv('Fire bonus', ch.fireBonus, 'bonus.fire'), kv('Lightning bonus', ch.lightningBonus, 'bonus.lightning'),
      kv('Dark bonus', ch.darkBonus, 'bonus.dark'), kv('Poison bonus', ch.poisonBonus, 'bonus.poison'), kv('Bleed bonus', ch.bleedBonus, 'bonus.bleed')));
    sumEl.classList.toggle('open', sumOpen);
    const toggleBtn = h('button.sum-toggle', { type: 'button', 'aria-expanded': String(sumOpen), onclick: () => { sumOpen = !sumOpen; renderSummary(); } },
      sumOpen ? 'Hide stats' : 'All stats', icon('chevron'));
    sumEl.replaceChildren(row, more, toggleBtn);
    if (st.buildName) row.title = st.buildName;
  }

  // ---- nav ----
  const navEl = document.getElementById('nav');
  // built once; later calls only move aria-current, so the icons' cross-fade can play
  const navBtns = new Map();
  function renderNav() {
    const cur = store.get().tab;
    if (!navBtns.size) navEl.replaceChildren(...TABS.map((t) => { const b = h('button', { type: 'button',
      onclick: () => { if (t.id === store.get().tab) viewEl.scrollTo({ top: 0, behavior: 'smooth' }); else ctx.go(t.id); } },
    t.art ? h('span.nav-art', { 'aria-hidden': 'true', style: { '--art': `url("${new URL(`Assets/Icons/Nav/${t.art}.webp`, document.baseURI).href}")` } }) : icon(t.icon), t.label, t.soon ? h('i.soon', { 'aria-label': 'coming soon' }) : null);
      navBtns.set(t.id, b); return b; }));
    for (const [id, b] of navBtns) if (id === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }

  // ---- view ----
  let shownTab = null, handle = null;
  const scrollPos = {};
  function render(force = false, why = "") {
    const st = store.get();
    const tab = TABS.find((t) => t.id === st.tab) || TABS[0];
    const focusInView = viewEl.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (!force && tab.id === shownTab && handle && handle.update) { handle.update(why); return; }   // in place: keeps held steppers alive
    if (!force && tab.id === shownTab && focusInView) return;   // don't yank an input from under the user's thumb
    const switching = tab.id !== shownTab;
    if (switching && shownTab) scrollPos[shownTab] = viewEl.scrollTop;
    const keep = switching ? (scrollPos[tab.id] || 0) : viewEl.scrollTop;
    clear(viewEl);
    handle = tab.render(ctx, viewEl) || null;
    viewEl.scrollTop = keep;
    shownTab = tab.id;
  }

  store.subscribe((s, prev, why) => {
    if (s.settings.theme !== prev.settings.theme) applyTheme(s.settings.theme);
    if (why === 'recents') return;
    renderSummary(); renderNav(); render(why === "tab" || why === "undo" || why === "load" || why === "redraw", why);
  });
  applyTheme(store.get().settings.theme);
  renderSummary(); renderNav(); render(true);
  endLaunch();
  watchForUpdates(store);
  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });

  // skipped inside a sandboxed frame (a Claude artifact), where service workers are refused, and in the
  // Android app, which ships every file inside the APK
  const framed = (() => { try { return window.top !== window; } catch { return true; } })();
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !framed && !window.Capacitor) watchUpdates();
}

// Updates. The service worker serves the cached app at once, and fetches a new version in the background; the new
// one takes over the page with a 'controllerchange'. If that comes in the first seconds, before any touch, reload
// straight away; otherwise offer a reload, and never pull the page out from under someone using it. A phone keeps
// an installed app suspended for days, so check again each time it comes back to the foreground.
function watchUpdates() {
  const sw = navigator.serviceWorker, t0 = Date.now();
  let hadWorker = !!sw.controller, touched = false, reloading = false;
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { touched = true; }, { once: true, capture: true });
  sw.addEventListener('controllerchange', () => {
    if (!hadWorker) { hadWorker = true; return; }   // first install: this page already runs the current files
    if (reloading) return;
    const reload = () => { reloading = true; location.reload(); };
    if (!touched && Date.now() - t0 < 10000) reload();
    else snack('A new version is ready', { action: { label: 'Reload', onclick: reload }, ms: 60000 });
  });
  sw.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}

boot().catch((e) => {
  endLaunch(true);
  const v = document.getElementById('view');
  v.replaceChildren(h('div.empty-state', h('b', 'Could not start'), h('p.small', String(e && e.message || e))));
  console.error(e);
});
