// Two on the team and one ask for help: neither may think that the other has gone, and the one who waits hears nothing untrue.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRelay, WS_PATH } from '../relay/server.js';
import { makeEntry } from '../relay/staff.js';
import { openPage } from './page.js';
import { helpers, pause } from './relay-harness.js';
import { WebSocket } from 'ws';
import { createRoom } from '../relay/room.js';

/** An ask for help from `ana`, and what her phone and the staff see of it. */
function asked() {
  let t = 1_800_000_000_000;
  const room = createRoom({ now: () => t });
  room.join('ana');
  room.report('ana', null, 'by the stairs', { help: true });
  const { id } = room.reports()[0];
  return { room, id, later: (ms) => { t += ms; }, hers: () => room.viewFor('ana').reported[0], staff: () => room.staffReports().find((r) => r.id === id) };
}

test('two are on the way and one turns back: whoever asked is still told that somebody is coming, and the staff see who', () => {
  const { room, id, later, hers, staff } = asked();
  room.markComing(id, true, { who: 'd1', by: 'Mia' });
  later(1000);
  room.markComing(id, true, { who: 'd2', by: 'Ben' });
  const since = hers().comingAt;
  assert.deepEqual(staff().going.map((g) => [g.who, g.by]), [['d1', 'Mia'], ['d2', 'Ben']]);
  later(1000);
  room.markComing(id, false, { who: 'd1' });
  assert.equal(hers().comingAt, since);
  assert.equal(hers().offAt || 0, 0);
  assert.deepEqual(staff().going.map((g) => g.by), ['Ben']);
  room.markComing(id, false, { who: 'd2' });
  assert.equal(hers().comingAt, 0);
  assert.ok(hers().offAt, 'and only now that nobody is');
});

test('one who is not on the way cannot take back what somebody else said, unless they say that nobody is going', () => {
  const { room, id, hers, staff } = asked();
  room.markComing(id, true, { who: 'd1', by: 'Mia' });
  assert.equal(room.markComing(id, false, { who: 'd2' }), false);
  assert.ok(hers().comingAt);
  assert.equal(room.markComing(id, false, { who: 'd2', all: true }), true);
  assert.equal(hers().comingAt, 0);
  assert.deepEqual(staff().going, []);
});

test('a staff page from before this still says it and takes it back', () => {
  const { room, id, hers, staff } = asked();
  room.markComing(id, true);
  assert.ok(hers().comingAt);
  assert.deepEqual(staff().going.map((g) => g.by), ['']);
  room.markComing(id, false);
  assert.equal(hers().comingAt, 0);
});

test('a report is taken from nobody, or from the one the page showed: a tap that came second changes nothing', () => {
  const { room, id, staff } = asked();
  assert.equal(room.takeOn(id, 'Mia', ''), true);
  assert.equal(room.takeOn(id, 'Ben', ''), false, 'Ben had not seen that Mia has it');
  assert.equal(staff().takenBy, 'Mia');
  assert.equal(room.takeOn(id, '', 'Ben'), false);
  assert.equal(room.takeOn(id, 'Ben', 'Mia'), true);
  assert.equal(room.takeOn(id, ''), true, 'a page from before this says nothing of what it showed');
});

test('opened again later, it waits for somebody anew: who went the first time is not on the way now', () => {
  const { room, id, later, hers, staff } = asked();
  room.markComing(id, true, { who: 'd1', by: 'Mia' });
  room.takeOn(id, 'Mia', '');
  room.replyTo(id, 'Stay there');
  later(60_000);
  room.markHandled(id, true);
  later(50 * 60_000);
  room.markHandled(id, false);
  assert.equal(hers().comingAt, 0);
  assert.deepEqual(staff().going, []);
  assert.equal(staff().takenBy, undefined);
  later(2 * 60_000 + 1000);
  assert.equal(room.helpWaiting(), true, 'the devices are called again');
  // HANDLED by a slip and put right at once: Mia is still walking there.
  room.markComing(id, true, { who: 'd1', by: 'Mia' });
  room.markHandled(id, true);
  later(5000);
  room.markHandled(id, false);
  assert.ok(hers().comingAt);
  assert.deepEqual(staff().going.map((g) => g.by), ['Mia']);
});

