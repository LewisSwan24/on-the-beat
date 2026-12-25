// ON THE BEAT — who is off this phone's own screens tonight: passed on, or blocked before the relay could hear of it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptWithout, withoutBlocked, withoutPassed } from '../app/lib/passed.js';
import { lastKnownMeeting, matchScreen, shownMatch } from '../app/lib/found.js';

const T = Date.UTC(2026, 11, 25, 11, 0);
const meeting = (id, name) => ({ id, name, at: T, spot: 'by the door', number: 12, found: false });
const view = () => ({ me: { name: 'Ben' }, near: [{ handle: 'h1' }, { handle: 'h2' }], wall: [], floor: [], teams: [], matches: [meeting('m1', 'Ana'), meeting('m2', 'Cai')] });

test('a block with no signal takes the person and their meeting off this phone at once', () => {
  const out = withoutBlocked(view(), [{ handle: 'm1' }, { handle: 'h2' }]);
  assert.deepEqual(out.matches.map((m) => m.id), ['m2']);
  assert.deepEqual(out.near.map((p) => p.handle), ['h1']);
  assert.equal(shownMatch(out, { m1: meeting('m1', 'Ana') }, 'm1'), null);
  assert.equal(matchScreen('mate', null), 'home', 'so the meeting page closes');
});

test('passing on somebody leaves a meeting made before, and with nobody to leave out the view is the same object', () => {
  const v = view();
  assert.equal(withoutPassed(v, [{ handle: 'm1' }]).matches.length, 2);
  assert.equal(withoutBlocked(v, undefined), v);
  assert.equal(withoutBlocked(v, []), v);
  assert.equal(withoutBlocked(v, [{ handle: 'somebody who left' }]), v);
});

test('opened again with no signal, the phone does not name a meeting that was blocked', () => {
  const kept = { m1: meeting('m1', 'Ana') };
  assert.ok(lastKnownMeeting(null, kept, T + 60_000), 'without a block it says who you were meeting');
  assert.equal(lastKnownMeeting(null, keptWithout(kept, [{ handle: 'm1' }]), T + 60_000) ?? null, null);
  assert.equal(keptWithout(undefined, [{ handle: 'm1' }]), undefined);
});
