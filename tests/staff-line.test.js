// ON THE BEAT — the staff page on a line that is slow, drops, or is not there yet: the page itself (page.js).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRelay } from '../relay/server.js';
import { makeEntry } from '../relay/staff.js';
import { openPage } from './page.js';
import { helpers, pause } from './relay-harness.js';

const VENUE = 'test-night-zara-larsson';
let relay, p, h, ana;
const start = async (port) => createRelay({ port, host: '127.0.0.1', clock: () => Date.now(), staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
before(async () => {
  relay = await start(0);
  h = helpers(() => relay.port);
  p = await openPage({ port: relay.port, path: '/staff' });
});
after(async () => { h.cleanup(); await p.close(); await relay.close(); });
const field = (id) => p.all('[id="' + id + '"]')[0];
const report = () => relay.rooms.get(VENUE).room.reports().filter((r) => r.help).at(-1);

test('opened with no signal, it says so, and has its list of venues once there is one', async () => {
  await p.reach(false);
  await p.open('/app/staff/Staff.jsx');
  await p.until('Not connected. This page goes on trying by itself.', 8000);
  await p.reach(true);
  await p.until(() => p.all('option').length, 9000);
  await p.until(() => !p.text().includes('Not connected'));
});

test('a line that drops while the passcode is checked says so, and the passcode is still there to send again', async () => {
  p.lag = 400;
  await p.type(field('venue'), VENUE);
  await p.type(field('code'), 'test-passcode-1');
  await p.tap('SIGN IN');
  await p.until('SIGNING IN');
  await p.reach(false);
  await p.until('The line dropped before an answer came.');
  p.lag = 0;
  await p.reach(true);
  assert.equal(field('code').value, 'test-passcode-1');
  await p.tap('SIGN IN');
  await p.until('REPORTS', 9000);
});

test('on a slow line a button tapped twice does once what it says, and words are not lost', async () => {
  ana = await h.phone(VENUE);
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await p.until('by the left bar');
  p.lag = 1500;
  await p.tap('ON THE WAY');
  await p.tap('ON THE WAY');
  await p.until('NOT COMING AFTER ALL', 6000);
  await pause(1800);
  assert.ok(report().comingAt, 'still on the way');
  p.lag = 0;
  await p.tap('HANDLED');
  await p.until(() => !p.text().includes('Someone needs help'));
  assert.ok(report().handledAt);
});

test('a tap or words that cannot go are not taken for sent: the page says it is not connected, and keeps the words', async () => {
  ana.send({ t: 'report', help: true, why: 'on the stairs' });
  await p.until('on the stairs');
  await p.reach(false);
  await p.tap('ON THE WAY');
  await p.until('Not connected since');
  assert.equal(report().comingAt, 0);
  const box = p.all('input').find((x) => x.getAttribute('aria-label') === 'Write to the person who asked for help');
  await p.type(box, 'stay there');
  await p.tap(p.all('button').find((b) => p.said(b) === 'SEND' && b.getAttribute('type') === 'submit'));
  assert.equal(p.all('input').find((x) => x.getAttribute('aria-label') === 'Write to the person who asked for help').value, 'stay there');
  await p.reach(true);
  await p.until(() => !p.text().includes('Not connected since'), 9000);
  await p.until('on the stairs');
  assert.equal(report().reply ?? null, null, 'and nothing is sent behind their back');
});

test('words that went just as the line dropped are named, to be looked at before they are sent again', async () => {
  p.lag = 300;
  const box = p.all('input').find((x) => x.getAttribute('aria-label') === 'Write to the person who asked for help');
  await p.type(box, 'I am at the door');
  await p.tap(p.all('button').find((b) => p.said(b) === 'SEND' && b.getAttribute('type') === 'submit'));
  await p.reach(false);
  p.lag = 0;
  await p.reach(true);
  await p.until(/What you did at .* may not have been sent/, 9000);
  await p.until('I am at the door');
});
