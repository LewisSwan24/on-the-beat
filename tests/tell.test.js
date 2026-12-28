// ON THE BEAT — a guest told while their phone is asleep, over real sockets and a push service on 127.0.0.1.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { callFor } from '../relay/calls.js';
import { createRelay } from '../relay/server.js';
import { helpers, pause } from './relay-harness.js';
import { pushService, subscriber } from './push-helpers.js';

let service;
before(async () => { service = await pushService(); });
after(() => service.close());

async function until(pred, ms = 9000) {
  const end = Date.now() + ms;
  while (!pred()) {
    if (Date.now() > end) throw new Error('timed out');
    await pause(20);
  }
}
/** What was sent to a subscriber, opened, in order. */
const toldTo = (who) => service.got.filter((g) => service.origin + g.url === who.sub.endpoint).map((g) => JSON.parse(who.open(g.body)));

async function withRelay(fn, options = {}) {
  const make = () => createRelay({ port: 0, host: '127.0.0.1', pushAllowed: (e) => typeof e === 'string' && e.startsWith(service.origin + '/'), ...options });
  let relay = await make();
  const h = helpers(() => relay.port);
  try { await fn(h, async () => { h.cleanup(); await relay.close(); relay = await make(); }); } finally { h.cleanup(); await relay.close(); }
}

test('a wave reaches a sleeping phone, and an address its push service let go is said to be over and can be renewed', async () => {
  await withRelay(async (h) => {
    const [ana, ben] = await Promise.all(['ana', 'ben'].map(() => h.phone('tell-room')));
    for (const p of [ana, ben]) p.send({ t: 'arm', intent: 'hi' });
    const old = subscriber(service.endpoint());
    const first = h.reply(ana, 'tell');
    ana.send({ t: 'tell', sub: old.sub, lang: 'zh' });
    assert.equal((await first).on, true);
    ana.send({ t: 'seen', on: false });
    service.statusFor.set(new URL(old.sub.endpoint).pathname, 410);
    const gone = h.reply(ana, 'tell', 9000);
    ben.send({ t: 'wave', handle: (await ben.until((v) => v.near.length === 1)).near[0].handle });
    await until(() => toldTo(old).length === 1);
    assert.deepEqual(toldTo(old)[0], { call: 'wave', lang: 'zh' });
    assert.deepEqual(await gone, { t: 'tell', on: false, again: true }, 'its phone hears that the address is over');

    const again = h.reply(ana, 'tell');
    ana.send({ t: 'tell', sub: old.sub });
    assert.deepEqual(await again, { t: 'tell', on: false, again: true }, 'the same address is not taken as one that works');
    const fresh = subscriber(service.endpoint());
    const on = h.reply(ana, 'tell');
    ana.send({ t: 'tell', sub: fresh.sub });
    assert.equal((await on).on, true, 'a new one is, straight after');
  });
});

test('what happened just before the relay was restarted still reaches a sleeping phone, once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'otb-tell-'));
  try {
    await withRelay(async (h, restart) => {
      const [ana, ben] = await Promise.all(['ana', 'ben'].map(() => h.phone('tell-again')));
      for (const p of [ana, ben]) p.send({ t: 'arm', intent: 'hi' });
      const who = subscriber(service.endpoint());
      const near = await ben.until((v) => v.near.length === 1);
      const on = h.reply(ana, 'tell');
      ana.send({ t: 'tell', sub: who.sub });
      await on;
      ana.send({ t: 'seen', on: false });
      await pause(300);
      ben.send({ t: 'wave', handle: near.near[0].handle });   // sleeping phones are looked over every four seconds: not yet
      await pause(300);
      assert.equal(toldTo(who).length, 0);
      await restart();
      await h.phone('tell-again', { me: ben.me });
      await until(() => toldTo(who).length === 1);
      await h.phone('tell-again');
      await pause(4500);
      assert.deepEqual(toldTo(who).map((x) => x.call), ['wave'], 'and not a second time');
    }, { nightFile: join(dir, 'night.json'), saveEveryMs: 50 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('someone who asked for help and put the phone away is told once when the last of the team has gone from the app', () => {
  const view = (more) => ({ me: {}, matches: [], reported: [{ id: 'r1', help: true, at: 1, comingAt: 0, handledAt: 0 }], ...more });
  const tell = {};
  assert.equal(callFor(tell, { view: view(), now: 1 }), null);
  assert.equal(callFor(tell, { view: view({ teamAway: true }), now: 2 }), 'notcoming');
  assert.equal(callFor(tell, { view: view({ teamAway: true }), now: 3 }), null);
  // Asked without it showing: nothing on a lock screen says so either.
  const low = view({ teamAway: true });
  low.reported[0].low = true;
  const quiet = { known: new Set() };
  assert.equal(callFor(quiet, { view: low, now: 4 }), null);
});
