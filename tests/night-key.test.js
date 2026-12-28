// ON THE BEAT — a relay on Cloudflare whose night key fails while somebody waits for help: the relay itself, over the files
// Cloudflare runs it on (cloudflare/fs.js) and a KV that can be taken down. The key alone is in seal.test.js.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { createSeal, KEEP_MS, MISSING_MS } from '../cloudflare/seal.js';
import { makeEntry } from '../relay/staff.js';
import { nightOf } from '../relay/night.js';

// As wrangler does with `alias`: the night's files are the object's own. What ships with the relay is read from here. So
// nothing that imports the relay may be imported above.
const here = (file) => new URL('../cloudflare/' + file, import.meta.url).href;
registerHooks({
  resolve(what, context, next) {
    if (what === './files.gen.js') return { url: 'data:text/javascript,export const FILES = {}', shortCircuit: true };
    if (/\/relay\/(store|push)\.js$/.test(context.parentURL) && what.startsWith('node:fs')) return { url: here(what === 'node:fs' ? 'fs.js' : 'fs-promises.js'), shortCircuit: true };
    return next(what, context);
  },
});
const { mount, tend, readFileSync } = await import('../cloudflare/fs.js');
const { createRelay, WS_PATH } = await import('../relay/server.js');
const { helpers, pause } = await import('./relay-harness.js');

const VENUE = 'test-night-zara-larsson';
const TZ = 'Australia/Brisbane';
const PASS = 'test-passcode-1';
const staffCodes = JSON.stringify({ [VENUE]: await makeEntry(PASS) });
let last = null;   // the object there is: as in Cloudflare, fs.js serves one at a time
after(() => last?.end());

/** Waits for what is said to be so, however busy the computer is; the assertion after it says what is wrong if it never is. */
async function soon(so) { for (const end = performance.now() + 6000; !so() && performance.now() < end;) await pause(15); }

/** One object: its storage, its KV, and the relay on it, started and stopped as Cloudflare does. */
async function object() {
  await last?.end();
  const db = new DatabaseSync(':memory:');
  const storage = { sql: { exec: (q, ...a) => { const s = db.prepare(q); return /^SELECT/.test(q) ? s.all(...a) : (s.run(...a.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x))), []); } } };
  const o = { t: Date.UTC(2026, 11, 28, 10), kv: new Map(), down: false, full: false, log: [], relay: null, starts: 0 };
  const kv = {
    get: async (k) => { if (o.down) throw new TypeError('down'); const x = o.kv.get(k); return x && x.end > o.t ? JSON.parse(x.v) : null; },
    put: async (k, v, { expiration }) => { if (o.down || o.full) throw new TypeError('down'); o.kv.set(k, { v, end: expiration * 1000 }); },
  };
  let h;
  o.start = async () => {
    const seal = createSeal({ kv, now: () => o.t, nightOf: (ms) => nightOf(ms, TZ), log: (x) => o.log.push(x), wait: async () => {} });
    let relay = null;
    await mount(storage, seal, { save: () => relay?.save(), again: async () => { o.cut(); await o.start(); } });
    relay = await createRelay({ port: 0, host: '127.0.0.1', clock: () => o.t, nightTz: TZ, nightFile: '/data/night.json', pushKeysFile: '/data/push-keys.json', keeping: seal.status, saveEveryMs: 20, staffCodes });
    o.relay = relay;
    o.starts += 1;
    h = helpers(() => relay.port);
    Object.assign(o, { phone: h.phone, wristband: h.wristband, pairBand: h.pairBand });
  };
  /** Gone with no warning: nothing more is written from the one that was. */
  o.cut = () => { h.cleanup(); o.relay.close(); };
  o.restart = async () => { await pause(100); h.cleanup(); await o.relay.close(); await o.start(); };
  o.pass = async (ms) => { o.t += ms; await tend(); await pause(60); };
  o.db = db;
  o.stored = () => db.prepare('SELECT path, data FROM files').all().map((x) => Buffer.from(x.data).toString('latin1')).join('\n');
  o.staff = async (how) => {
    const ws = new WebSocket('ws://127.0.0.1:' + o.relay.port + WS_PATH);
    const s = { ws, reports: [], keeping: undefined, send: (m) => ws.send(JSON.stringify(m)), helps: () => s.reports.filter((r) => r.help && !r.handledAt).map((r) => r.why) };
    let said;
    s.answer = new Promise((r) => { said = r; });
    ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.t === 'staff') said(m); if (m.t === 'reports') { s.reports = m.reports; s.listed = true; } if (m.t === 'keeping') s.keeping = m.keeping; });
    await new Promise((r) => { ws.once('open', r); });
    s.send({ t: 'staff', venue: VENUE, ...how });
    s.answer = await s.answer;
    if (s.answer.ok) await soon(() => s.keeping !== undefined && s.listed);
    return s;
  };
  o.end = async () => { h.cleanup(); await o.relay.close(); };
  await o.start();
  last = o;
  return o;
}

