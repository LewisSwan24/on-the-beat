// ON THE BEAT — the app's languages.
//
// Every word on the pages is written in English, where it is used. In another language it is looked up as it is drawn: the
// JSX runtime beside this file (vite.config.js jsxImportSource) passes each piece of text and each spoken label of an
// element through tr(). So the English stays the one source, a line nobody translated yet is drawn in English, and what is
// sent to the relay is never translated: a ready note tapped in one language is read in each phone's own.
//
// Words someone typed (a name, a note, a notice) are looked up too, and match only when they are exactly a line of the
// app's; an element marked translate="no" is left alone. The wristband speaks English only, so its words stay as its
// screen has them.

import { ZH } from './zh.js';
import { toHant } from './hant.js';

export const LANGS = [['en', 'English'], ['zh', '简体'], ['hant', '繁體']];
const BOOKS = { zh: () => ZH, hant: () => Object.fromEntries(Object.entries(ZH).map(([en, said]) => [en, toHant(said)])) };
/** The tag a page or a button in that language carries. */
export const langTag = (id) => TAGS[id] ?? id;
const TAGS = { zh: 'zh-Hans', hant: 'zh-Hant' };

let lang = 'en';
let exact = null;       // Map: a line -> its translation
let patterns = [];      // lines with places in them: { re, out, order }
const known = new Map();  // what tr() last said for a line, so a push does not walk the patterns again
const KNOWN_MAX = 2000;

// A place for what changes: {0} for any words, {0#} for a number or a time only, so "3 of 5" is never "Point of No Return".
// In what is said, {0!} puts the words back as they came: a name, or a notice somebody typed.
const PLACE = /\{\d#?\}/;
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The language a phone's own list of languages asks for: the first of ours in it. */
export function phoneLang(list = globalThis.navigator?.languages ?? []) {
  for (const l of list) {
    if (/^zh\b.*-(hant|tw|hk|mo)\b/i.test(String(l))) return 'hant';
    const two = String(l).slice(0, 2).toLowerCase();
    if (LANGS.some(([id]) => id === two)) return two;
  }
  return 'en';
}

/** Draws in `next` from here on: one of LANGS, or anything else for the phone's own. */
export function setLang(next) {
  lang = LANGS.some(([id]) => id === next) ? next : phoneLang();
  known.clear();
  exact = null;
  patterns = [];
  const book = BOOKS[lang]?.();
  if (book) {
    exact = new Map();
    for (const [en, said] of Object.entries(book)) {
      if (!PLACE.test(en)) { exact.set(en, said); continue; }
      const order = [];
      const re = en.split(/(\{\d#?\})/).map((part) => {
        const at = /^\{(\d)(#?)\}$/.exec(part);
        if (!at) return escaped(part);
        order.push(at[1]);
        return at[2] ? '([\\d:.,]+)' : '(.+?)';
      }).join('');
      patterns.push({ re: new RegExp('^' + re + '$', 's'), out: said, order, plain: en.replace(/\{\d#?\}/g, '').length });
    }
    // The line with the most words of its own is tried first, so "{0} waved at you" never takes a longer one's place.
    patterns.sort((a, b) => b.plain - a.plain);
  }
  if (globalThis.document?.documentElement) document.documentElement.lang = TAGS[lang] ?? lang;
  return lang;
}

export const langNow = () => lang;
/** Whether what is drawn now is Chinese, in either writing. */
export const inChinese = () => lang === 'zh' || lang === 'hant';

/** One of the app's own lines in a language of LANGS, whatever is drawn now: to show to somebody who reads another. */
const books = {};
export function lineIn(id, line) {
  books[id] ??= BOOKS[id]?.() ?? {};
  return books[id][line] ?? line;
}

/** A line in the language drawn now, or itself. */
export function tr(text) {
  if (!exact || typeof text !== 'string' || !/[A-Za-z]/.test(text)) return text;
  const had = known.get(text);
  if (had !== undefined) return had;
  const [, before, line, after] = /^(\s*)(.*?)(\s*)$/s.exec(text);
  let said = exact.get(line);
  if (said === undefined) {
    for (const p of patterns) {
      const m = p.re.exec(line);
      if (!m) continue;
      said = p.out.replace(/\{(\d)(!?)\}/g, (_, n, asIs) => {
        const got = m[p.order.indexOf(n) + 1] ?? '';
        return asIs || got === line ? got : tr(got);
      });
      break;
    }
  }
  const out = said === undefined ? text : before + said + after;
  if (known.size >= KNOWN_MAX) known.clear();
  known.set(text, out);
  return out;
}
