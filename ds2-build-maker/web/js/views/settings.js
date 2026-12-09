// Settings tab: theme, install, reset, and the about/credits section.
import { h, icon, seg, toggle } from '../dom.js';
import { sanitizeBuild, sanitizeOpt } from '../store.js';
import { FIXES_ALL } from '../../../port/core/data.js';

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

let taps = 0;
function tapTitle() {
  if (++taps < 5) return;
  taps = 0;
  // Stays open until the confetti has finished (3 s), then a tap closes it.
  const opened = Date.now();
  const pop = h('div.about-pop', { onclick: () => {
    if (Date.now() - opened < 3000) return;
    pop.classList.remove('in'); setTimeout(() => pop.remove(), 200);
  } },
    h('div.card.about-card', h('div.about-art', { role: 'img' })));
  document.body.append(pop);
  requestAnimationFrame(() => pop.classList.add('in'));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) confetti(pop);
}

// A short burst of paper in blue, pink and white.
function confetti(host) {
  const c = h('canvas.about-confetti'), g = c.getContext('2d'), dpr = devicePixelRatio || 1;
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr; g.scale(dpr, dpr); host.append(c);
  const cols = ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'];
  const bits = Array.from({ length: 160 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 7 + Math.random() * 9;
    return { x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      w: 6 + Math.random() * 5, hh: 3 + Math.random() * 4, col: cols[i % cols.length] };
  });
  const t0 = performance.now();
  (function frame(t) {
    if (!c.isConnected) return;
    const life = (t - t0) / 3000;
    g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, Math.min(1, (1 - life) * 3));
    for (const b of bits) {
      b.vy += 0.25; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 2)); g.fillStyle = b.col;
      g.fillRect(-b.w / 2, -b.hh / 2, b.w, b.hh); g.restore();
    }
    if (life < 1) requestAnimationFrame(frame); else c.remove();
  })(t0);
}

function about() {
  const credit = (who, what, link) => h('div.slot' + (who === 'Data' ? '.about-tap' : ''), { style: { cursor: 'default', alignItems: 'flex-start' }, onclick: who === 'Data' ? tapTitle : null },
    h('div.grow', h('div', who), h('div.slot-meta', what),
      link ? h('a.about-link', { href: link[1], target: '_blank', rel: 'noopener noreferrer' }, link[0]) : null));
  return h('div.card.list.about',
    credit('smujay', 'Her extensive Dark Souls II frame data sheet (Framedata v2.0) is the source of every frame data value in this app.', ['Open the frame data sheet', 'https://docs.google.com/spreadsheets/d/1nuGx42C_Jj23nevhXE9S2Ntvr7-KNoBDTpaWgbnnarA/edit?usp=sharing']),
    credit('qui', 'The original DS2 Build Maker and its armor optimizer, and the damage calculator sheet. The build logic (stats, equip load, poise, defenses and derived stats), the optimizer and every attack rating, buff and spell attack number in this app are ported from them.', ['Open the damage calculator sheet', 'https://docs.google.com/spreadsheets/d/1IJ4O2hjBA_yQyNcbqnVRXVfCnBV7Ymwpa70kGq-T6wA']),
    credit('Data', `Item data is the DS2 Build Maker\u2019s, checked against darksouls2.wiki.gg, with ${FIXES_ALL.size} corrections applied. Optimizer values are at max upgrade.`),
    credit('Privacy', 'Builds, notes and settings stay on this device and are never sent anywhere. There is no tracking. The app only contacts GitHub, to check for a newer version.'),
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
      window.Capacitor ? h('div.slot', toggle({ checked: st.settings.updateCheck, label: 'Check for updates',
        sub: 'Off by default. Once a day, asks GitHub for the latest release and offers it; this is the only time the app goes online. Obtainium can install updates for you instead.',
        onchange: (v) => store.update((s) => { s.settings.updateCheck = v; s.settings.updateAsked = true; }) })) : null,
      installPrompt ? h('button.slot', { onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; ctx.rerender(); } },
        h('div.grow', h('div', 'Install app'), h('div.slot-meta', 'Adds it to your home screen; works offline')), icon('download')) : null,
      h('button.slot', { onclick: () => {
        ctx.change('App data reset', (s) => { s.build = sanitizeBuild(D, null); s.saves = []; s.activeSave = null; s.buildName = ''; s.recents = {}; s.opt = sanitizeOpt(null, D); }, 'load');
      } }, h('div.grow', h('div', { style: { color: 'var(--bad)' } }, 'Reset everything'), h('div.slot-meta', 'Clears the build and all saves (undo available for a few seconds)'))));
    root.append(h('div.sec-title', 'Settings'), settings, h('div.sec-title', 'About'), about());
  },
};
