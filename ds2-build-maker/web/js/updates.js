// Android app only, and only if the user opts in: once a day, ask GitHub which release is the newest and offer it if
// this app is not that one. Off by default; the first launch of a release build asks once.
// The release workflow writes the app's own version to version.json; a build without it (the web app, a local
// build, a test build) never asks or checks. The request carries nothing about the user, their builds or their settings.
import { h, snack, sheet } from './dom.js';

const LATEST = 'https://api.github.com/repos/bassclarinet69/Laddersmiths-Toolbox/releases/latest';
const KEY = 'laddersmith.updates.v1', DAY = 24 * 60 * 60 * 1000;

async function appVersion() {
  try {
    const v = (await (await fetch('version.json')).json()).version;
    return typeof v === 'string' && /^\d+(\.\d+)*$/.test(v) ? v : null;   // test builds are named 0.0.N-dev
  } catch { return null; }
}

/** First launch of a release build: ask once whether to check for updates. Any answer, or closing the sheet, counts. */
export async function askAboutUpdates(store) {
  if (!window.Capacitor || store.get().settings.updateAsked || !(await appVersion())) return;
  const answer = (on) => { store.update((s) => { s.settings.updateAsked = true; s.settings.updateCheck = on; }); s.close('answered'); if (on) checkForUpdate(store); };
  const s = sheet({ title: 'Check for updates?', onClose: (why) => { if (why !== 'answered') store.update((st) => { st.settings.updateAsked = true; }); },
    foot: [h('button.btn', { type: 'button', onclick: () => answer(false) }, 'Not now'),
      h('button.btn.primary', { type: 'button', onclick: () => answer(true) }, 'Turn on')] });
  s.body.append(
    h('p', 'The app works fully offline and never goes online on its own.'),
    h('p', 'If you turn this on, once a day it asks GitHub whether a newer release exists and offers to download it. Nothing about you, your builds or your settings is sent.'),
    h('p.muted', 'If you install updates with Obtainium, you can leave this off. You can change it any time in Settings.'));
}

let running = false;
const HOUR = 60 * 60 * 1000;
const readLast = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const writeLast = (t) => { try { localStorage.setItem(KEY, String(t)); } catch { /* ignore */ } };

/** At most once per 24 hours: on launch and whenever the app comes back to the foreground. */
export async function checkForUpdate(store) {
  if (running || !window.Capacitor || !store.get().settings.updateCheck) return;
  const now = Date.now(), last = readLast();
  if (last <= now && now - last < DAY) return;   // a time in the future (clock moved back) counts as due
  running = true;
  try {
    const mine = await appVersion();
    if (!mine) return;
    let rel;
    try {
      const res = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(String(res.status));
      rel = await res.json();
    } catch {   // offline, GitHub down or rate-limited: try again in an hour rather than on every resume
      writeLast(now - DAY + HOUR); return;
    }
    writeLast(now);
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    // "latest" is the newest published release, so any other version than this app's is newer
    if (!/^\d+(\.\d+)*$/.test(latest) || latest === mine) return;
    const url = /^https:\/\/github\.com\//.test(rel.html_url) ? rel.html_url : 'https://github.com/bassclarinet69/Laddersmiths-Toolbox/releases/latest';
    snack(`Version ${latest} is available`, { ms: 15000, action: { label: 'Download', onclick: () => {
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click();
    } } });
  } finally { running = false; }
}

export function watchForUpdates(store) {
  setTimeout(() => { askAboutUpdates(store); checkForUpdate(store); }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(store); });
}
