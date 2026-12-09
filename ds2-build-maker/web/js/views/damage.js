// Damage tab: weapon attack rating from the current build, a port of the "Dark Souls 2 Damage
// Calculator v2.44" sheet (port/core/damage.js; differences in port/DAMAGE.md). Pick a weapon, its
// infusion, upgrade and buff; stats, rings, gauntlets and carry capacity come from the build.
import { sico } from '../sicons.js';
import { h, icon, stepper, toggle, seg, sheet, clear } from '../dom.js';
import { itemIcon, isNone, metaLine, openDetail } from '../catalog.js';
import { openPicker } from '../picker.js';
import { frameTable } from '../frames.js';
import { loadDamage, damageContext, levelUsed, requirementStatus, arFor, weaponInfo, canBuff, canTumble, BALMS, flynnCorrection } from '../../../port/core/damage.js';

let DD = null, loading = null, loadError = false;
function loadDD() {
  loading ||= fetch(new URL('../../../data/ds2_damage.json', import.meta.url))
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((j) => { DD = loadDamage(j); })
    .catch(() => { loadError = true; loading = null; });
  return loading;
}

export const DAMAGE_DEFAULTS = { weapon: 'None', inf: 'Base', level: 10, buff: 'None', balm: 'None', oath: false, broken: false, tumble: false };
const BALM_OPTS = [{ value: 'None', label: 'None' }, ...Object.entries(BALMS).map(([n, s]) => ({ value: n, label: s.toUpperCase() }))];

const ELEMENTS = [
  ['physical', 'Physical', 'phys', [['V', 'Base'], ['W', 'STR scaling'], ['X', 'DEX scaling'], ['Y', 'INT scaling (Enchanted)'], ['Z', 'Mundane scaling'],
    ['AA', 'Fixed bonus'], ['AB', 'Ring of Blades'], ['AC', 'Sacred Oath'], ['AD', "Flynn's Ring"]]],
  ['magic', 'Magic', 'magic', [['AE', 'Base'], ['AF', 'Scaling'], ['AG', 'Buff'], ['AH', 'Sorcery Clutch Ring']]],
  ['lightning', 'Lightning', 'lightning', [['AI', 'Base'], ['AJ', 'Scaling'], ['AK', 'Buff'], ['AL', 'Lightning Clutch Ring']]],
  ['fire', 'Fire', 'fire', [['AM', 'Base'], ['AN', 'Scaling'], ['AO', 'Buff'], ['AP', "King's Ring"], ['AQ', 'Fire Clutch Ring']]],
  ['dark', 'Dark', 'dark', [['AR', 'Base'], ['AS', 'Scaling'], ['AT', 'Buff'], ['AU', 'Dark Clutch Ring']]],
];
const STATUS = [
  ['poison', 'Poison', 'poison', [['AV', 'Base'], ['AW', 'Scaling'], ['AX', 'Buff'], ['AY', 'Crest of the Rat'], ['AZ', 'Sanctum Soldier Gauntlet']]],
  ['bleed', 'Bleed', 'bleed', [['BA', 'Base'], ['BB', 'Scaling'], ['BC', 'Buff'], ['BD', 'Crest of Blood'], ['BE', 'Shadow Gauntlets']]],
];
// Buff names as the sheet spells them (saved builds keep those); shown tidied.
const buffLabel = (n) => n.replace(/\s+%/, '%').replace(/ resin$/, ' Resin');
// Staves, chimes and pyromancy flames: the sheet's CatalystAR page "allows you to set up catalysts for the
// SpellDamage page", so each element is the spell attack for spells of that element. They do not add up.
const isCatalyst = (DD, name) => { const w = DD.weapons.get(name); return !!w && (w.cat === 'Staff' || w.cat === 'Chime' || /Pyromancy Flame$/.test(name)); };
const n2 = (v) => (Math.round(v * 100) / 100).toString();
const pct = (v) => (v * 100).toFixed(2) + '%';   // the sheet shows status buildup as a percentage
// Scaling: [key in weaponAR().scaling, label, icon, sheet term it feeds, the stat(s) behind its attack bonus]
const SCALING = [['str', 'STR', 'bonus.str', 'W', 'STR'], ['dex', 'DEX', 'bonus.dex', 'X', 'DEX'], ['int', 'INT', 'bonus.magic', 'Y', 'INT (Enchanted)'],
  ['mundane', 'Mundane', 'mundane', 'Z', 'Lowest stat'], ['magic', 'Magic', 'bonus.magic', 'AF', 'INT'], ['lightning', 'Lightning', 'bonus.lightning', 'AJ', 'FTH'],
  ['fire', 'Fire', 'bonus.fire', 'AN', 'INT + FTH'], ['dark', 'Dark', 'bonus.dark', 'AS', 'Lower of INT, FTH'], ['poison', 'Poison', 'bonus.poison', 'AW', 'DEX, ADP'],
  ['bleed', 'Bleed', 'bonus.bleed', 'BB', 'DEX, FTH']];
