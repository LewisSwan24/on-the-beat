// ON THE BEAT — the Cloudflare relay, tried on this computer before it is shipped: `npm run cf:try` (about a minute).
//
// Starts wrangler's own runtime on a free folder, and checks what the stand-ins beside this file could get wrong: a page,
// a match between two phones, a clip, a staff sign-in, and all of it still there after the relay is stopped and started.
// Everything else about the relay is relay/'s own, and `npm test` holds it. WRANGLER may name a wrangler.js to use.

import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { helpers, pause } from '../tests/relay-harness.js';
import { madeCode, makeEntry } from '../relay/staff.js';
import WebSocket from 'ws';
import { localRelay } from './local.mjs';

const PORT = 8797;
const code = madeCode();
const codes = JSON.stringify({ 'test-night-zara-larsson': await makeEntry(code) });
const { state, url, start, stop, clear } = localRelay({ port: PORT, codes });
const faulty = localRelay({ port: PORT, codes, main: 'fault.js' });
const { phone, cleanup } = helpers(() => PORT);

const MARK = 'Marigold-7';   // a name nobody here has, to look for in the storage
/** Every file the local runtime keeps for one kind of storage, read raw. */
function stored(kind) {
  return readdirSync(join(state, 'v3', kind), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => [f.name, readFileSync(join(f.parentPath, f.name))]);
}
async function staff(m, stay = false) {
  const ws = new WebSocket('ws://127.0.0.1:' + PORT + '/api/ws');
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const said = new Promise((resolve) => ws.on('message', (d) => { const x = JSON.parse(String(d)); if (x.t === 'staff') resolve(x); }));
  ws.send(JSON.stringify({ t: 'staff', venue: 'test-night-zara-larsson', ...m }));
  const answer = await said;
  if (!stay) { ws.close(); return answer; }
  const s = { answer, ws, helps: [], keeping: null };
  ws.on('message', (d) => { const x = JSON.parse(String(d)); if (x.t === 'reports') s.helps = x.reports.filter((r) => r.help).map((r) => r.why).sort(); if (x.t === 'keeping') s.keeping = x.keeping; });
  return s;
}
const ok = (what) => console.log('  ok  ' + what);

try {
  await start();
  const page = await fetch(url('/'));
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-frame-options'), 'DENY');
  const script = /\/assets\/main-[\w-]+\.js/.exec(await page.text())[0];
  assert.match((await fetch(url(script))).headers.get('cache-control'), /immutable/);
  ok('the app and its script');

  const ana = await phone('cf-try');
  const ben = await phone('cf-try');
  ana.send({ t: 'profile', name: MARK });
  ana.send({ t: 'arm', intent: 'hi' });
  await ana.until((v) => v.me.armed === 'hi');
  const clip = randomBytes(300_000);
  ana.send({ t: 'clip', mime: 'video/webm', data: clip.toString('base64') });
  const { floor } = await ben.until((v) => v.floor.length === 1);
  const got = Buffer.from(await (await fetch(url('/clip/cf-try/' + floor[0].ref))).arrayBuffer());
  assert.ok(got.equals(clip));
  ok('two phones in a room, and a clip from one to the other');

  assert.equal((await staff({ code: 'not-the-code-1' })).ok, false);
  const signed = await staff({ code });
  assert.equal(signed.ok, true);
  ok('a staff sign-in, wrong and right');

  await pause(3000);   // longer than it takes to save
  await stop();
  assert.ok(stored('do').length, 'the object stored something');
  for (const [name, buf] of stored('do')) for (const word of [MARK, 'cf-try', ana.me]) assert.ok(!buf.includes(word), name + ' says ' + word);
  ok('nothing of the night can be read in what the object stored');
  await start();
  const back = await phone('cf-try', { me: ana.me });
  assert.equal((await back.until((v) => v.me.armed !== undefined)).me.armed, 'hi');
  const again = await phone('cf-try', { me: ben.me });
  const ref = (await again.until((v) => v.floor.length === 1)).floor[0].ref;
  assert.ok(Buffer.from(await (await fetch(url('/clip/cf-try/' + ref))).arrayBuffer()).equals(clip));
  const resumed = await staff({ token: signed.token });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.push, signed.push);
  ok('after a stop and a start: the card, the clip, the sign-in and the push key are as they were');
  await pause(3000);
  await stop();
  rmSync(join(state, 'v3', 'kv'), { recursive: true, force: true });   // as Cloudflare does with it once the night is over
  await start();
  const late = await phone('cf-try', { me: ana.me });
  assert.equal((await late.until((v) => v.floor)).me.armed, null);
  ok('with the key gone the night is gone, though its storage is all still there');
  await stop();

  // The key's store down as the object starts again, in the runtime itself: what a night asks of it is in tests/night-key.test.js.
  const VENUE = 'test-night-zara-larsson';
  await faulty.start();
  const cat = await phone(VENUE);
  const desk = await staff({ code });
  cat.send({ t: 'report', help: true, why: 'before' });
  await cat.until((v) => v.reported.length);
  await pause(4000);
  await fetch(url('/fault?down=1'));
  await fetch(url('/fault?stop=1')).catch(() => {});
  assert.equal((await staff({ token: desk.token })).why, 'lost');
  const at = await staff({ code }, true);
  const dee = await phone(VENUE);
  dee.send({ t: 'report', help: true, why: 'meanwhile' });
  await dee.until((v) => v.reported.length);
  await pause(8000);
  assert.ok(at.keeping?.lost && at.keeping.since, 'staff are told: ' + JSON.stringify(at.keeping));
  ok('with its key out of reach the relay starts all the same, and staff see what is lost and that nothing is kept');
  await fetch(url('/fault?down=0'));
  await Promise.race([new Promise((r) => at.ws.once('close', r)), pause(60_000).then(() => { throw new Error('it did not start again'); })]);
  const whole = await staff({ token: desk.token }, true);
  assert.equal(whole.answer.ok, true);
  await pause(1500);
  assert.deepEqual(whole.helps, ['before', 'meanwhile']);
  assert.equal(whole.keeping, null);
  whole.ws.terminate();
  ok('and with the key back both halves of the night are one: each ask for help, and the first sign-in');
  console.log('\nREADY');
} catch (e) {
  console.error('  fail  ' + (e.stack ?? e));
  process.exitCode = 1;
} finally {
  cleanup();
  await clear();
  await faulty.clear();
}
