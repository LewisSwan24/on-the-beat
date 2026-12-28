// ON THE BEAT — one key a night, so that a night is over for its storage too.
//
// Cloudflare can put a Durable Object's storage back to any moment of the last 30 days, and names no way to turn that off.
// So what a night keeps is sealed (AES-256-GCM) with a key made for that night alone. The key is in Workers KV, with an
// end: it is overwritten by the next night's, and goes by itself when the night is over, whether or not anybody opens the
// app again. What can be put back after that cannot be read.
//
// A key that is not there when it is needed must not cost the night, and somebody may be waiting for help in it:
//   * KV does not answer, or shows an older answer, as the relay starts: what is stored is left alone, the relay runs
//     without it, and the key is looked for until it is there (fs.js then joins the two).
//   * KV loses the key, or holds another one, while the relay runs: the one in use is put back.
//   * KV takes no key: nothing is written down until it does, and status() says so, for the venue's staff to see.
//
// `kv` is the KV namespace, `nightOf(ms)` names the night a moment is in. Nothing else of Cloudflare is used, so that
// tests/seal.test.js runs this on Node.

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const KEY_NAME = 'night-key';
const MAGIC = Buffer.from('OTBS1');
const NIGHT = 10, ID = 8, IV = 12, TAG = 16;   // YYYY-MM-DD, then the key's own name, both readable: neither tells anything
const HEAD = MAGIC.length + NIGHT + ID + IV + TAG;
// The relay clears a night within a minute of 06:00. Until it has, the old key stands: last night's people are never
// written again under the new one.
export const CLEARED_MS = 2 * 60_000;
const RETRY_MS = 10_000;
const LOOK_MS = 3000;                      // how long KV is given to answer
const WAITS_MS = [1000, 2000, 3000, 3000]; // between looks as the relay starts: with LOOK_MS each, under the 30 s a start may take
export const MISSING_MS = 3 * 60_000;      // KV has said for this long that there is no such key: more than the minute it may lag
export const KEEP_MS = 5 * 60_000;         // how often the key in use is looked for in KV

const isSealed = (buf) => buf.length >= HEAD && buf.subarray(0, MAGIC.length).equals(MAGIC);
const nightIn = (buf) => buf.toString('latin1', MAGIC.length, MAGIC.length + NIGHT);
const idIn = (buf) => buf.toString('hex', MAGIC.length + NIGHT, MAGIC.length + NIGHT + ID);

function within(promise, ms) {
  let t;
  const late = new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('no answer'), { name: 'TimeoutError' })), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(t));
}

