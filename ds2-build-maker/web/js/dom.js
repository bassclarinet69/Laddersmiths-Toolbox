// Tiny DOM toolkit: element builder, icons, bottom sheets, snackbar, steppers. No framework.

/** h('div.card.row', {onclick, 'aria-label': ...}, child, [children], 'text') */
export function h(sel, props, ...kids) {
  if (props == null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [tag, ...classes] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };

// ---- icons (24px stroke icons) ----
// Icons drawn from the game's own menu textures (Assets/Icons/UI) instead of a line drawing.
const ART = { chevron: 'arrow_down', edit: 'quill' };
const P = {
  build: '<circle cx="12" cy="7" r="3.2"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>',
  gear: '<path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 10 4.1-1.8 7-5.6 7-10V6z"/><path d="M12 8v8M9 11h6"/>',
  optimize: '<path d="m12 3 1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  damage: '<path d="M20 4v4L9.5 18.5l-4-4L16 4z"/><path d="m4 15 5 5M5.5 18.5 3 21"/>',
  saves: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  more: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/>', upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 19h14"/>',
  ring: '<circle cx="12" cy="14" r="6"/><path d="m9.5 6.5 2.5-3 2.5 3"/>', helm: '<path d="M5 15a7 7 0 0 1 14 0v4H5z"/><path d="M9 19v-4h6v4"/>',
  chest: '<path d="M8 4 4 7v5l3 1v7h10v-7l3-1V7l-4-3-4 2z"/>', arms: '<path d="M8 21V11l-2-3V4h12v4l-2 3v10z"/>', legs: '<path d="M7 3h10l-1 18h-3l-1-11-1 11H8z"/>',
  weapon: '<path d="M14.5 3.5h6v6L10 20l-3-3zM5 16l3 3M3.5 20.5 6 18"/>', undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-1" transform="translate(0 -4)"/>',
  frames: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 6v12M11 6v12M15 6v12"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', folder: '<path d="M3 6h7l2 2h9v11H3z"/>',
};
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  if (ART[name]) { s.classList.add('art'); s.innerHTML = `<image href="Assets/Icons/UI/${ART[name]}.png" width="24" height="24" preserveAspectRatio="xMidYMid meet"/>`; }
  else s.innerHTML = P[name] || '';
  return s;
}

// ---- layer: sheets and snackbar ----
const layer = () => document.getElementById('layer');
const stack = [];

/**
 * Open a bottom sheet. Returns {el, body, close}. build(sheet) fills it.
 * opts: { title, tall, onClose, head: extra head nodes, foot: footer nodes }
 */