test('KV is down as the relay starts again: staff see it at once, help goes on, and nobody who asked before is lost', async () => {
  const o = await object();
  const ana = await o.phone(VENUE), ben = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  assert.equal(desk.keeping, null, 'all is well');
  ana.send({ t: 'profile', name: 'Ana', contact: '' });
  ben.send({ t: 'arm', intent: 'hi' });
  ana.send({ t: 'block', handle: (await ana.until((v) => v.near.length)).near[0].handle });
  await ana.until((v) => !v.near.length);
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await ana.until((v) => v.reported.length);

  o.down = true;
  await o.restart();
  // Ana's phone is off. Ben is back, and asks.
  const back = await o.phone(VENUE, { me: ben.me });
  assert.deepEqual((await o.staff({ token: desk.answer.token })).answer.why, 'lost', 'signed out, and told why');
  const again = await o.staff({ code: PASS });
  assert.ok(again.keeping.lost, 'the page says that the night before is not here');
  o.t += 5000;
  await soon(() => again.keeping?.since);
  assert.ok(again.keeping.since, 'and that this one is not being kept');
  back.send({ t: 'report', help: true, why: 'on the stairs' });
  await soon(() => again.helps().length);
  assert.deepEqual(again.helps(), ['on the stairs']);
  await o.pass(20 * 60_000);
  assert.equal(o.starts, 2);

  // KV is back: both halves of the night are one.
  o.down = false;
  await o.pass(30_000);
  assert.equal(o.starts, 3);
  const one = await o.staff({ token: desk.answer.token });
  assert.equal(one.answer.ok, true, 'the first sign-in holds again');
  assert.equal((await o.staff({ token: again.answer.token })).answer.ok, true, 'and so does the one since');
  assert.deepEqual(one.helps().sort(), ['by the left bar', 'on the stairs']);
  assert.equal(one.keeping, null);
  const home = await o.phone(VENUE, { me: ana.me });
  assert.equal(home.view.reported.length, 1);
  const ben3 = await o.phone(VENUE, { me: ben.me });
  ben3.send({ t: 'arm', intent: 'hi' });
  await ben3.until((v) => v.me.armed === 'hi');
  await pause(150);
  assert.equal(home.view.near.length, 0, 'whom she blocked is still blocked');
  // And it is kept: a restart after that reads it all.
  await o.restart();
  assert.equal((await o.staff({ token: desk.answer.token })).helps().length, 2);
  assert.doesNotMatch(o.stored(), /left bar|stairs|Ana/);
});

test('a night the version before stored as it was is carried on, and sealed at once', async () => {
  const o = await object();
  const ana = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await ana.until((v) => v.reported.length);
  await pause(100);
  const plain = readFileSync('/data/night.json');
  o.cut();
  await pause(50);
  o.kv.clear();
  o.db.exec('DELETE FROM files');
  o.db.prepare('INSERT INTO files (path, part, data) VALUES (?, 0, ?)').run('/data/night.json', new Uint8Array(plain));
  assert.match(o.stored(), /left bar/);
  await o.start();
  assert.doesNotMatch(o.stored(), /left bar/);
  assert.deepEqual((await o.staff({ token: desk.answer.token })).helps(), ['by the left bar']);
});

