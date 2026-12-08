// Settings tab: theme, install, reset, and the about/credits section.
import { h, icon, seg } from '../dom.js';
import { sanitizeBuild, sanitizeOpt } from '../store.js';
import { FIXES_ALL } from '../../../port/core/data.js';

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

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
  id: 'settings', label: 'Settings', icon: 'settings', art: 'settings',
  render(ctx, root) {
    const { D, store } = ctx;
    const st = store.get();
    const settings = h('div.card.list',
      h('div.slot', { style: { cursor: 'default' } }, h('div.grow', h('div', 'Theme'), h('div.slot-meta', 'OLED is true black; Dark is softer for LCD screens')),
        seg([{ value: 'oled', label: 'OLED' }, { value: 'dark', label: 'Dark' }], st.settings.theme, (v) => store.update((s) => { s.settings.theme = v; }, 'redraw'))),
      installPrompt ? h('button.slot', { onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; ctx.rerender(); } },
        h('div.grow', h('div', 'Install app'), h('div.slot-meta', 'Adds it to your home screen; works offline')), icon('download')) : null,
      h('button.slot', { onclick: () => {
        ctx.change('App data reset', (s) => { s.build = sanitizeBuild(D, null); s.saves = []; s.activeSave = null; s.buildName = ''; s.recents = {}; s.opt = sanitizeOpt(null, D); }, 'load');
      } }, h('div.grow', h('div', { style: { color: 'var(--bad)' } }, 'Reset everything'), h('div.slot-meta', 'Clears the build and all saves (undo available for a few seconds)'))));
    root.append(h('div.sec-title', 'Settings'), settings, h('div.sec-title', 'About'), about());
  },
};
