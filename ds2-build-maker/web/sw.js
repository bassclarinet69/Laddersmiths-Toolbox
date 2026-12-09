// Offline support: precache the app shell, core and data; cache item icons as they are seen.
// Bump VERSION whenever any precached file changes.
const VERSION = 'v61-2026-12-09';
const SHELL = `shell-${VERSION}`, RUNTIME = 'runtime-v1';
const PRECACHE = [
  './', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-maskable.svg', 'css/app.css',
  'js/app.js', 'js/dom.js', 'js/store.js', 'js/catalog.js', 'js/picker.js', 'js/frames.js', 'js/util.js', 'js/opt-worker.js', 'js/consumables.js',
  'js/views/build.js', 'js/views/gear.js', 'js/views/optimize.js', 'js/views/damage.js', 'js/views/saves.js', 'js/views/settings.js',
  '../port/core/data.js', '../port/core/character.js', '../port/core/optimizer.js', '../port/core/format.js', '../port/core/damage.js',
  '../data/ds2_data.json', '../data/ds2_consumables.json', '../data/ds2_damage.json', '../data/ds2_frames.json',
];
// the stat icons js/sicons.js can show (tools/build_web.py checks this list against it)
const STAT_ICONS = ['Adaptability', 'Agility', 'Arms_Empty', 'Attunement', 'Bleed_Attack_Bonus', 'Bleed_Effect', 'Bleed_Resist', 'Bleed_Resist_Armor', 'Chest_Empty', 'Counter_Strength', 'Curse_Resist', 'Curse_Resist_Armor', 'Dark_Attack', 'Dark_Attack_Bonus', 'Dark_Defense', 'Dark_Defense_Armor', 'Dexterity', 'Durability', 'Endurance', 'Equipment_Load', 'Faith', 'Fire_Attack', 'Fire_Attack_Bonus', 'Fire_Defense', 'Fire_Defense_Armor', 'Gender', 'HP', 'Head_Empty', 'Intelligence', 'Item_Discovery', 'Legs_Empty', 'Lightning_Attack', 'Lightning_Attack_Bonus', 'Lightning_Defense', 'Lightning_Defense_Armor', 'Magic_Attack', 'Magic_Attack_Bonus', 'Magic_Defense', 'Magic_Defense_Armor', 'Mundane', 'Offhand_Empty', 'Petrify_Resist', 'Petrify_Resist_Armor', 'Physical_Attack', 'Physical_Attack_Dexterity', 'Physical_Attack_Strength', 'Physical_Defense', 'Physical_Defense_Armor', 'Physical_Defense_Slash', 'Physical_Defense_Slash_Armor', 'Physical_Defense_Strike', 'Physical_Defense_Strike_Armor', 'Physical_Defense_Thrust', 'Physical_Defense_Thrust_Armor', 'Poise', 'Poise_Armor', 'Poise_Damage', 'Poise_Total', 'Poison_Attack_Bonus', 'Poison_Effect', 'Poison_Resist', 'Poison_Resist_Armor', 'Ring_Empty', 'Rubbish', 'Soul_Level', 'Soul_Memory', 'Spell_Attunement_Slots', 'Spellcasting_Speed', 'Stability', 'Stamina', 'Strength', 'Vigor', 'Vitality', 'Weapon_Empty', 'Weight'];
PRECACHE.push('Assets/about.svg');
PRECACHE.push(...['arrow_down', 'cant_use', 'divider', 'inf_Base', 'inf_Bleed', 'inf_Dark', 'inf_Enchanted', 'inf_Fire', 'inf_Lightning', 'inf_Magic', 'inf_Mundane', 'inf_Poison', 'inf_Raw', 'quill'].map((f) => `Assets/Icons/UI/${f}.png`));
PRECACHE.push(...['build', 'gear', 'optimize', 'damage', 'saves', 'settings'].map((f) => `Assets/Icons/Nav/${f}.webp`));
PRECACHE.push(...STAT_ICONS.map((f) => `Assets/Icons/Stats/${f}.png`));
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  // icons: cache on first use
  if (url.pathname.includes('/Assets/')) {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = (await c.match(req)) || (await caches.match(req));   // stat icons are precached in the shell
      if (hit) return hit;
      const res = await fetch(req).catch(() => null);
      if (res && res.ok) c.put(req, res.clone());
      return res || new Response('', { status: 404 });
    }));
    return;
  }
  // shell: cache first, then network (navigations fall back to index.html)
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).catch(() =>
    req.mode === 'navigate' ? caches.match('index.html') : new Response('', { status: 504 }))));
});
