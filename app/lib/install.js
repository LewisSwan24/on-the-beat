// Putting the app on the home screen. Android's browsers hand over their own question once, early: it is kept from the moment
// this file loads, for when the person asks. An iPhone hands over nothing, so it is told how. Neither is ever offered unasked.

let ready = null;
globalThis.addEventListener?.('beforeinstallprompt', (e) => { e.preventDefault(); ready = e; });
globalThis.addEventListener?.('appinstalled', () => { ready = null; });

const isApple = (nav) => /iPad|iPhone|iPod/.test(nav.userAgent ?? '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
const isInstalled = () => !!globalThis.navigator?.standalone || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;

/** What can be done here: 'ask' (the browser's own question), 'how' (tell them), or null: installed already, or no way to. */
export function installWay(nav = globalThis.navigator ?? {}) {
  if (isInstalled()) return null;
  return ready ? 'ask' : isApple(nav) ? 'how' : null;
}

/** Puts the browser's question. True when they said yes. It can be put once. */
export async function askInstall() {
  const e = ready;
  ready = null;
  if (!e) return false;
  await e.prompt();
  return (await e.userChoice)?.outcome === 'accepted';
}
