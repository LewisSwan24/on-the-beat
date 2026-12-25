// How long a message at the bottom of the screen stays, and how many of the night's news the phone remembers.

export const RECENT_KEPT = 30;

/** Milliseconds for a message: long enough to read it, more when there is something to tap, three times that when asked for. */
export function toastMs(text, action, longer = false) {
  const read = Math.min(6000, 1400 + String(text ?? '').length * 45);
  return Math.max(action ? 5000 : 2600, read) * (longer ? 3 : 1);
}
