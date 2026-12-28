// ON THE BEAT — a page's line to the relay while its tab is in the background: a browser then runs its timers once a minute.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../app/lib/net.js';
import { connectStaff } from '../app/staff/line.js';

/** A page whose timers are run by hand at a time of the test's choosing, and a relay that answers a ping at once, or not at all. */
function page(t) {
  const w = { now: 1_000_000, timers: new Map(), next: 1, sockets: [], answers: true, said: [] };
  const was = { Date: Date.now, set: globalThis.setInterval, clear: globalThis.clearInterval, st: globalThis.setTimeout, ct: globalThis.clearTimeout, WS: globalThis.WebSocket, loc: globalThis.location, win: globalThis.window, doc: globalThis.document };
  Date.now = () => w.now;
  const timer = (every) => (fn, ms) => { const id = w.next++; w.timers.set(id, { fn, ms, every, at: w.now + ms }); return id; };
  globalThis.setInterval = timer(true); globalThis.setTimeout = timer(false);
  globalThis.clearInterval = globalThis.clearTimeout = (id) => w.timers.delete(id);
  globalThis.location = { protocol: 'https:', host: 'x' };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {} };
  globalThis.WebSocket = class {
    constructor() { this.readyState = 1; w.sockets.push(this); }
    send(d) { if (w.answers && JSON.parse(d).t === 'ping') this.onmessage?.({ data: '{"t":"pong"}' }); }
    close() { this.readyState = 3; }
  };
  /** Moves the clock, and runs once whatever is due: `step` 60 s is a tab in the background. */
  w.pass = (step) => { w.now += step; for (const [id, x] of [...w.timers]) if (x.at <= w.now && w.timers.has(id)) { if (x.every) x.at = w.now + x.ms; else w.timers.delete(id); x.fn(); } };
  t.after(() => { Date.now = was.Date; Object.assign(globalThis, { setInterval: was.set, clearInterval: was.clear, setTimeout: was.st, clearTimeout: was.ct, WebSocket: was.WS, location: was.loc, window: was.win, document: was.doc }); });
  return w;
}

const LINES = {
  'a staff page': (w) => connectStaff({ onStatus: (s) => w.said.push(s) }),
  'a phone': (w) => connect({ venue: 'v', me: 'a'.repeat(32), onStatus: (s) => w.said.push(s) }),
};
for (const [who, start] of Object.entries(LINES)) {
  test(who + ' in a background tab keeps its line, and a dead one is still found', (t) => {
    const w = page(t);
    const line = start(w);
    w.sockets[0].onopen();
    for (let i = 0; i < 10; i += 1) w.pass(60_000);
    assert.equal(w.sockets.length, 1, 'ten minutes in the background, and one socket');
    assert.equal(w.said.includes('offline'), false);
    w.answers = false;
    w.pass(60_000);
    w.pass(60_000);
    assert.equal(w.said.includes('offline'), true, 'a question with no answer is noticed the next time the page may look');
    line.close();
  });

  test(who + ' on the screen still notices six seconds of silence', (t) => {
    const w = page(t);
    globalThis.document.visibilityState = 'visible';
    const line = start(w);
    w.sockets[0].onopen();
    for (let i = 0; i < 10; i += 1) w.pass(2000);
    assert.equal(w.said.includes('offline'), false);
    w.answers = false;
    for (let i = 0; i < 4; i += 1) w.pass(2000);
    assert.equal(w.said.includes('offline'), true);
    line.close();
  });
}

test('a phone the relay is talking to anyway does not keep asking whether it is there; one that sent something asks at once', (t) => {
  const w = page(t);
  globalThis.document.visibilityState = 'visible';
  const line = connect({ venue: 'v', me: 'a'.repeat(32), onStatus: (s) => w.said.push(s) });
  const sock = w.sockets[0];
  const asked = [];
  const send = sock.send.bind(sock);
  sock.send = (d) => { if (JSON.parse(d).t === 'ping') asked.push(w.now); send(d); };
  sock.onopen();
  const minute = (each) => { asked.length = 0; for (let i = 0; i < 30; i += 1) { each?.(i); w.pass(2000); } return asked.length; };
  assert.equal(minute(), 30, 'in a room where nothing happens it asks every two seconds');
  const news = () => { w.now += 1000; sock.onmessage({ data: '{"t":"news"}' }); w.now -= 1000; };   // a second before each look
  assert.ok(minute(news) <= 4, asked.length + ' in a minute of news');
  news();
  asked.length = 0;
  line.send({ t: 'wave', handle: 'x' });
  w.pass(2000);
  assert.equal(asked.length, 1, 'whether it arrived is known only from an answer');
  assert.equal(w.said.includes('offline'), false);
  // Silence is noticed as soon as ever.
  w.answers = false;
  for (let i = 0; i < 4; i += 1) w.pass(2000);
  assert.equal(w.said.includes('offline'), true);
  line.close();
});
