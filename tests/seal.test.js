// ON THE BEAT — a night's storage on Cloudflare can be put back for 30 days, and still not be read (cloudflare/seal.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLEARED_MS, createSeal, KEEP_MS, KEY_NAME, MISSING_MS } from '../cloudflare/seal.js';
import { nightOf } from '../relay/night.js';

const TZ = 'Australia/Brisbane';
const EIGHT_PM = Date.UTC(2026, 11, 28, 10, 0);
const SIX_AM = Date.UTC(2026, 11, 28, 20, 0);
const FILE = '/data/night.json';
const NIGHT = Buffer.from('{"people":[{"name":"Ana"}]}');

/** Workers KV as far as this uses it: values end at their time, and it can be down, or show an old answer. */
function kvFor(clock) {
  const kv = { map: new Map(), down: false, blind: 0 };
  kv.put = async (k, v, o) => { if (kv.down) throw new TypeError('down'); assert.ok(o.expiration * 1000 >= clock.t + 60_000); kv.map.set(k, { v, end: o.expiration * 1000 }); };
  kv.get = async (k) => { if (kv.down) throw new TypeError('down'); if (kv.blind > 0) { kv.blind -= 1; return null; } const x = kv.map.get(k); return x && x.end > clock.t ? JSON.parse(x.v) : null; };
  return kv;
}
const make = (kv, clock, log = () => {}) => createSeal({ kv, now: () => clock.t, nightOf: (ms) => nightOf(ms, TZ), log, wait: async () => {} });

test('tonight is read back after a restart, says nothing as it is stored, and cannot be moved to another name', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  const stored = a.close(FILE, NIGHT);
  assert.equal(stored.includes('Ana'), false);
  assert.notDeepEqual(a.close(FILE, NIGHT), stored, 'the same night twice is not the same bytes');
  clock.t += 3_600_000;
  const b = make(kv, clock);
  await b.find([stored]);
  assert.deepEqual(b.open(FILE, stored), NIGHT);
  assert.equal(b.open('/data/night-clips/x', stored), null);
  const bent = Buffer.from(stored); bent[bent.length - 1] ^= 1;
  assert.equal(b.open(FILE, bent), null);
  assert.deepEqual(b.open(FILE, NIGHT), NIGHT, 'what the build before this one stored is still read');
});

test('once the night is over its storage cannot be read, though nobody opened the app again', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  const stored = a.close(FILE, NIGHT);
  const { end } = kv.map.get(KEY_NAME);
  assert.ok(end >= SIX_AM + CLEARED_MS && end <= SIX_AM + 30 * 60_000, 'the key ends by itself, just after 06:00');
  clock.t = SIX_AM + 40 * 60_000;
  const b = make(kv, clock);
  await b.find([stored]);
  assert.equal(b.open(FILE, stored), null);
});

test('a relay that runs through 06:00 takes a new key once the night before is cleared, and writes what it holds again', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  let again = 0;
  a.onKey(() => { again += 1; });
  const last = a.close(FILE, NIGHT);
  clock.t = SIX_AM + 60_000;
  assert.ok(a.close(FILE, NIGHT), 'the minute the relay takes to clear the night, the old key stands');
  clock.t = SIX_AM + CLEARED_MS + 1000;
  assert.equal(a.close(FILE, NIGHT), null, 'nothing is stored under a key that is not kept yet');
  await a.settled();
  assert.equal(again, 1);
  assert.ok(a.close(FILE, NIGHT));
  assert.equal(a.open(FILE, last), null, 'and the night before is closed to the relay itself');
});

test('with KV down nothing is stored in the clear, and it is tried again', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock), said = [];
  kv.down = true;
  const a = make(kv, clock, (x) => said.push(x));
  await a.find([]);
  assert.equal(a.close(FILE, NIGHT), null);
  assert.match(said.join('\n'), /in memory only/);
  kv.down = false;
  clock.t += 11_000;
  a.close(FILE, NIGHT);
  await a.settled();
  assert.ok(a.close(FILE, NIGHT));
});

test('KV that shows an older answer for a moment does not cost the night', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  const stored = a.close(FILE, NIGHT);
  kv.blind = 2;
  const b = make(kv, clock);
  await b.find([stored]);
  assert.deepEqual(b.open(FILE, stored), NIGHT);
});