const STATUS_KEYS = new Set(['poison', 'bleed']);

export default {
  id: 'damage', label: 'Damage', icon: 'damage', art: 'damage',
  render(ctx, view) {
    // Most changes redraw the tab. An upgrade-level step only swaps the parts below and around the setup card, so the
    // − / + button being held stays in the page and press-and-hold repeats like the stat steppers.
    const draw = (root) => {
    const { store } = ctx;
    if (!DD) {
      root.append(h('div.empty-state', loadError ? 'Could not load the damage data. Check your connection and try again.'
        : h('div', h('div.spinner', { style: { margin: '40px auto 10px' } }), 'Loading damage data…')));
      if (!loadError) loadDD().then(() => ctx.rerender());
      return;
    }
    const st = store.get(), b = st.build;
    const dm = { ...DAMAGE_DEFAULTS, ...(st.damage || {}) };
    const set = (patch, why = 'damage') => store.update((s) => { s.damage = { ...DAMAGE_DEFAULTS, ...(s.damage || {}), ...patch }; }, why);
    const W = DD.weapons.get(dm.weapon);
    const equipped = b.weapons.filter((n, i, a) => !isNone(n) && a.indexOf(n) === i);

    const pick = () => openPicker({ kind: 'weapons', current: dm.weapon, title: 'Weapon', detailTab: 'frames', onpick: (n) => choose(n) });
    const choose = (n) => {
      const w = DD.weapons.get(n);
      set({ weapon: n, inf: w && w.infusions.includes(dm.inf) ? dm.inf : (w ? w.infusions[0] : 'Base') }, 'redraw');
    };

    root.append(h('div.sec-title', 'Weapon'),
      h('div.card', h('button.slot', { onclick: pick }, itemIcon('weapons', dm.weapon, 46),
        h('div.grow', h('div.slot-label', 'Selected'), h('div.slot-name', isNone(dm.weapon) ? 'Choose a weapon' : dm.weapon),
          h('div.slot-meta', isNone(dm.weapon) ? 'Any weapon, equipped or not' : metaLine('weapons', dm.weapon))),
        icon('right'))));
    if (equipped.length) root.append(h('div.chips', { style: { marginTop: '10px' } }, h('span.small.muted', { style: { alignSelf: 'center' } }, 'Equipped:'),
      equipped.map((n) => h('button.chip', { 'aria-pressed': String(n === dm.weapon), onclick: () => choose(n) }, n))));

    if (isNone(dm.weapon)) return;
    if (!W) { root.append(h('div.card.card-pad.small.muted', { style: { marginTop: '12px' } }, 'This item has no attack rating in the calculator data.')); return; }

    const inf = W.infusions.includes(dm.inf) ? dm.inf : W.infusions[0];
    const row = W.rows.get(inf), info = weaponInfo(DD, row);
    const J = levelUsed(DD, row, dm.level);
    const buffIdx = Math.max(0, DD.buffs.findIndex((x) => x.name === dm.buff));
    const buffOk = (i) => (dm.tumble ? canTumble : canBuff)(DD, row, i);   // tumblebuff: any spell or weapon buff, not resins
    const buff = buffOk(buffIdx) ? buffIdx : 0;
    const tumbled = buff > 0 && !canBuff(DD, row, buff);
    const dctx = damageContext(DD, ctx.character(), b, { balm: dm.balm, oath: dm.oath, broken: dm.broken });
    const res = arFor(DD, row, dctx, J, buff);
    const fc = flynnCorrection(DD, dm.weapon, row, dctx, J, buff);

    // ---- setup ----
    const infChips = h('div.chips', { role: 'radiogroup', 'aria-label': 'Infusion' }, W.infusions.map((x) => h('button.chip', {
      role: 'radio', 'aria-checked': String(x === inf), 'aria-pressed': String(x === inf), onclick: () => set({ inf: x }) },
      h('img.inf-art', { src: `Assets/Icons/UI/inf_${x}.png`, alt: '', width: 22, height: 22, draggable: false }), x)));
    const lvl = stepper({ value: Math.min(dm.level, info.maxLevel), min: 0, max: info.maxLevel, label: 'Upgrade level', small: true, onchange: (v) => set({ level: v }, 'dmg-level') });
    const buffName = buff ? buffLabel(DD.buffs[buff].name) : 'None';
    const buffBtn = h('button.slot', { onclick: () => openBuffs(row, buff, dm.tumble, (i) => set({ buff: DD.buffs[i].name })) },
      h('div.grow', h('div.slot-label', 'Buff'), h('div.slot-name', buffName),
        dm.buff !== 'None' && !buff ? h('div.slot-meta', buffIdx && canTumble(DD, row, buffIdx)
          ? `${buffLabel(dm.buff)} can't go on this weapon. Turn on Tumblebuff to apply it anyway.`
          : `${buffLabel(dm.buff)} can't go on this weapon, and resins can't be tumblebuffed.`)
          : tumbled ? h('div.slot-meta', 'Applied with the tumblebuff glitch') : null), icon('right'));
    root.append(h('div.sec-title', 'Setup'), h('div.card.card-pad.dmg-setup',
      h('div.small.muted', 'Infusion'), infChips,
      h('div.dmg-line', h('div.grow', h('div', 'Upgrade'), h('div.small.muted.lvl-label', `+${J} of +${info.maxLevel}`)), lvl),
      buffBtn,
      toggle({ checked: dm.tumble, label: 'Tumblebuff', sub: 'Glitch: any spell or weapon buff on any weapon (not resins)', onchange: (v) => set({ tumble: v }) }),
      h('div.dmg-stack', h('div', h('span', 'Balm'), h('span.small.muted', '  +5 to one stat, one at a time')),
        seg(BALM_OPTS, BALMS[dm.balm] ? dm.balm : 'None', (v) => set({ balm: v }), 'seg-sm')),
      toggle({ checked: dm.oath, label: 'Sacred Oath', sub: 'Physical AR bonus from the miracle', onchange: (v) => set({ oath: v }) }),
      toggle({ checked: dm.broken, label: 'Broken weapon', sub: 'Base damage drops to 0', onchange: (v) => set({ broken: v }) })));

    // ---- result ----
    const big = (k, label) => h('div.ar-cell', { class: res.ar[k] ? '' : 'zero' }, h('span', sico('atk.' + k, { size: 20 }), label), h('b', String(res.ar[k])));
    const statusLine = STATUS.filter(([k]) => res.ar[k]).map(([k, label]) => h('div.ar-status', h('span', sico('atk.' + k, { size: 20 }), label), h('b', pct(res.ar[k]))));
    const rq = requirementStatus(DD, row, dctx.stats);
    const unmet = ['str', 'dex', 'int', 'fth'].filter((k) => rq.status[k] === 'unmet').map((k) => k.toUpperCase());
    const twoHand = rq.status.str === 'two-hand';
    const REQ_LABEL = { ok: '', 'two-hand': 'Two-hand only', unmet: 'Not met' };
    const reqs = h('div.reqs', ['str', 'dex', 'int', 'fth'].map((k) => h('div', { class: 'req ' + rq.status[k] },
      h('span', sico(k, { size: 16 }), k.toUpperCase()), h('b', String(rq.req[k])), h('i', `you ${dctx.stats[k]}`), rq.status[k] !== 'ok' ? h('em', REQ_LABEL[rq.status[k]]) : null)));
    const cat = isCatalyst(DD, dm.weapon);
    const setupLine = `${inf} +${J}${buff ? ' · ' + buffName : ''}${dm.broken ? ' · broken' : ''}`;
    root.append(h('div.sec-title', cat ? 'Spell attack' : 'Attack rating'),
      h('div.card.card-pad.ar-card',
        cat ? h('div.ar-total', h('div', h('span', 'Catalyst'), h('div.small.muted', setupLine),
          h('div.small.muted.cat-note', 'Each element is the spell attack for spells of that element, so they don\u2019t add up to one total.')))
          : h('div.ar-total', h('div', h('span', 'Total'), h('div.small.muted', setupLine)), h('b', String(res.ar.total))),
        h('div.ar-grid', ELEMENTS.map(([k, l]) => big(k, l))),
        statusLine.length ? h('div.ar-statuses', statusLine) : null,
        fc ? h('div.flynn-note', { class: fc.arrows ? 'ranged' : '' },
          h('div.flynn-head', h('span', fc.arrows ? 'Arrow and critical damage' : 'Critical damage'),
            h('b', `${fc.ar.total}`, fc.ar.total !== fc.ar.physical ? h('i', ` (physical ${fc.ar.physical})`) : null)),
          h('div.small.muted', `Flynn's Ring shows +${n2(fc.bonus)} on the AR above, but does not increase ${fc.arrows ? 'the actual damage of arrows or ' : ''}any form of critical damage. This is the AR without it.`)) : null,
        scalingBlock(res, J),
        h('div.small.muted', { style: { marginTop: '10px' } }, 'Requirements'), reqs,
        unmet.length ? h('div.req-warn', icon('info'), h('span', cat ? `${unmet.join(' and ')} not met. In game this significantly reduces the damage of spells cast with it; the sheet has no formula for that, so the values above are full.` : `${unmet.join(' and ')} not met. In game the weapon attacks slower and does significantly less damage; the sheet has no formula for that penalty, so the AR above is the full value.`))
          : twoHand ? h('div.req-warn.mild', icon('info'), h('span', 'STR is met only when two-handing (the requirement halves). One-handed, the game\u2019s unmet-requirement penalty applies.')) : null,
        breakdown(res)));

    // ---- what the build contributes ----
    const ringBits = [dctx.rob ? 'Ring of Blades' : '', dctx.flynn ? `Flynn's Ring +${n2(dctx.flynn)} (capacity ${n2(dctx.capacity)})` : '',
      ...Object.entries({ sorc: 'Sorcery Clutch', lit: 'Lightning Clutch', king: "King's Ring", fire: 'Fire Clutch', dark: 'Dark Clutch', rat: 'Crest of the Rat', blood: 'Crest of Blood', sanct: 'Sanctum Soldier Gauntlet', shadow: 'Shadow Gauntlets' })
        .filter(([k]) => dctx.n[k]).map(([, v]) => v)].filter(Boolean);
    const B = dctx.bonus;
    root.append(h('div.sec-title', 'From your build'), h('div.card.card-pad',
      h('div.kv3', [['STR', dctx.stats.str, 'str'], ['DEX', dctx.stats.dex, 'dex'], ['INT', dctx.stats.int, 'int'], ['FTH', dctx.stats.fth, 'fth'], ['ADP', dctx.stats.adp, 'adp'], ['Lowest stat', Math.min(...Object.values(dctx.stats)), 'lowest']]
        .map(ikv)),
      h('div.small.muted', { style: { margin: '12px 0 6px' } }, 'Attack bonuses'),
      h('div.kv3', [['STR', B.str, 'bonus.str'], ['DEX', B.dex, 'bonus.dex'], ['Magic', B.magic, 'bonus.magic'], ['Lightning', B.lightning, 'bonus.lightning'], ['Fire', B.fire, 'bonus.fire'],
        ['Dark', B.dark, 'bonus.dark'], ['Poison', B.poison, 'bonus.poison'], ['Bleed', B.bleed, 'bonus.bleed'], ['Mundane', B.mundane, 'mundane']]
        .map(ikv)),
      h('div.small.muted', { style: { marginTop: '12px' } }, ringBits.length ? 'Active: ' + ringBits.join(' · ') : 'No rings or gauntlets that change AR')));

    // ---- weapon facts and frame data ----
    root.append(h('div.sec-title', 'Weapon stats'), h('div.card.card-pad', h('div.kv3',
      [['Weight', n2(info.weight), 'weight'], ['Durability', info.durability, 'durability'], ['Counter', `×${n2(info.counter)}`, 'counter'],
        ['Poise dmg PvE', n2(info.poiseDamage.pve), 'poiseDamage'], ['Poise dmg PvP', n2(info.poiseDamage.pvp), 'poiseDamage'], ['Posture', n2(info.posture)]]
        .map(ikv))),
    h('div', h('div.sec-title', 'Frame data', h('button.link', { onclick: () => openDetail('weapons', dm.weapon, { tab: 'frames' }) }, 'Open')),
      h('div.card.card-pad', frameTable(dm.weapon))));
    };
    draw(view);
    return {
      update(why) {
        const live = view.querySelector('.dmg-setup');
        if (why === 'dmg-level' && live) {
          const tmp = h('div'); draw(tmp);
          const fresh = tmp.querySelector('.dmg-setup');
          if (fresh && tmp.children.length === view.children.length) {
            live.querySelector('.lvl-label').textContent = fresh.querySelector('.lvl-label').textContent;
            const kids = [...tmp.children];
            [...view.children].forEach((c, i) => { if (c !== live) c.replaceWith(kids[i]); });
            return;
          }
        }
        const y = view.scrollTop; clear(view); draw(view); view.scrollTop = y;
      },
    };
  },
};

