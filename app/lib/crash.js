// A page that failed to draw. It is opened again by itself, but not over and over: at most AGAIN_MAX times in AGAIN_MS, and
// after that it is left to whoever is looking at it. What the phone keeps for the night is kept as it was.

const KEY = 'otb:crashed';
export const AGAIN_MS = 2 * 60_000;

/** Whether to open the page again by itself now; counts this crash. With no storage to count in, never. */
export function openAgain(max, { now = Date.now(), store = globalThis.sessionStorage } = {}) {
  try {
    const was = JSON.parse(store.getItem(KEY) ?? '[]').filter((t) => Number.isFinite(t) && now - t < AGAIN_MS);
    if (was.length >= max) return false;
    store.setItem(KEY, JSON.stringify([...was, now]));
    return true;
  } catch { return false; }
}
