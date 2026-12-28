// ON THE BEAT — what the staff page does when somebody asks for help: the page itself (page.js), on screen and behind another tab.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { createRelay, WS_PATH } from '../relay/server.js';
import { makeEntry } from '../relay/staff.js';
import { openPage } from './page.js';
import { helpers, pause } from './relay-harness.js';

const VENUE = 'test-night-zara-larsson';
let relay, p, h, ana;
const sound = { state: 'suspended', chimes: 0 };
before(async () => {
  relay = await createRelay({ port: 0, host: '127.0.0.1', clock: () => Date.now(), staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
  h = helpers(() => relay.port);
  p = await openPage({ port: relay.port, path: '/staff' });
  // A browser's sound: off until a tap, and a chime is its two notes.
  globalThis.AudioContext = class {
    currentTime = 0;
    constructor() { sound.ctx = this; }
    get state() { return sound.state; }
    resume() { sound.state = 'running'; this.onstatechange?.(); return Promise.resolve(); }
    createOscillator() { return { frequency: {}, connect: (x) => x, start() { sound.chimes += 0.5; }, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x }; }
  };
  sound.lost = () => { sound.state = 'interrupted'; };
  await p.open('/app/staff/Staff.jsx');
});
after(async () => { h.cleanup(); await p.close(); await relay.close(); });
/** Somebody else on the team, on a socket of their own. */
async function signedIn() {
  const ws = new WebSocket('ws://127.0.0.1:' + relay.port + WS_PATH);
  const s = { ws, reports: [], send: (m) => ws.send(JSON.stringify(m)) };
  ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.t === 'reports') s.reports = m.reports; });
  await new Promise((r) => { ws.once('open', r); });
  s.send({ t: 'staff', venue: VENUE, code: 'test-passcode-1' });
  await until('the list', () => s.reports.length);
  return s;
}
const until = async (what, test, ms = 3000) => { for (const end = performance.now() + ms; !test();) { if (performance.now() > end) throw new Error('waited for ' + what + '; the page says: ' + p.text().slice(0, 600)); await pause(15); } };

test('signed in, the page says that it makes no sound until it is tapped', async () => {
  const [venue, code] = ['venue', 'code'].map((id) => p.all('[id="' + id + '"]')[0]);
  await p.type(venue, VENUE);
  await p.type(code, 'test-passcode-1');
  await p.tap('SIGN IN');
  await p.until('Tap anywhere to hear new reports.');
  dispatchEvent({ type: 'pointerdown' });
  await p.until(() => !p.text().includes('Tap anywhere to hear'));
  ana = await h.phone(VENUE);
});

test('an ask for help sounds and is on the page; behind another tab it sounds too', async () => {
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await p.until('by the left bar');
  assert.equal(sound.chimes, 1);
  const page = p.text();
  assert.ok(page.indexOf('Someone needs help') < page.indexOf('TRY THE ALERT'), 'above everything there is to set up');
  await p.see(false);
  const ben = await h.phone(VENUE);
  ben.send({ t: 'report', help: true, why: 'faint, by the stage' });
  await until('the second', () => sound.chimes === 2);
  await p.see(true);
  await p.until('faint, by the stage');
  // Left alone, both are said again to a page that somebody may have walked away from.
  await p.jump(2 * 60_000 + 5000);
  await until('it to be said again', () => sound.chimes >= 3, 9000);
});

test('what somebody else on the team does shows here, and makes no sound', async () => {
  const was = sound.chimes;
  const other = await signedIn();
  const { id } = other.reports.find((r) => r.why === 'by the left bar');
  other.send({ t: 'coming', id, on: true });
  await until('the page to say that somebody is on the way', () => /on the way/i.test(p.text()));
  assert.equal(sound.chimes, was);
  // The one who asked is fine after all: whoever is walking there has to hear that.
  ana.send({ t: 'helpOver' });
  await until('a sound for it', () => sound.chimes === was + 1);
  other.ws.terminate();
});

test('a phone call takes the sound away: the page says so, and an ask for help still shows', async () => {
  const was = sound.chimes;
  sound.lost();
  sound.ctx.onstatechange();
  await p.until('This device has stopped sounding.');
  const cat = await h.phone(VENUE);
  cat.send({ t: 'report', help: true, why: 'at the cloakroom' });
  await p.until('at the cloakroom');
  assert.equal(sound.chimes, was);
  dispatchEvent({ type: 'pointerdown' });
  await p.until(() => !p.text().includes('stopped sounding'));
  // One who then leaves is still there to be found: the ask stays, and says that they have gone.
  cat.send({ t: 'leave' });
  await pause(300);
  assert.match(p.text(), /at the cloakroom/);
});

test('the app starts again without tonight: the page sounds, says why it is signed out, and says what is lost and not kept', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'otb-keep-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const was = sound.chimes;
  const { port } = relay;
  await relay.close();
  let kept = false;
  relay = await createRelay({ port, host: '127.0.0.1', clock: () => Date.now(), nightFile: join(dir, 'night.json'), saveEveryMs: 50, keeping: () => ({ kept, lost: true }), staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
  await p.until('The app started again without tonight’s memory.', 15_000);
  assert.ok(sound.chimes > was, 'a tablet nobody is looking at says so');
  await p.type(p.all('[id="venue"]')[0], VENUE);
  await p.type(p.all('[id="code"]')[0], 'test-passcode-1');
  await p.tap('SIGN IN');
  await p.until('without tonight’s memory.');
  await p.jump(5000);
  await p.until('Tonight has not been saved since');
  // The bar stays on the screen while the list is read, so it says it in three words only.
  const bar = p.said(p.all('header')[0]);
  assert.ok(bar.includes('Not being saved') && !bar.includes('write down') && !bar.includes('Walk the room'), bar);
  kept = true;
  await p.until(() => !p.text().includes('has not been saved'));
  await p.tap('OK');
  await p.until(() => !p.text().includes('without tonight'));
});