// What each attack bonus adds through this weapon's scaling at this upgrade: the share of the bonus, and what it gives.
function scalingBlock(res, J) {
  const rows = SCALING.filter(([k]) => res.scaling[k] > 0);
  const head = h('div.small.muted', { style: { marginTop: '12px' } }, `Scaling at +${J}`);
  if (!rows.length) return h('div', head, h('div.small.faint', { style: { marginTop: '4px' } }, 'No stat scaling: the AR is the same at any stats.'));
  return h('div', head, h('div.scale-grid', rows.map(([k, l, ic, term, from]) => {
    const add = res.terms[term];
    return h('div.scale-cell', { title: `${l} attack bonus (from ${from}) × ${(res.scaling[k] * 100).toFixed(1)}%` },
      h('span.ico-label', sico(ic, { size: 16 }), l),
      h('b', (res.scaling[k] * 100).toFixed(1) + '%'),
      h('i', (STATUS_KEYS.has(k) ? `+${pct(add * 0.002)} buildup` : `+${(Math.round(add * 10) / 10).toFixed(1)} AR`) + (from !== l ? ` · ${from}` : '')));
  })));
}

// a kv3 cell with an optional stat icon before its label
const ikv = ([l, v, ic]) => h('div', h('span.ico-label', ic ? sico(ic, { size: ic === 'lowest' ? 20 : 16 }) : null, l), h('b', String(v)));