test('somebody said that they were on the way, and five minutes later it is still open: the devices are called once more', () => {
  const { room, id, later, hers, staff } = asked();
  later(30_000);
  room.markComing(id, true, { who: 'd1', by: 'Mia' });
  later(4 * 60_000);
  assert.equal(room.helpWaiting(), false);
  later(60_000 + 1000);
  assert.equal(room.helpWaiting(), true);
  assert.ok(room.urgentWaits(), 'and it is urgent again');
  assert.ok(hers().comingAt, 'the one who asked is told nothing new');
  assert.equal(staff().again, 1);
  later(20 * 60_000);
  assert.equal(room.helpWaiting(), false, 'once');
  room.markHandled(id, true);
  assert.ok(!room.urgentWaits());
});

// The page itself, beside a second one that is played by hand.
const VENUE = 'test-night-zara-larsson';
let relay, p, h, ana, ben;
before(async () => {
  relay = await createRelay({ port: 0, host: '127.0.0.1', staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
  h = helpers(() => relay.port);
  p = await openPage({ port: relay.port, path: '/staff' });
  await p.open('/app/staff/Staff.jsx');
  await p.until(() => p.all('option').length);
  await p.type(p.all('[id="venue"]')[0], VENUE);
  await p.type(p.all('[id="code"]')[0], 'test-passcode-1');
  await p.tap('SIGN IN');
  await p.until('REPORTS', 9000);
  ana = await h.phone(VENUE);
  ben = await signedIn();
});
after(async () => { h.cleanup(); ben?.ws.terminate(); await p.close(); await relay.close(); });
const until = async (what, test, ms = 3000) => { for (const end = performance.now() + ms; !test();) { if (performance.now() > end) throw new Error('waited for ' + what + '; the page says: ' + p.text().slice(0, 900)); await pause(15); } };
/** Ben, on a device of his own. */
async function signedIn() {
  const ws = new WebSocket('ws://127.0.0.1:' + relay.port + WS_PATH);
  const s = { ws, reports: null, send: (m) => ws.send(JSON.stringify(m)) };
  ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.t === 'reports') s.reports = m.reports; });
  await new Promise((r) => { ws.once('open', r); });
  s.send({ t: 'staff', venue: VENUE, code: 'test-passcode-1' });
  await until('the list', () => s.reports);
  return s;
}
const asks = () => relay.rooms.get(VENUE).room.reports().filter((r) => r.help && !r.handledAt).reverse();
const has = (words) => p.all('button').some((b) => p.said(b) === words);

test('the page: Ben said it first, so my tap adds me and he stays on the way', async () => {
  ana.send({ t: 'report', help: true, why: 'by the left bar' });
  await p.until('by the left bar');
  await pause(800);
  await until('it on his device too', () => ben.reports.some((r) => r.help));
  const seen = p.all('button').find((b) => p.said(b) === 'ON THE WAY');
  ben.send({ t: 'coming', id: asks()[0].id, on: true, who: 'ben-tablet', by: 'Ben' });
  await p.tap(seen);   // decided before Ben's word got here
  await p.until('You are on the way.');
  await p.until('is on the way, since');
  assert.deepEqual(asks()[0].going.map((g) => g.by), ['Ben', '']);
  assert.ok(!has('ON THE WAY'));
  await p.tap('NOT COMING AFTER ALL');
  await p.until('Somebody else is still on the way, so they are told nothing.');
  assert.ok(asks()[0].comingAt, 'one tap takes nothing back');
  await p.tap('LEAVE IT');
  await p.type(p.all('input').find((x) => x.getAttribute('aria-label') === 'Your name on the team'), 'Mia');
  await p.tap('TELL THE TEAM');
  await until('my name beside it', () => asks()[0].going[1]?.by === 'Mia');
  await p.tap('NOT COMING AFTER ALL');
  await p.tap('YES, I’M NOT GOING');
  await until('only Ben to be left', () => asks()[0].going.length === 1);
  assert.ok(asks()[0].comingAt, 'and she is still told that somebody is coming');
  await p.until(() => has('I’M GOING TOO') && has('NOBODY IS GOING'));
});

test('the page: two cards change places under the finger, and a tap in that moment is not taken', async () => {
  const id = asks()[0].id;
  relay.rooms.get(VENUE).room.markComing(id, false, { all: true });
  const cat = await h.phone(VENUE);
  cat.send({ t: 'report', help: true, why: 'under the balcony' });
  await p.until('under the balcony');
  await p.tap(p.all('button').find((b) => p.said(b) === 'HANDLED'));
  await pause(100);
  assert.equal(asks().length, 2, 'the tap came as the cards moved');
  await pause(800);
  await p.tap(p.all('button').find((b) => p.said(b) === 'HANDLED'));
  await until('the first card to go', () => asks().length === 1);
});
