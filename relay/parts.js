// ON THE BEAT — a view, said in parts.
//
// A push works out each phone's whole view, and most of it is what that phone already holds: the quiz, the venue's
// lines, forty rows of which one moved. A phone that says `parts` when it joins is sent a whole view first and after
// that only what changed, in a `part` frame:
//
//   { t: 'part', set: { field: value }, rows: { list: { order: [handle], set: [row] } }, gone: [field] }
//
// `set` is a field said whole. `rows` is a list whose rows have handles: the rows that changed, and the order when that
// changed. A phone that does not ask (a page loaded before this) is sent whole views, as ever.
//
// A socket delivers in order or not at all, and a new socket starts from a whole view, so nothing is numbered.
// It lives in relay/ for the same reason as cards.js: both ends read it, so they cannot come to differ.

/** A list the rows of which can be said one by one: every one an object with its own handle. */
function rowsOf(value) {
  if (!Array.isArray(value) || !value.length) return null;
  const rows = new Map();
  for (const row of value) {
    if (typeof row?.handle !== 'string' || rows.has(row.handle)) return null;
    rows.set(row.handle, JSON.stringify(row));
  }
  return rows;
}

const allOf = (h) => '[' + [...h.rows.values()].join() + ']';

/** What a phone holds once it was sent `view`: field -> { rows } or { text }. */
export function heldOf(view) {
  const held = new Map();
  for (const [k, v] of Object.entries(view)) {
    if (v === undefined) continue;   // never sent, so never held
    const rows = rowsOf(v);
    held.set(k, rows ? { rows, order: [...rows.keys()].join() } : { text: JSON.stringify(v) });
  }
  return held;
}

/**
 * The frame that takes a phone from what it held to what it now should: its text, or '' when nothing changed. The text
 * is put together from what was already turned into JSON for comparing, so no row is written out twice.
 */
export function partFrame(was, held) {
  const set = [];
  const rows = [];
  for (const [k, h] of held) {
    const w = was.get(k);
    if (h.rows && w?.rows) {
      const changed = [...h.rows].filter(([id, text]) => w.rows.get(id) !== text).map(([, text]) => text);
      const moved = h.order !== w.order;
      if (!changed.length && !moved) continue;
      const some = '{' + (moved ? '"order":' + JSON.stringify([...h.rows.keys()]) + ',' : '') + '"set":[' + changed.join() + ']}';
      const all = allOf(h);
      // A list that changed nearly throughout is shorter said whole.
      if (some.length < all.length) rows.push(JSON.stringify(k) + ':' + some); else set.push(JSON.stringify(k) + ':' + all);
    } else {
      const text = h.text ?? allOf(h);
      if (w && !w.rows && w.text === text) continue;
      set.push(JSON.stringify(k) + ':' + text);
    }
  }
  const gone = [...was.keys()].filter((k) => !held.has(k));
  if (!set.length && !rows.length && !gone.length) return '';
  return '{"t":"part"' + (set.length ? ',"set":{' + set.join() + '}' : '') + (rows.length ? ',"rows":{' + rows.join() + '}' : '')
    + (gone.length ? ',"gone":' + JSON.stringify(gone) : '') + '}';
}

const fresh = (v) => (Array.isArray(v) ? [...v] : v && typeof v === 'object' ? { ...v } : v);

/**
 * The view a phone has after a part: a new object, and new lists and fields in it, as a whole view would bring, so what
 * a screen does on every view it still does. Null when the part does not fit what is held; the phone then asks again.
 */
export function withPart(view, part) {
  if (!view) return null;
  const next = Object.fromEntries(Object.entries(view).map(([k, v]) => [k, fresh(v)]));
  for (const k of part.gone ?? []) delete next[k];
  Object.assign(next, part.set ?? {});
  for (const [k, { order, set = [] }] of Object.entries(part.rows ?? {})) {
    if (!Array.isArray(next[k])) return null;
    const by = new Map(next[k].map((row) => [row.handle, row]));
    for (const row of set) by.set(row.handle, row);
    const list = (order ?? next[k].map((row) => row.handle)).map((h) => by.get(h));
    if (list.includes(undefined)) return null;
    next[k] = list;
  }
  return next;
}