let breakdownOpen = false;   // survives the redraw every change causes
function breakdown(res) {
  const body = h('div.ar-break', { hidden: !breakdownOpen });
  const fill = () => body.replaceChildren(...[...ELEMENTS, ...STATUS].map(([k, label, cls, terms]) => {
    const rows = terms.filter(([t]) => res.terms[t]);
    if (!rows.length) return null;
    const status = k === 'poison' || k === 'bleed';
    return h('div.ar-break-el', h('div.ar-break-head', h('span.ico-label', sico('atk.' + k, { size: 18 }), label),
      h('b', status ? `${n2(res.raw[k] / 0.002)} buildup` : n2(res.raw[k]))),
    rows.map(([t, l]) => h('div.ar-break-row', h('span', l), h('span', (res.terms[t] > 0 ? '+' : '') + n2(res.terms[t])))));
  }).filter(Boolean));
  const btn = h('button.sum-toggle', { type: 'button', 'aria-expanded': String(breakdownOpen), onclick: () => {
    breakdownOpen = !breakdownOpen; body.hidden = !breakdownOpen; btn.setAttribute('aria-expanded', String(breakdownOpen));
    btn.firstChild.textContent = breakdownOpen ? 'Hide breakdown' : 'Breakdown'; if (breakdownOpen) fill();
  } }, breakdownOpen ? 'Hide breakdown' : 'Breakdown', icon('chevron'));
  if (breakdownOpen) fill();
  return h('div', { style: { marginTop: '12px' } }, btn, body);
}

function openBuffs(row, current, tumble, onpick) {
  const s = sheet({ title: 'Buff' });
  const items = DD.buffs.map((x, i) => ({ i, name: buffLabel(x.name), ok: (tumble ? canTumble : canBuff)(DD, row, i), native: canBuff(DD, row, i), resin: x.type === 0 }));
  s.body.append(h('div.list', items.map((x) => h('button.slot', { disabled: !x.ok, 'aria-pressed': String(x.i === current),
    onclick: () => { s.close(); onpick(x.i); } },
  h('div.grow', h('div.slot-name', x.name), !x.ok ? h('div.slot-meta', tumble && x.resin ? "This weapon can't take it; resins can't be tumblebuffed" : "This weapon can't take it") : !x.native ? h('div.slot-meta', 'Tumblebuff only') : null),
  x.i === current ? icon('check') : null))));
  return s;
}
