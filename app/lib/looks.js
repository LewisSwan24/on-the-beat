// How the app looks and feels on this phone: language, text size, letters, contrast, movement, and the phone's own buzz. The
// person's own choices, kept for good beside their name (store.js) and told to nobody: the relay never hears of them.

import { setLang } from '../i18n/index.js';
import { setBuzz, setFlash, setStill } from './device.js';

export const TEXT = [['', 'Normal'], ['l', 'Large'], ['xl', 'Larger']];

/** What a phone starts with: its own language, and nothing changed. */
export const LOOKS = { lang: '', text: '', contrast: false, still: false, buzz: true, checkIn: true, hush: false, nudge: true, noSpoil: false, list: false, flash: false, saver: false, longer: false, easy: false, speak: false };

/** Choices as they may be kept: anything not one of ours is as a phone starts. */
export function looksOf(kept) {
  const k = kept && typeof kept === 'object' ? kept : {};
  return {
    lang: ['en', 'zh', 'hant'].includes(k.lang) ? k.lang : '',
    text: TEXT.some(([id]) => id === k.text) ? k.text : '',
    contrast: typeof k.contrast === 'boolean' ? k.contrast : !!globalThis.matchMedia?.('(prefers-contrast: more)').matches,   // as the phone itself is set, until chosen here
    still: k.still === true,
    buzz: k.buzz !== false,
    checkIn: k.checkIn !== false,
    hush: k.hush === true,
    nudge: k.nudge !== false,
    noSpoil: k.noSpoil === true,   // tonight's set list stays folded until it is asked for
    list: k.list === true,
    longer: k.longer === true,
    easy: k.easy === true,
    speak: k.speak === true,
    flash: k.flash === true,
    saver: typeof k.saver === 'boolean' ? k.saver : !!globalThis.navigator?.connection?.saveData,   // as the phone itself is set, until chosen here
  };
}

/** Puts the choices on the page. Called before a draw, so the words of that draw are already in the language chosen. */
export function applyLooks(looks) {
  setLang(looks.lang);
  setBuzz(looks.buzz);
  setFlash(looks.flash);
  setStill(looks.still);
  const root = globalThis.document?.documentElement;
  if (!root) return;
  const mark = (name, value) => (value ? root.setAttribute(name, value) : root.removeAttribute(name));
  mark('data-text', looks.text);
  mark('data-read', looks.easy ? 'easy' : '');
  mark('data-contrast', looks.contrast ? 'more' : '');
  mark('data-motion', looks.still ? 'less' : '');
}
