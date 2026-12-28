// ON THE BEAT — the app left open past the end of the night, whole: what it stood on, and where it goes.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRelay } from '../relay/server.js';
import { openPage } from './page.js';

let relay, p;
before(async () => { relay = await createRelay({ port: 0, host: '127.0.0.1', clock: () => Date.now() }); p = await openPage({ port: relay.port }); });
after(async () => { await p.close(); await relay.close(); });

const NIGHT_MS = 19 * 60 * 60_000;   // the tests' day is at about noon (midday-tz.js): past 06:00, wherever the hour stands

/** From the venue list to Home, in the show for a test night. */
async function comeIn() {
  await p.until(() => p.button(/ZARA LARSSON/));
  await p.tap(/ZARA LARSSON/);
  await p.tap("THAT'S THE ONE");
  await p.until('SAY HI');
}

test('left open past 06:00 with no signal, a phone goes back to choosing a venue, says so, and can come in again', async () => {
  localStorage.setItem('otb:v1', JSON.stringify({ promisesSeen: true, startSeen: true, tellOffered: true, guideSeen: true, name: 'Ana' }));
  await p.open('/app/App.jsx');
  await comeIn();
  await p.jump(60_000);
  assert.equal(p.button("THAT'S THE ONE"), undefined, 'a minute on, the night goes on');
  await p.reach(false);
  await p.jump(NIGHT_MS);
  await p.until('Where are you tonight?');
  await p.until('The night is over.');
  assert.equal(p.button('SAY HI'), undefined, 'no card of a night that is over');
  const nights = () => Object.values(JSON.parse(localStorage.getItem('otb:v1')).nights);
  await p.until(() => nights().every((n) => n.left));
  assert.deepEqual(nights().map((n) => [n.show.venue, n.state]), [['ON THE BEAT test night', {}]], 'its record stays, and nothing it was lived with');
  await p.reach(true);
  await comeIn();
});

test('the same with a signal and a sheet open over Home', async () => {
  await p.tap('Menu');
  await p.jump(24 * 60 * 60_000);
  await p.until('Where are you tonight?');
  await p.until('The night is over.');
});

test('a night left by hand does not end a second time', async () => {
  const { followNight, endNight, startNight, tonight } = await p.load('/app/lib/store.js');
  const s = startNight({ nights: {} }, { room: 'a', venue: 'A' });
  const { me } = tonight(s);
  const left = endNight(s, me);
  assert.deepEqual(followNight(null, tonight(s)), { inNow: me, over: null });
  assert.deepEqual(followNight(me, null), { inNow: null, over: me });
  assert.deepEqual(followNight(me, tonight(left)), { inNow: null, over: null });
  assert.deepEqual(followNight(null, null), { inNow: null, over: null });
  assert.equal(endNight(s, 'nobody'), s);
});
