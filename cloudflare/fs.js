// ON THE BEAT — the files the relay reads and writes, in a Durable Object.
//
// Two kinds. What ships with the relay (/otb/dist, /otb/relay/shows.json) is in files.gen.js and is read only. What the
// night writes (/data) is held in memory and kept in the object's own SQLite, so a restart reads it back. A file still
// being written (.tmp, .part) is in memory alone: the relay renames it over the real one when it is whole, and only that
// is stored. Just the calls relay/store.js and relay/server.js make are here.
//
// The night is stored sealed, under a key that goes when the night does (seal.js). What outlives a night is not. A night
// whose key is not there yet stays as it is, and is joined with what has happened since once it can be read.

import { FILES } from './files.gen.js';
import { joinNights } from './join-nights.js';

const CHUNK = 1_500_000;   // a SQLite value here may be 2 MB at most
const held = new Map();    // path -> Buffer, everything under /data
const shipped = new Map(); // path -> Buffer, decoded when first read
const dirs = new Set(['/data']);
const NIGHT = '/data/night.json';
const asleep = new Map();  // path -> Buffer: stored tonight, and its key not found yet. Neither read, nor written over, nor deleted
const LASTING = new Set(['/data/push-keys.json']);   // the relay's own keys to sign notifications with: nothing of a night
let sql = null;
let seal = null;
let owed = false;          // something held is not stored yet, for want of a key

const partial = (path) => /\.(tmp|part)$/.test(path);
const missing = (path) => Object.assign(new Error('ENOENT: no such file, ' + path), { code: 'ENOENT' });

/**
 * Opens /data on this object's storage, and reads what the last run kept there. Before the relay starts. When a night that
 * could not be read turns up later, `late.save()` has the relay write down the one it is in, and once both are stored as one,
 * `late.again()` starts it over on that.
 */
export async function mount(storage, sealed, late = {}) {
  sql = storage.sql;
  seal = sealed;
  owed = false;
  sql.exec('CREATE TABLE IF NOT EXISTS files (path TEXT, part INTEGER, data BLOB, PRIMARY KEY (path, part)) WITHOUT ROWID');
  held.clear();
  asleep.clear();
  const parts = new Map();
  for (const { path, data } of sql.exec('SELECT path, data FROM files ORDER BY path, part')) {
    if (!parts.has(path)) parts.set(path, []);
    parts.get(path).push(Buffer.from(data));
  }
  // The night first: its key is the one to look for.
  const files = [...parts].map(([path, list]) => [path, Buffer.concat(list)]).sort(([a], [b]) => (b === NIGHT) - (a === NIGHT));
  await seal.find(files.map(([, buf]) => buf));
  for (const [path, buf] of files) {
    const plain = LASTING.has(path) ? buf : seal.open(path, buf);
    if (plain) held.set(path, plain); else if (seal.waits(buf)) asleep.set(path, buf); else sql.exec('DELETE FROM files WHERE path = ?', path);   // another night's: nobody can read it
  }
  seal.onKey(storeAll);
  seal.onGone(() => {
    for (const path of asleep.keys()) if (!held.has(path)) sql.exec('DELETE FROM files WHERE path = ?', path);
    asleep.clear();
  });
  seal.onFound(async () => {
    late.save?.();
    const was = new Map([...asleep].map(([path, buf]) => [path, seal.open(path, buf)]).filter(([, buf]) => buf));
    asleep.clear();
    for (const [path, buf] of was) if (path !== NIGHT && !held.has(path)) held.set(path, buf);
    const night = joined(was.get(NIGHT), held.get(NIGHT));
    if (night) held.set(NIGHT, night);
    storeAll();
    if (late.again) sql = null;   // what is stored is whole: the relay that goes now writes nothing more over it
    await late.again?.();
  });
  // What a version before the key stored, as it was: not left so until somebody happens to write it again.
  if (files.some(([path, buf]) => !LASTING.has(path) && held.get(path) === buf)) storeAll();
}

/** Both halves of tonight as one file, or the one there is. */
function joined(was, is) {
  if (!was || !is) return was ?? is;
  try { return Buffer.from(JSON.stringify(joinNights(JSON.parse(was), JSON.parse(is)))); } catch (e) {
    console.log('night: its two halves could not be joined (' + e.name + '), the longer one stands');
    return was.length >= is.length ? was : is;
  }
}

function storeAll() {
  owed = false;
  for (const [path, buf] of held) if (!partial(path) && !LASTING.has(path)) store(path, buf);
}

/** Every half minute: the key is looked after, and what could not be stored for want of one is tried again. */
export async function tend() { await seal.tend(); if (owed) storeAll(); }

function put(path, buf) {
  held.set(path, buf);
  if (!partial(path) && sql) store(path, buf);
}

function store(path, plain) {
  const buf = LASTING.has(path) ? plain : seal.close(path, plain);
  if (!buf) { owed = true; return; }
  const count = Math.max(1, Math.ceil(buf.length / CHUNK));
  for (let i = 0; i < count; i += 1) {
    const piece = Uint8Array.from(buf.subarray(i * CHUNK, (i + 1) * CHUNK));
    sql.exec('INSERT OR REPLACE INTO files (path, part, data) VALUES (?, ?, ?)', path, i, piece.buffer);
  }
  sql.exec('DELETE FROM files WHERE path = ? AND part >= ?', path, count);
}

function drop(path) {
  if (held.delete(path) && !partial(path) && !asleep.has(path)) sql?.exec('DELETE FROM files WHERE path = ?', path);
}

export const existsSync = (path) => held.has(path) || dirs.has(path) || Object.hasOwn(FILES, path);

export function readFileSync(path, encoding) {
  let buf = held.get(path) ?? shipped.get(path);
  if (!buf) {
    if (!Object.hasOwn(FILES, path)) throw missing(path);
    buf = Buffer.from(FILES[path], 'base64');
    shipped.set(path, buf);
  }
  return encoding ? buf.toString(encoding) : buf;
}

/** The relay opens a file only to write it whole, so a descriptor is its path. */
export const openSync = (path) => path;
export const fsyncSync = () => {};
export const closeSync = () => {};
export const writeFileSync = (path, data) => put(path, Buffer.from(data));

export function renameSync(from, to) {
  const buf = held.get(from);
  if (!buf) throw missing(from);
  put(to, buf);
  drop(from);
}

export const rmSync = (path) => drop(path);

export function mkdirSync(path) {
  if (dirs.has(path)) throw Object.assign(new Error('EEXIST: ' + path), { code: 'EEXIST' });
  dirs.add(path);
}

export function statSync(path) {
  if (!existsSync(path)) throw missing(path);
  return { isDirectory: () => dirs.has(path) };
}

export const readdirSync = (dir) => [...held.keys()].filter((p) => p.startsWith(dir + '/')).map((p) => p.slice(dir.length + 1));
