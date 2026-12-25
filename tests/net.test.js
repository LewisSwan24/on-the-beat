// ON THE BEAT — the phone's line: what it re-says, in what order, and what a page load sends.

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

/** A socket that records what is sent on it, opened by hand. */
class FakeSocket {
  static all = [];
  constructor(url) { this.url = url; this.readyState = 0; this.sent = []; FakeSocket.all.push(this); }
  send(text) { this.sent.push(JSON.parse(text)); }
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.(); }
  drop() { this.readyState = 3; this.onclose?.(); }
}

let connect;
beforeEach(async () => {
  FakeSocket.all = [];
  globalThis.WebSocket = FakeSocket;
  globalThis.location = { protocol: 'http:', host: 'relay.test' };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  ({ connect } = await import('../app/lib/net.js'));
});
const lines = [];
afterEach(() => { for (const n of lines.splice(0)) n.close(); });
const open = (opts = {}) => { const n = connect({ venue: 'v', me: 'a'.repeat(32), ...opts }); lines.push(n); return n; };

test('a page load queues nothing: what it holds goes out only as again copies, in order, the switches and then the claim first', () => {
  const n = open();
  n.keep('arm', { t: 'arm', intent: null, seq: 7 });
  n.keep('pick', { t: 'pick', track: 'Treasure' });
  n.keep('profile', { t: 'profile', name: 'Rae', contact: '' });
  n.keep('invisible', { t: 'invisible', on: false, seq: 7 });
  n.keep('pair', { t: 'pair', band: 'b'.repeat(32), secret: 'c'.repeat(32) });
  // It touches nothing in the room, and a band claimed after a restart gets it in its first show.
  n.keep('sound', { t: 'sound', on: false });
  n.keep('beat', { t: 'beat', on: false });
  const [sock] = FakeSocket.all;
  assert.deepEqual(sock.sent, [], 'nothing before the socket opens');
  sock.open();
  assert.deepEqual(sock.sent.map((m) => m.t), ['join', 'sound', 'beat', 'pair', 'invisible', 'profile', 'pick', 'arm']);
  assert.ok(sock.sent.slice(1).every((m) => m.again === true), 'every fact is marked again');
  assert.equal(sock.sent[0].quiet, undefined, 'a visible phone joins without quiet');
});

test('a phone holding NOT NOW joins with quiet', () => {
  const n = open();
  n.keep('invisible', { t: 'invisible', on: true, seq: 9 });
  FakeSocket.all[0].open();
  assert.equal(FakeSocket.all[0].sent[0].quiet, true);
});

test('a note written with no signal is not sent once it is three minutes old, and its writer is told; everything else still goes', (t) => {
  let at = 1_800_000_000_000;
  t.mock.method(Date, 'now', () => at);
  const told = [];
  const n = open({ onMessage: (m) => told.push(m) });
  const note = (text) => n.send({ t: 'note', match: 'm1', text });
  note('by the stage');
  n.send({ t: 'onWay', match: 'm1' });
  n.send({ t: 'block', handle: 'h1' });
  at += 2 * 60_000;
  note('at the bar');
  at += 61_000;
  const [sock] = FakeSocket.all;
  sock.open();
  assert.deepEqual(sock.sent.slice(1).map((m) => m.text ?? m.t), ['block', 'at the bar']);
  assert.equal(told.length, 1);
  assert.deepEqual([told[0].t, told[0].list.map((m) => m.text ?? m.t)], ['unsaid', ['by the stage', 'onWay']], 'both were true only as they were said');
  note('here now');
  assert.equal(sock.sent.at(-1).text, 'here now');
  assert.ok(sock.sent.every((m) => !('at' in m)), 'when it was written stays on the phone');
});

test('offline, NOT NOW is queued and also re-said; after the again copies, the queue', () => {
  const n = open();
  n.say('invisible', { t: 'invisible', on: true, seq: 11 });
  assert.equal(n.live(), false);
  FakeSocket.all[0].open();
  assert.deepEqual(FakeSocket.all[0].sent.map((m) => [m.t, !!m.again]), [['join', false], ['invisible', true], ['invisible', false]]);
});

test('a leave is re-said on every connection until it is forgotten', () => {
  const n = open();
  n.keep('leave', { t: 'leave' });
  FakeSocket.all[0].open();
  assert.equal(FakeSocket.all[0].sent.at(-1).t, 'leave');
  n.forget('leave');
  n.close();
});

test('practice is re-said on every connection while it runs, before anything that shows the person', () => {
  const n = open();
  n.keep('arm', { t: 'arm', intent: 'hi', seq: 7 });
  n.say('practice', { t: 'practice', on: true });
  FakeSocket.all[0].open();
  const again = FakeSocket.all[0].sent.filter((m) => m.again).map((m) => m.t);
  assert.ok(again.includes('practice'), 'a relay restart or a long drop does not end it');
  assert.ok(again.indexOf('practice') < again.indexOf('arm'), 'hidden before the card shows them');
  FakeSocket.all[0].drop();
  n.forget('practice');
});

test('a block tapped in the seconds before the phone notices its signal is gone is sent again, under the same name', () => {
  const n = open();
  const [one] = FakeSocket.all;
  one.open();
  one.onmessage({ data: JSON.stringify({ t: 'view', view: {} }) });
  n.send({ t: 'block', handle: 'h1' });
  const first = one.sent.at(-1);
  assert.equal(first.t, 'block');
  assert.ok(first.once, 'it carries a name of its own');
  one.drop();
  return new Promise((r) => setTimeout(r, 1600)).then(() => {
    const two = FakeSocket.all.at(-1);
    assert.notEqual(two, one);
    two.open();
    assert.deepEqual(two.sent.filter((m) => m.t === 'block'), [first]);
  });
});

test('with more waiting than the phone keeps, a block and a report are not what is dropped', () => {
  const n = open();
  for (let i = 0; i < 40; i += 1) n.send({ t: 'wave', handle: 'w' + i });
  n.send({ t: 'block', handle: 'h1' });
  n.send({ t: 'report', handle: 'h1', why: 'x' });
  const [sock] = FakeSocket.all;
  sock.open();
  return new Promise((r) => setTimeout(r, 1500)).then(() => {   // the rest of a full queue goes one at a time
    assert.deepEqual(sock.sent.slice(-2).map((m) => m.t), ['block', 'report']);
  });
});
