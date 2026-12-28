// ON THE BEAT — the phone's own line (app/lib/net.js) to a real relay, through a way that is slow, as a full venue's is.

import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer, connect as tcp } from 'node:net';
import WebSocket from 'ws';
import { createRelay } from '../relay/server.js';
import { connect } from '../app/lib/net.js';
import { connectStaff } from '../app/staff/line.js';
import { pause } from './relay-harness.js';

const ROOM = 'slow-room';
const CLIP = randomBytes(300_000).toString('base64');   // four seconds of a dance, 400 KB as it is sent
let relay, way, n, socks, told, view, status;

/** A way to the relay that takes `rate` bytes a second from the phone, and gives back what the relay says at once. */
async function slowWay() {
  const w = { rate: Infinity, taken: 0, pairs: new Set() };
  const server = createServer((phone) => {
    const up = tcp(relay.port, '127.0.0.1');
    const pair = { phone, up, mute: w.silent };
    w.pairs.add(pair);
    phone.on('data', async (d) => {
      if (pair.mute) return;
      w.taken += d.length;
      if (w.rate !== Infinity) {
        phone.pause();
        for (let i = 0; i < d.length && !up.destroyed; i += 4096) { up.write(d.subarray(i, i + 4096)); await pause(4096 / w.rate * 1000); }
        phone.resume();
      } else up.write(d);
    });
    up.on('data', (d) => phone.write(d));
    for (const [a, b] of [[phone, up], [up, phone]]) { a.on('error', () => {}); a.on('close', () => { b.destroy(); w.pairs.delete(pair); }); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  w.port = server.address().port;
  w.cut = () => { for (const { phone, up } of w.pairs) { phone.destroy(); up.destroy(); } };
  w.close = () => { w.cut(); return new Promise((r) => server.close(r)); };
  return w;
}

const soon = async (so, ms = 25_000) => { for (const end = Date.now() + ms; !so() && Date.now() < end;) await pause(20); return so(); };
const floor = () => relay.rooms.get(ROOM)?.clips.size ?? 0;
const helps = () => relay.rooms.get(ROOM).room.reports().filter((r) => r.help);

before(async () => { relay = await createRelay({ port: 0, host: '127.0.0.1' }); });
after(() => relay.close());
beforeEach(async () => {
  way = await slowWay();
  socks = []; told = []; view = null; status = [];
  globalThis.WebSocket = class extends WebSocket { constructor(at) { super(at); this.on('error', () => {}); socks.push(this); } };
  globalThis.location = { protocol: 'http:', host: '127.0.0.1:' + way.port };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  n = connect({ venue: ROOM, me: randomBytes(16).toString('hex'), onView: (v) => { view = v; }, onStatus: (s) => status.push(s), onMessage: (m) => told.push(m) });
  assert.ok(await soon(() => view));
});
afterEach(async () => { n.close(); await way.close(); relay.rooms.get(ROOM)?.clips.clear(); });
const clip = (more) => n.send({ t: 'clip', mime: 'video/webm', data: CLIP, ...more });
const sent = () => told.filter((m) => m.t === 'sent');

test('a dance that takes nine seconds to go is not hung up on half way, and is said to be sent once it is there', async () => {
  way.rate = 45_000;
  clip();
  await pause(1000);
  assert.deepEqual(sent(), [], 'not yet');
  assert.ok(await soon(() => sent().length, 50_000), 'sent: ' + JSON.stringify(told) + ' ' + status);
  assert.equal(floor(), 1);
  assert.equal(socks.length, 1, 'on the one line');
});

test('a dance the line dropped half way goes again when there is one, and is on the floor once', async () => {
  way.rate = 100_000;
  clip();
  await pause(1500);
  way.cut();
  way.rate = Infinity;
  assert.ok(await soon(() => sent().length));
  await pause(200);
  assert.equal(floor(), 1);
  assert.equal(sent().length, 1);
});

test('somebody who asks for help while their dance is going is heard at once, and the dance goes after', async () => {
  way.rate = 45_000;
  clip();
  await pause(1500);
  const from = Date.now();
  n.send({ t: 'report', help: true, why: 'by the left bar' });
  assert.ok(await soon(() => helps().length));
  assert.ok(Date.now() - from < 2500, 'after ' + (Date.now() - from) + ' ms');
  way.rate = Infinity;
  assert.ok(await soon(() => sent().length));
  assert.equal(floor(), 1);
  assert.equal(helps().length, 1);
});

test('a dance taken back while it was still going never comes to the floor', async () => {
  way.rate = 100_000;
  clip();
  await pause(1000);
  way.cut();
  n.send({ t: 'unclip' });
  way.rate = Infinity;
  assert.ok(await soon(() => socks.length > 1 && socks.at(-1).readyState === 1));
  await pause(1500);
  assert.equal(floor(), 0);
  assert.deepEqual(sent(), []);
});

test('a dance that never gets through is given up in the end, and its person is told', async () => {
  for (let i = 0; i < 3; i += 1) {
    way.rate = 20_000;
    if (!i) clip();
    const now = socks.length;
    assert.ok(await soon(() => way.taken > 60_000), 'going, time ' + (i + 1));
    way.taken = 0;
    way.cut();
    assert.ok(await soon(() => socks.length > now && socks.at(-1).readyState === 1));
  }
  assert.ok(await soon(() => told.some((m) => m.t === 'unsent'), 3000));
  way.rate = Infinity;
  await pause(500);
  assert.equal(floor(), 0);
});

test('a line that is taken and never answered is let go of, and the next one is tried', async (t) => {
  // A network that lets nothing through yet, as one with a sign-in page of its own, or a phone at the edge of its signal.
  way.cut();
  way.silent = true;
  const desk = [];
  const staff = connectStaff({ onStatus: (s) => desk.push(s) });
  t.after(() => staff.close());
  assert.ok(await soon(() => status.at(-1) !== 'live', 9000));
  assert.ok(await soon(() => way.pairs.size === 2, 5000), 'both are waiting on such a line');
  way.silent = false;   // it works again, for new lines
  const from = Date.now();
  assert.ok(await soon(() => status.at(-1) === 'live', 16_000), 'still ' + status.at(-1) + ' after ' + (Date.now() - from) + ' ms');
  const both = await soon(() => desk.at(-1) === 'live', 16_000);
  assert.ok(both, 'the staff page too: ' + desk);
});