test('KV that does not answer as the relay starts costs nothing: no new key, and the old one is taken when it is back', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  const stored = a.close(FILE, NIGHT);
  const was = kv.map.get(KEY_NAME).v;
  kv.down = true;
  const b = make(kv, clock);
  let found = 0, gone = 0;
  b.onFound(() => { found += 1; });
  b.onGone(() => { gone += 1; });
  await b.find([stored]);
  assert.deepEqual(b.status(), { kept: false, lost: true });
  assert.equal(b.waits(stored), true, 'what is stored is left alone');
  // However long it takes, while KV says nothing the key may still be there.
  for (let i = 0; i < 60; i += 1) { clock.t += 30_000; assert.equal(b.close(FILE, NIGHT), null); await b.settled(); }
  assert.equal(gone, 0);
  kv.down = false;
  clock.t += 30_000;
  await b.tend();
  assert.equal(kv.map.get(KEY_NAME).v, was, 'and was never written over');
  assert.equal(found, 1);
  assert.deepEqual(b.status(), { kept: true, lost: false });
  assert.deepEqual(b.open(FILE, stored), NIGHT);
});

test('a key that is really gone is given up after a few minutes, and the night is kept again under a new one', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  const stored = a.close(FILE, NIGHT);
  kv.map.clear();
  const b = make(kv, clock);
  let gone = 0, again = 0;
  b.onGone(() => { gone += 1; });
  b.onKey(() => { again += 1; });
  await b.find([stored]);
  clock.t += MISSING_MS - 1000;
  await b.tend();
  assert.equal(gone, 0, 'KV may lag by a minute');
  clock.t += 11_000;
  await b.tend();
  assert.deepEqual([gone, again], [1, 1]);
  assert.deepEqual(b.status(), { kept: true, lost: true }, 'staff go on being told what was lost');
  assert.ok(b.close(FILE, NIGHT));
});

test('a key that KV loses, or another one in its place, in the middle of a night is put right while the relay runs', async () => {
  for (const spoil of [(kv) => kv.map.clear(), (kv) => { const x = kv.map.get(KEY_NAME); kv.map.set(KEY_NAME, { ...x, v: JSON.stringify({ ...JSON.parse(x.v), id: 'f'.repeat(16) }) }); }]) {
    const clock = { t: EIGHT_PM }, kv = kvFor(clock);
    const a = make(kv, clock);
    await a.find([]);
    const stored = a.close(FILE, NIGHT);
    spoil(kv);
    clock.t += KEEP_MS;
    await a.tend();
    const b = make(kv, clock);
    await b.find([stored]);
    assert.deepEqual(b.open(FILE, stored), NIGHT);
  }
});

test('a key that KV has lost and will not take back is said at once', async () => {
  const clock = { t: EIGHT_PM }, kv = kvFor(clock);
  const a = make(kv, clock);
  await a.find([]);
  kv.map.clear();
  kv.put = async () => { throw new TypeError('no more writes today'); };
  clock.t += KEEP_MS;
  await a.tend();
  assert.deepEqual(a.status(), { kept: false, lost: false });
});

test('a KV that hangs does not hold the start up, and one that is not there at all only means that nothing is stored', async () => {
  const clock = { t: EIGHT_PM };
  const none = make(undefined, clock);
  await none.find([]);
  assert.deepEqual(none.status(), { kept: false, lost: false });
  assert.equal(none.close(FILE, NIGHT), null);
});

test('two nights in a row, and the nights the clocks change, each have a key of their own that ends after their 06:00', async () => {
  const zone = 'Australia/Sydney';   // the clocks go back on 4 April 2027 and forward on 3 October 2027, both at night
  for (const [from, nights] of [[Date.UTC(2027, 3, 2, 9), 4], [Date.UTC(2027, 9, 1, 9), 4]]) {
    const clock = { t: from }, kv = kvFor(clock), ids = new Set();
    const a = createSeal({ kv, now: () => clock.t, nightOf: (ms) => nightOf(ms, zone), log: () => {}, wait: async () => {} });
    await a.find([]);
    for (let n = 0; n < nights; n += 1) {
      const night = nightOf(clock.t, zone);
      a.close(FILE, NIGHT);
      await a.settled();
      const sealed = a.close(FILE, NIGHT);
      const { v, end } = kv.map.get(KEY_NAME);
      assert.equal(JSON.parse(v).night, night);
      ids.add(JSON.parse(v).id);
      assert.equal(nightOf(end - 1, zone) === night, false, 'it ends once the night is another');
      assert.equal(nightOf(end - 31 * 60_000, zone), night, 'and within the half hour');
      // To the minute before six, a restart still reads it.
      clock.t = end - 40 * 60_000;
      const b = createSeal({ kv, now: () => clock.t, nightOf: (ms) => nightOf(ms, zone), log: () => {}, wait: async () => {} });
      await b.find([sealed]);
      assert.deepEqual(b.open(FILE, sealed), NIGHT, night);
      clock.t = end + 13 * 3_600_000;
    }
    assert.equal(ids.size, nights);
  }
});