test('the key is gone for good: staff are told what is lost, and the night is kept again within minutes', async () => {
  const o = await object();
  const ana = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await ana.until((v) => v.reported.length);
  await pause(60);
  o.kv.clear();
  await o.restart();
  assert.equal((await o.staff({ token: desk.answer.token })).answer.why, 'lost');
  const again = await o.staff({ code: PASS });
  assert.ok(again.keeping.lost);
  const back = await o.phone(VENUE, { me: ana.me });
  back.send({ t: 'report', help: true, why: 'still by the left bar' });
  await back.until((v) => v.reported.length);
  await o.pass(MISSING_MS + 30_000);
  await soon(() => !again.keeping?.since);
  assert.equal(again.keeping.since, undefined, 'kept again');
  assert.ok(again.keeping.lost);
  await o.restart();
  const after = await o.staff({ token: again.answer.token });
  assert.deepEqual(after.helps(), ['still by the left bar']);
  assert.equal(after.keeping, null);
});

test('KV takes no key as the night begins: staff see that nothing is kept until it does', async () => {
  const o = await object();
  o.full = true;
  o.kv.clear();
  o.t += 24 * 3_600_000;   // the next night
  await o.restart();
  const ana = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  o.t += 5000;
  await soon(() => desk.keeping?.since);
  assert.ok(desk.keeping.since);
  assert.equal(desk.keeping.lost, undefined);
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await ana.until((v) => v.reported.length);
  o.full = false;
  await o.pass(30_000);
  await soon(() => desk.keeping === null);
  assert.equal(desk.keeping, null);
  await o.restart();
  assert.deepEqual((await o.staff({ token: desk.answer.token })).helps(), ['by the left bar']);
});

test('the key is taken out of KV, or changed, while people wait: a restart later still has them', async () => {
  const o = await object();
  const ana = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await ana.until((v) => v.reported.length);
  for (const spoil of [() => o.kv.clear(), () => { for (const x of o.kv.values()) x.v = x.v.replace(/"id":"[a-f0-9]+"/, '"id":"' + 'f'.repeat(16) + '"'); }]) {
    spoil();
    await o.pass(KEEP_MS);
    await o.restart();
    assert.deepEqual((await o.staff({ token: desk.answer.token })).helps(), ['by the left bar']);
  }
});

test('two nights in a row: the second has nothing of the first, and is kept as well', async () => {
  const o = await object();
  const ana = await o.phone(VENUE);
  const desk = await o.staff({ code: PASS });
  ana.send({ t: 'report', help: true, why: 'the first night' });
  await ana.until((v) => v.reported.length);
  const first = [...o.kv.values()][0].v;
  // Through 06:00 with the page open.
  o.t = Date.UTC(2026, 11, 28, 20, 0, 30);
  o.relay.expire(o.t);
  await o.pass(3 * 60_000);
  assert.notEqual([...o.kv.values()][0].v, first, 'another key');
  o.t += 13 * 3_600_000;
  await o.restart();
  assert.equal((await o.staff({ token: desk.answer.token })).answer.why, 'expired', 'an ordinary new night, and nothing lost');
  const bea = await o.phone(VENUE);
  bea.send({ t: 'report', help: true, why: 'the second night' });
  await bea.until((v) => v.reported.length);
  await o.restart();
  const next = await o.staff({ code: PASS });
  assert.deepEqual(next.helps(), ['the second night']);
  assert.equal(next.keeping, null);
});

test('a night that is lost loses no block: said again by the phone, it holds, whichever of the two is back first', async () => {
  const o = await object();
  const [ana, ben, cai] = [await o.phone(VENUE), await o.phone(VENUE), await o.phone(VENUE)];
  for (const x of [ben, cai]) x.send({ t: 'arm', intent: 'hi' });
  const near = (await ana.until((v) => v.near.length === 2)).near.map((x) => x.handle);
  for (const handle of near) ana.send({ t: 'block', handle });
  await ana.until((v) => !v.near.length);
  await pause(60);
  o.kv.clear();
  await o.restart();
  const first = await o.phone(VENUE, { me: ben.me });
  first.send({ t: 'arm', intent: 'hi' });
  const back = await o.phone(VENUE, { me: ana.me });
  for (const handle of near) back.send({ t: 'block', handle });   // as its app does on every new line (App.jsx)
  await back.until((v) => !v.near.length);
  const last = await o.phone(VENUE, { me: cai.me });
  last.send({ t: 'arm', intent: 'hi' });
  await last.until((v) => v.near.length === 1);
  await pause(200);
  assert.equal(back.view.near.length, 0);
  assert.equal(first.view.near.length, 1, 'Cai alone');
});
