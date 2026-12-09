// Frame data: one place that knows where per-weapon frame data comes from and how it is shown.
// It adds a "Frame data" tab to every weapon's detail sheet, so the Gear tab, the picker and
// the damage calculator all show it the same way.
//
// Data: data/ds2_frames.json, written by tools/extract_frames.py from "Dark Souls 2 Framedata v2.0".
//   { format: 'laddersmith-ds2-frames', version: 2,
//     moves: [{ id, label, group, notes? }], fields: [{ key, label }],
//     weapons: { name: { moves: [{ move, variant?, f: { key: value }, approx?: [keys], notes? }] } } }
// Values are the sheet's own. A key in `approx` was rounded up from a fractional frame count, so the
// game may be one frame off; such values carry a "±1" mark.
import { h, icon, seg } from './dom.js';
import { registerDetailTab } from './catalog.js';

let data = null, loading = null;
export function loadFrames() {
  if (!loading) loading = fetch(new URL('../../data/ds2_frames.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((j) => { data = j && j.version === 2 && j.weapons ? j : { moves: [], fields: [], weapons: {} }; return data; });
  return loading;
}
export const framesFor = (name) => (data ? data.weapons[name] || null : null);

const GROUPS = ['1H', '2H', 'Powerstance', 'Other'];
const GROUP_LABEL = { '1H': '1H', '2H': '2H', Powerstance: 'PS', Other: 'Other' };

// Left hand, not powerstanced. The sheet has no left-hand data (its raw animations are all right-hand);
// its notes say "offhand attacks are generally identical to mainhand attacks, other than weapons that
// parry with offhand l2 and the Majestic Greatsword". So the Left group repeats the 1H R1 / R2 rows as
// L1 / L2 under the 1H moves, with a parry for L2 where the sheet says so, and the Majestic Greatsword's own L rows.
const LEFT = { '1hr1': ['lh1', 'L1'], '1hr1b': ['lh1b', 'L1 (2nd)'], '1hr2': ['lh2', 'L2'], '1hr2b': ['lh2b', 'L2 (2nd)'] };
const LEFT_META = Object.fromEntries(Object.values(LEFT).map(([id, lbl]) => [id, { id, label: lbl, group: '1H', left: true }]));
const OFFHAND_PARRY = { 'Curved Sword': '1h curved swords parry in the offhand', Fist: '1h fist weapons parry in the offhand' };
const LEFT_NOTE = 'The sheet has no left-hand frame data. Its notes say offhand attacks are generally identical to mainhand attacks, other than weapons that parry with offhand L2 and the Majestic Greatsword, so the left-hand rows are the 1H R1 and R2 rows.';
function leftMoves(name, w) {
  const majestic = /^Majestic Greatsword [LR]$/.test(name);
  const heavySrc = majestic ? (data.weapons['Majestic Greatsword L'] || w) : w;
  const parry = OFFHAND_PARRY[w.cls];
  const out = [];
  for (const [src, [id]] of Object.entries(LEFT)) {
    const heavy = src.startsWith('1hr2');
    if (heavy && parry) {
      if (src === '1hr2') out.push({ move: id, variant: 'Parry', f: {}, notes: `${parry} (sheet note). The sheet has no frame data for the parry.` });
      continue;
    }
    for (const m of (heavy ? heavySrc : w).moves) if (m.move === src) out.push({ ...m, move: id });
  }
  return { moves: out, note: majestic ? `${LEFT_NOTE} The Majestic Greatsword\u2019s offhand heavy differs: L2 uses the sheet\u2019s \u201cMajestic Greatsword L\u201d rows.` : LEFT_NOTE };
}
let lastGroup = '1H';                              // kept while the app is open, across weapons

// Which startup the compact row shows. Accel is "triggered by doing another attack first", so second
// hits and the chain R1 (always cancelled out of an attack) show their accel startup.
const ACCEL_MOVES = new Set(['1hr1b', '1hr2b', 'lh1b', 'lh2b', 'chain', '2hr1b', '2hr2b', 'psl1b', 'pokeb']);
const FIRST_R1 = new Set(['1hr1', '2hr1']);       // their accel version only comes from quick attack
const startupKey = (m) => (ACCEL_MOVES.has(m.move) && m.f.accel != null ? 'accel' : 'startup');

// Field names, plainer than the sheet's column headers (same order as the sheet).
const LABELS = {
  startup: 'Startup', accel: 'Startup (accel)', lastCancel: 'Last cancel (feint)', active: 'Active',
  recRoll: 'Recovery → roll', recR1: 'Recovery → R1', recR2: 'Recovery → R2', recL1: 'Recovery → L1', recL2: 'Recovery → L2',
  stunRoll: 'Hitstun (until roll)', stunAttack: 'Hitstun (until attack)',
  haStart: 'Hyper armor from', haDur: 'Hyper armor frames', saStart: 'Super armor from', saDur: 'Super armor frames',
  ifStart: 'I-frames from', ifDur: 'I-frames', poiseReduction: 'Poise damage reduction', rcWindow: 'RC input window',
};
const label = (m, k) => (k === 'accel' && FIRST_R1.has(m.move) ? 'Startup (QA)' : LABELS[k] || k);
// Variant tags as the sheet writes them ("l2", "r2 extension") -> button names in capitals.
const variantTag = (v) => v.replace(/\b([lr])([12])\b/g, (_, a, b) => a.toUpperCase() + b).replace(/^./, (c) => c.toUpperCase());

const GLOSSARY = [
  ['Startup', 'Frames until the hit comes out.'],
  ['Startup (accel)', 'The faster version of the attack, used when it follows another attack: second hits are virtually always accel’d. Instant backstabs are not accel, they are instant.'],
  ['Startup (QA)', 'On a first R1 the accel version only comes from quick attack (or the torch speedy tech).'],
  ['Last cancel (feint)', 'The last frame of startup that can still be cancelled into a roll or backstep.'],
  ['Active', 'Frames the hitbox is out. Multi-hits list each hit with the gap in brackets: “5, (10), 5” is two hits of 5 frames, 10 apart.'],
  ['Recovery → roll / R1 / R2 / L1 / L2', 'Frames after the active frames until you can roll or start that attack. Recovery cancels use the cancel window of the attack you cancel into. Attack-to-attack recovery is uncertain for some moves, mainly R2s and L2s; roll recovery is not affected.'],
  ['Hitstun', 'How long the target is stunned on hit, until they can roll or attack. For multi-hits, the last hit. Hitstun isn\u2019t fully understood: most values should be accurate, but not for a hit that lands while the target is already in hitstun (the second hit of a combo, for example).'],
  ['Hyper / super armor, I-frames', 'The first frame and the length of each window. Backstab grabs are invulnerable instead of hyper armored.'],
  ['Poise damage reduction', 'How much less poise damage you take during hyper armor.'],
  ['RC input window', 'The window to recovery-cancel into this attack from another (not to cancel this attack’s recovery). “RC Impossible” when there is none.'],
  ['Chain R1', 'An attack with the other hand, cancelled out of an attack, when you have the stats to powerstance but are not powerstancing. It comes out accel\u2019d, as it follows an attack. Most chain R1s are weaker than the normal R1 or sidegrades (slower animation speed or less hitstun). Chain heavies and follow-ups are the same as the normal attacks.'],
];

const val = (m, k) => {
  const v = m.f[k];
  if (v == null) return h('span.fd-none', '—');
  const approx = m.approx && m.approx.includes(k);
  return h('span.fd-v' + (typeof v === 'string' ? '.fd-text' : ''), String(v), approx ? h('sup.fd-pm', { title: 'Rounded up: may be one frame off' }, '±1') : null);
};

// The sheet keeps a weapon's unique L2 under its R2 tab, as variant "l2" (or "l2, AoE"): show it as its own move.
const isL2 = (m) => /^l2\b/.test(m.variant || '');
const moveName = (m, meta) => (isL2(m) ? 'L2' : meta.label);
const moveTag = (m) => (isL2(m) ? m.variant.replace(/^l2,?\s*/, '') : m.variant || '');

function moveRow(m, meta, moveNotes) {
  const sk = startupKey(m), tag = moveTag(m);
  const row = h('div.fd-move', { role: 'button', tabindex: 0, 'aria-expanded': 'false' },
    h('div.fd-name', moveName(m, meta), tag ? h('span.fd-var', variantTag(tag)) : null, m.notes ? icon('info', 'fd-ni') : null),
    h('div.fd-c', val(m, sk), sk === 'accel' ? h('div.fd-tag', 'accel') : null),
    h('div.fd-c', val(m, 'active')), h('div.fd-c', val(m, 'recRoll')), h('div.fd-chev', { 'aria-hidden': 'true' }, icon('chevron')));
  let more = null;
  const flip = () => {
    const open = row.getAttribute('aria-expanded') !== 'true';
    row.setAttribute('aria-expanded', String(open));
    if (!open) { more.remove(); more = null; return; }
    more = h('div.fd-more',
      h('dl.fd-all', Object.keys(m.f).map((k) => h('div.fd-kv', h('dt', label(m, k)), h('dd', val(m, k))))),
      m.notes ? m.notes.split('\n').map((n) => h('p.fd-note', n)) : null,
      moveNotes.map((n) => h('p.fd-note.fd-gnote', n)));
    row.after(more);
  };
  row.addEventListener('click', flip);
  row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  return row;
}

const stripe = (rows) => rows.map((r, i) => (i % 2 && r.classList.add('fd-alt'), r));

export function frameTable(name) {
  const box = h('div.fd');
  const paint = () => {
    const w = framesFor(name);
    if (!w || !w.moves.length) {
      box.replaceChildren(h('div.empty-state', { style: { padding: '16px 8px' } }, icon('frames'),
        h('div', 'No frame data for this weapon.'),
        h('div.small', 'The frame data sheet covers melee weapons, fists and some catalyst weapons, not shields, bows, crossbows, staves, chimes or flames.')));
      return;
    }
    const meta = { ...Object.fromEntries(data.moves.map((m) => [m.id, m])), ...LEFT_META };
    const left = leftMoves(name, w);
    const all = [...w.moves, ...left.moves];
    const have = GROUPS.filter((g) => all.some((m) => meta[m.move]?.group === g));
    let group = have.includes(lastGroup) ? lastGroup : have[0];
    const list = h('div.fd-list'), bar = h('div.fd-groups');
    const fill = () => {
      if (have.length > 1) bar.replaceChildren(seg(have.map((g) => ({ value: g, label: GROUP_LABEL[g] })), group,
        (g) => { group = lastGroup = g; fill(); }, 'seg-sm'));
      const order = [...data.moves.map((m) => m.id), ...Object.keys(LEFT_META)];
      const rank = (m) => (isL2(m) ? order.indexOf(m.move + 'b') + 0.5 : order.indexOf(m.move));   // L2 after R2 (2nd)
      const moves = all.filter((m) => meta[m.move].group === group)
        .sort((a, b) => rank(a) - rank(b));
      list.replaceChildren(
        h('div.fd-move.fd-head', h('div.fd-name', 'Move'), h('div.fd-c', 'Startup'), h('div.fd-c', 'Active'), h('div.fd-c', 'Recovery'), h('div')),
        ...stripe(moves.filter((m) => !meta[m.move].left).map((m) => moveRow(m, meta[m.move], meta[m.move].notes || []))),
        ...(group === '1H' && left.moves.length ? [h('div.fd-sub', 'Left hand, not powerstanced'),
          ...stripe(left.moves.map((m) => moveRow(m, meta[m.move], []))), h('p.fd-note.fd-gnote.fd-left', left.note)] : []));
    };
    box.replaceChildren(...[      // replaceChildren would print a null as text
      have.length > 1 ? bar : null,
      h('div.fd-hint', icon('info'), 'Tap a move to open every field and its notes'),
      list,
      h('p.fd-legend', 'Frames at 60 fps. Recovery is until you can roll. Second hits and chains show their accel startup. ', h('sup.fd-pm', '±1'),
        ' rounded up from a fractional frame count: the game may be one frame off. Hitstun is for a target not already in hitstun; see What the fields mean.'),
      h('details.fd-gloss', h('summary', 'What the fields mean'),
        h('dl', GLOSSARY.flatMap(([t, d]) => [h('dt', t), h('dd', d)])))].filter(Boolean));
    fill();
  };
  if (data) paint(); else { box.append(h('div.muted.small', 'Loading…')); loadFrames().then(paint); }
  return box;
}

registerDetailTab('weapons', { id: 'frames', label: 'Frame data', order: 10, render: ({ name }) => frameTable(name) });