export function createSeal({ kv, nightOf, now = Date.now, log = console.log, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let held = null;      // { night, id, key }: in KV as well, or it is not used
  let sureAt = 0;       // when KV was last known to have it
  let unsure = false;   // KV has lost it and would not take it back: a restart now would lose the night
  let sought = null;    // { night, id }: what is stored was sealed with it, and KV has not shown it
  let missingAt = 0;    // since when KV answers that it is not there
  let lost = false;     // tonight's storage could not be read when the relay started, and has not been since
  let busy = null;
  let triedAt = -Infinity;
  let onKey = () => {}, onFound = () => {}, onGone = () => {};
  const tonight = () => nightOf(now() - CLEARED_MS);

  /** When the key goes by itself, in seconds: the first quarter of an hour at which it is another night. */
  function endOf(night) {
    const step = 15 * 60_000;
    let t = Math.ceil(now() / step) * step;
    while (nightOf(t - CLEARED_MS) === night) t += step;
    return Math.max(Math.ceil(t / 1000), Math.ceil(now() / 1000) + 60);   // KV takes none sooner than a minute from now
  }

  /** Tonight's key in KV, the one named `id` if one is named: the key, null when it is not there, or undefined for no answer. */
  async function look(id = null) {
    try {
      const k = await within(kv.get(KEY_NAME, 'json'), LOOK_MS);
      if (k?.night !== tonight() || !/^[a-f0-9]{16}$/.test(k.id) || !/^[a-f0-9]{64}$/.test(k.key) || (id && k.id !== id)) return null;
      return { night: k.night, id: k.id, key: Buffer.from(k.key, 'hex') };
    } catch (e) {
      log('night key: not read (' + e.name + ')');
      return undefined;
    }
  }

  const put = (k) => within(kv.put(KEY_NAME, JSON.stringify({ ...k, key: k.key.toString('hex') }), { expiration: endOf(k.night) }), LOOK_MS);

  async function make() {
    const next = { night: tonight(), id: randomBytes(ID).toString('hex'), key: randomBytes(32) };
    try {
      await put(next);
    } catch (e) {
      // With no key kept there is nothing to read the night with after a restart, so it is not written down at all.
      log('night key: not kept (' + e.name + '), so the night is in memory only until it is');
      return;
    }
    held = next;
    sureAt = now();
    unsure = false;
    onKey();
  }

  /** The key what is stored was sealed with, looked for again: found, given up, or still out. */
  async function seek() {
    if (sought.night !== tonight()) { sought = null; lost = false; onGone(); await make(); return; }   // its night is over
    const k = await look(sought.id);
    if (k) {
      held = k;
      sureAt = now();
      sought = null;
      lost = false;
      log('night key: found again');
      await onFound();
      return;
    }
    if (k === undefined) { missingAt = 0; return; }
    missingAt ||= now();
    if (now() - missingAt < MISSING_MS) return;
    log('night key: gone, and what was stored with it');
    sought = null;
    onGone();
    await make();
  }

  /** Whether KV still has the key in use, or it goes back there. */
  async function keep() {
    const k = await look(held.id);
    if (k === undefined) return;
    if (k === null) {
      try {
        await put(held);
        log('night key: was gone from KV, put back');
      } catch (e) {
        if (!unsure) log('night key: gone from KV, and not put back (' + e.name + ')');
        unsure = true;
        return;
      }
    }
    unsure = false;
    sureAt = now();
  }

  /** Whatever there is to do about the key now, one thing at a time. */
  function tend() {
    if (busy) return busy;
    const what = sought ? seek : held?.night !== tonight() ? make : unsure || now() - sureAt >= KEEP_MS ? keep : null;
    if (!what || (what !== keep && now() - triedAt < RETRY_MS)) return Promise.resolve();
    triedAt = now();
    busy = what().finally(() => { busy = null; });
    return busy;
  }

  return {
    /** Before anything is read: the key tonight is stored under, waited for a little if what is stored says there is one. */
    async find(stored) {
      const due = stored.find((buf) => isSealed(buf) && nightIn(buf) === tonight());
      const id = due ? idIn(due) : null;
      let k = await look(id);
      for (const ms of due ? WAITS_MS : []) { if (k) break; await wait(ms); k = await look(id); }
      triedAt = now();
      if (k) { held = k; sureAt = now(); return; }
      if (!due) { await make(); return; }
      sought = { night: tonight(), id };
      missingAt = k === null ? now() : 0;
      lost = true;
      log('night key: none for a night that is stored, so it starts empty and the key is looked for');
    },
    /** A new key: everything held is to be written again under it. */
    onKey(fn) { onKey = fn; },
    /** The key of what is stored turned up after the start: it can be read now. */
    onFound(fn) { onFound = fn; },
    /** That key will not come back: what was stored under it is of no more use. */
    onGone(fn) { onGone = fn; },
    /** Called every half minute, and by close() when it has no key. */
    tend,
    /** Whether tonight would be read back after a restart, and whether this start could not read what there was of it. */
    status: () => ({ kept: held?.night === tonight() && !unsure, lost }),
    /** Whether `buf` waits for its key: tonight's, and not to be thrown away. */
    waits: (buf) => !!sought && isSealed(buf) && nightIn(buf) === sought.night,
    /** `buf` as it may be stored, or null while tonight has no key: one is then on its way. */
    close(path, buf) {
      if (sought || held?.night !== tonight()) { tend(); return null; }
      const iv = randomBytes(IV);
      const c = createCipheriv('aes-256-gcm', held.key, iv);
      c.setAAD(Buffer.from(path));   // a file cannot be passed off as another
      const body = Buffer.concat([c.update(buf), c.final()]);
      return Buffer.concat([MAGIC, Buffer.from(held.night, 'latin1'), Buffer.from(held.id, 'hex'), iv, c.getAuthTag(), body]);
    },
    /** What was sealed, or null when it cannot be read any more. What an older build stored is as it was. */
    open(path, buf) {
      if (!isSealed(buf)) return buf;
      if (!held || idIn(buf) !== held.id) return null;
      const iv = buf.subarray(HEAD - TAG - IV, HEAD - TAG);
      try {
        const d = createDecipheriv('aes-256-gcm', held.key, iv);
        d.setAAD(Buffer.from(path));
        d.setAuthTag(buf.subarray(HEAD - TAG, HEAD));
        return Buffer.concat([d.update(buf.subarray(HEAD)), d.final()]);
      } catch { return null; }
    },
    /** For whoever waits for a key on its way: tests, and a relay about to stop. */
    settled: () => busy ?? Promise.resolve(),
  };
}
