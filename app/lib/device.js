import { BUZZ } from './buzzes.js';

// The phone's own hardware, each piece optional. Every one of these is missing
// on some phone, and the app works without all of them.

/** Keeps the screen on while the phone is the light. Returns a release. */
export function holdScreen() {
  let lock = null;
  let on = true;
  const take = async () => {
    if (!on || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; }
  };
  const again = () => { if (document.visibilityState === 'visible') take(); };
  take();
  document.addEventListener('visibilitychange', again);
  return () => {
    on = false;
    document.removeEventListener('visibilitychange', again);
    lock?.release().catch(() => {});
  };
}

/** Battery level 0..1 and whether it is charging, or null where the phone will not say. */
export async function battery() {
  try {
    const b = await navigator.getBattery?.();
    return b ? { level: b.level, charging: b.charging } : null;
  } catch {
    return null;
  }
}

// The person's own switches for the two below (app/lib/looks.js), over whatever the phone itself is set to.
let buzzOn = true;
let stillOn = false;
export const setBuzz = (on) => { buzzOn = on; };
export const setStill = (on) => { stillOn = on; };

// While the headline plays, for someone who asked for that: only what they asked the venue's team for gets through.
let hushOn = false;
export const setHush = (on) => { hushOn = on; };

/** One of BUZZ by its name, or a length in ms. `urgent` goes through the headline's hush. */
export const buzz = (what, { urgent = false } = {}) => {
  if (hushOn && !urgent) return;
  flash();
  if (!buzzOn) return;
  try { navigator.vibrate?.(BUZZ[what] ?? what); } catch { /* no motor */ }
};

/** Feels like this: whatever the switches say, since it was asked for. False where the phone has no motor to ask. */
export const canBuzz = () => typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
export const tryBuzz = (what) => { try { navigator.vibrate(BUZZ[what]); } catch { /* no motor */ } };

export const reducedMotion = () => stillOn || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The first recording format this browser can make, H.264 in MP4 first: every phone plays it, where an iPhone may not
 * play a WebM an Android phone made. Chrome on Android records MP4 now; an older one still makes WebM.
 */
export const CLIP_TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'];
export function clipType() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of CLIP_TYPES) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch { /* keep looking */ }
  }
  return null;
}

export const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** Where the phone is, once, or null: denied, no fix in time, or no GPS. Kept by the caller in memory only. */
export const locate = ({ timeout = 8000 } = {}) => new Promise((resolve) => {
  try {
    if (!navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout, maximumAge: 60_000 },
    );
  } catch { resolve(null); }
});

/** Granted before, so the venue screen may locate without a tap. */
export async function locationGranted() {
  try { return (await navigator.permissions?.query({ name: 'geolocation' }))?.state === 'granted'; } catch { return false; }
}
