// Runs the optimizer off the main thread so the UI never freezes. Cancel = terminate().
import { loadData, FIXES_ALL } from '../../port/core/data.js';
import { optimize } from '../../port/core/optimizer.js';

let D = null;
const ready = fetch(new URL('../../data/ds2_data.json', import.meta.url)).then((r) => r.json()).then((j) => { D = loadData(j, FIXES_ALL); });

const PART = { helm: 'helms', chest: 'chests', arms: 'arms', legs: 'legs' };
self.onmessage = async (e) => {
  const { id, build, opt } = e.data;
  try {
    await ready;
    // exclusions are stored by name; the optimizer wants row indices
    const excluded = {};
    for (const [slot, names] of Object.entries(opt.excluded || {})) {
      const want = new Set(names);
      excluded[slot] = new Set(D.names[PART[slot]].map((n, i) => (want.has(n) ? i : -1)).filter((i) => i >= 0));
    }
    const t0 = performance.now();
    const results = optimize(D, build, { ...opt, excluded, limit: 50 });
    self.postMessage({ id, ok: true, ms: performance.now() - t0,
      results: results.map((r) => ({ score: r.score, names: r.names, values: r.values })) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