export function sheet(opts = {}) {
  const scrim = h('div.scrim');
  const titleEl = h('h2', opts.title || '');
  const closeBtn = h('button.icon-btn', { 'aria-label': 'Close', onclick: () => close() }, icon('close'));
  const body = h('div.sheet-body');
  const el = h('section.sheet' + (opts.tall ? '.tall' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || 'Sheet' },
    h('div.sheet-grab'), h('div.sheet-head', titleEl, opts.head || null, closeBtn), opts.top || null, body, opts.foot ? h('div.sheet-foot', opts.foot) : null);
  const prevFocus = document.activeElement;
  let closed = false;
  function close(reason) {
    if (closed) return; closed = true;
    el.classList.remove('in'); scrim.classList.remove('in');
    setTimeout(() => { el.remove(); scrim.remove(); }, 240);
    const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
    if (reason !== 'back' && pushed) { ignorePop++; history.back(); }
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    opts.onClose && opts.onClose(reason);
  }
  scrim.addEventListener('click', () => close('scrim'));
  // drag down on the grab/head to dismiss
  let y0 = null, dy = 0;
  const head = el.querySelector('.sheet-head'), grab = el.querySelector('.sheet-grab');
  for (const t of [head, grab]) {
    t.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; el.style.transition = 'none'; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${dy}px)`; });
    t.addEventListener('pointerup', () => { if (y0 == null) return; el.style.transition = ''; el.style.transform = ''; y0 = null; if (dy > 90) close('drag'); });
  }
  layer().append(scrim, el);
  let pushed = false;   // a sandboxed frame may refuse history entries; then back just isn't wired
  try { history.pushState({ sheet: stack.length + 1 }, ''); pushed = true; } catch { /* ignore */ }
  requestAnimationFrame(() => { scrim.classList.add('in'); el.classList.add('in'); });
  const api = { el, body, close, setTitle: (t) => { titleEl.textContent = t; } };
  stack.push(api);
  return api;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close('esc'); });
let ignorePop = 0;   // Android back closes the top sheet; closing a sheet otherwise pops its history entry
window.addEventListener('popstate', () => { if (ignorePop) { ignorePop--; return; } if (stack.length) stack[stack.length - 1].close('back'); });

/** Action list sheet: items = [{label, icon, danger, onclick}] */
export function actions(title, items) {
  const s = sheet({ title });
  s.body.append(h('div.list', items.map((it) => h('button.slot', {
    onclick: () => { s.close(); it.onclick(); }, class: it.danger ? 'btn-danger' : '',
  }, h('span.icon-btn', { style: { color: it.danger ? 'var(--bad)' : 'var(--text)' } }, icon(it.icon || 'right')),
  h('span.slot-name', { style: { color: it.danger ? 'var(--bad)' : '' } }, it.label)))));
  return s;
}

let snackEl = null, snackTimer = 0;
/** snack('Applied set', {undo: fn}) */
export function snack(text, opts = {}) {
  if (snackEl) { snackEl.remove(); clearTimeout(snackTimer); }
  const el = h('div.snack', { role: 'status' }, h('div.grow', text),
    opts.undo ? h('button.link', { onclick: () => { opts.undo(); dismiss(); } }, 'Undo') : null,
    opts.action ? h('button.link', { onclick: () => { opts.action.onclick(); dismiss(); } }, opts.action.label) : null);
  function dismiss() { el.classList.remove('in'); setTimeout(() => el.remove(), 200); if (snackEl === el) snackEl = null; }
  // keep clear of sheet footers and the optimizer's run button
  if (stack.length) el.style.bottom = 'calc(var(--safe-b) + 84px)';
  else if (document.querySelector('.run-bar')) el.style.bottom = 'calc(var(--nav-h) + var(--safe-b) + 128px)';
  layer().append(el); snackEl = el;
  requestAnimationFrame(() => el.classList.add('in'));
  snackTimer = setTimeout(dismiss, opts.ms || (opts.undo ? 5000 : 2500));
}

/** Press-and-hold repeat for stepper buttons. */
export function holdRepeat(btn, fn) {
  let t = 0, n = 0, fired = false;
  const stop = () => { clearTimeout(t); t = 0; };
  const tick = () => { if (!btn.isConnected || btn.disabled) return stop(); fn(); n++; t = setTimeout(tick, n < 4 ? 160 : n < 12 ? 90 : 45); };
  btn.addEventListener('pointerdown', (e) => { if (e.button) return; fired = true; n = 0; fn(); t = setTimeout(tick, 380);
    // a release anywhere ends the hold, even if a redraw moved the pointer off this button
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, stop, { once: true }); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) btn.addEventListener(ev, stop);
  btn.addEventListener('click', (e) => { if (fired) { fired = false; return; } fn(); });   // keyboard
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Numeric stepper. get() current value; set(v) commits. */
export function stepper({ value, min, max, onchange, label, small }) {
  const clampV = (v) => Math.max(min, Math.min(max, v));
  let cur = value;
  const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', value: String(value), 'aria-label': label,
    onfocus: (e) => e.target.select(),
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
    onchange: (e) => { const v = parseInt(e.target.value, 10); commit(Number.isFinite(v) ? v : cur); },
  });
  const dec = h('button', { type: 'button', 'aria-label': `Decrease ${label}` }, icon('minus'));
  const inc = h('button', { type: 'button', 'aria-label': `Increase ${label}` }, icon('plus'));
  function commit(v) { v = clampV(v); input.value = String(v); sync(v); if (v !== cur) { cur = v; onchange(v); } }
  function sync(v) { dec.disabled = v <= min; inc.disabled = v >= max; }
  holdRepeat(dec, () => commit(cur - 1)); holdRepeat(inc, () => commit(cur + 1));
  sync(value);
  const el = h('div.stepper' + (small ? '.sm' : ''), dec, input, inc);
  el.setValue = (v) => { cur = v; if (document.activeElement !== input) input.value = String(v); sync(v); };
  return el;
}

export function toggle({ checked, label, sub, onchange }) {
  const sw = h('span.switch', { role: 'switch', 'aria-checked': String(!!checked) });
  const row = h('button.toggle', { type: 'button', style: { border: 0, background: 'none', width: '100%', textAlign: 'left', padding: 0 },
    onclick: () => { const v = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(v)); onchange(v); } },
  h('div.grow', h('div', label), sub ? h('div.small.muted', sub) : null), sw);
  return row;
}

export function seg(options, value, onchange, cls = '') {
  return h('div.seg' + (cls ? '.' + cls : ''), { role: 'group' }, options.map((o) => h('button', {
    type: 'button', 'aria-pressed': String(o.value === value), class: o.cls || '',
    onclick: () => { if (o.value !== value) onchange(o.value); },
  }, o.label)));
}
