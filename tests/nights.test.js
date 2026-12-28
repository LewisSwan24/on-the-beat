// ON THE BEAT — one night after another: what a relay that never stops keeps of last night (nothing), and when a night
// ends where the clocks change.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRoom } from '../relay/room.js';
import { nightOf } from '../relay/night.js';
import { nextClock } from '../app/lib/goby.js';

const TZ = 'Australia/Brisbane';
const EIGHT_PM = Date.UTC(2026, 11, 28, 10, 0);
const NEXT_MORNING = Date.UTC(2026, 11, 28, 20, 0);   // 06:00
const MIN = 60_000;
const QUIZ = JSON.parse(readFileSync(new URL('./fixtures/quiz.json', import.meta.url), 'utf8'));

/** What a room is saved with, less what only counts or names the room itself. */
const kept = (r) => {
  const { salt, era, nextJoin, nextReport, nextMatch, quizHash, quizDeal, quietTill, ...rest } = JSON.parse(JSON.stringify(r.dump()));
  return rest;
};

test('three nights in a row: 06:00 leaves nothing of the night before in a room that is never let go', () => {
  const clock = { t: EIGHT_PM };
  const r = createRoom({ now: () => clock.t, quiz: QUIZ });
  const empty = kept(r);
  for (let night = 0; night < 3; night += 1) {
    clock.t = EIGHT_PM + night * 24 * 60 * MIN;
    const morning = NEXT_MORNING + night * 24 * 60 * MIN;
    const isOld = (t) => nightOf(t, TZ) !== nightOf(morning, TZ);
    const people = ['ana', 'ben', 'cy', 'dee', 'eve'].map((n) => n + night);
    const [ana, ben, cy, dee, eve] = people;
    for (const p of people) { r.join(p, p); r.arm(p, 'hi'); }
    const first = (viewer) => r.viewFor(viewer).near[0].handle;   // whoever is first on their list: this only fills the room
    r.wave(ana, first(ana)); r.wave(ben, first(ben));
    r.wave(cy, first(cy), true); r.wave(eve, first(eve));
    r.takeBack(eve, first(eve), 'hi');
    r.setNoArea(ana, true); r.setHelpLow(ben, true); r.setGoBy(ana, clock.t + 60 * MIN); r.showFor(cy, 30);
    assert.ok(r.report(ana, first(ana), 'why'));
    assert.ok(r.report(ben, null, 'please come', { help: true }));
    r.block(eve, first(eve));
    for (const p of [cy, dee]) {
      r.arm(p, 'guess');
      r.viewFor(p).quiz.questions.forEach((x, q) => { const src = QUIZ.find((y) => y.q === x.q); r.answer(p, q, x.options.indexOf(src.options[src.answer])); });
    }
    r.team(cy, r.viewFor(cy).teams[0].handle);
    for (const p of [ana, ben]) r.pick(p, 'Treasure');
    r.arm(ana, 'song'); r.arm(ben, 'song');
    r.like(ana, r.viewFor(ana).wall[0].handle);
    r.postClip(ana, 'c1'); r.postClip(ben, 'c2');
    r.arm(ana, 'dance'); r.arm(ben, 'dance');
    r.danceBack(ana, r.viewFor(ana).floor[0].handle, 'c3');
    assert.equal(r.fillCard(ana, { venue: 'A hall' }), 'ok');
    r.finish(ana, r.viewFor(ana).matches[0].id, 'cant');
    assert.ok(r.setNotice('An earlier word.'));
    clock.t += MIN;
    const said = {
      setOpener: ['Treasure'], setNotice: ['The bar shuts at ten.', '', true], setTimes: [{ doors: '19:30', support: '20:00', break: '20:45', headline: '21:15', end: '23:30' }],
      setClosed: [['song']], setPlaces: [[r.viewFor(ana).spots[0]], [], [], []], setFind: [r.viewFor(ana).spots[1], 'under the clock'],
      setInfo: ['water', 'By the stairs.'], setWait: ['bar', 'long'], handIn: ['a green scarf'], boardAdd: ['Back door at ten.', 'Sam'],
      planNotice: ['Last trains soon.', clock.t + 60 * MIN], planCards: [['dance'], clock.t + 90 * MIN], planQuiet: [30, clock.t + 100 * MIN],
      askBack: ['the desk'], bench: [r.dump().reports.find((x) => x.about)?.id, true], setSeated: [true], setPaused: [true],
    };
    for (const [fn, args] of Object.entries(said)) assert.ok(r[fn](...args), fn + ' was taken');
    assert.ok(r.readLoud(ana, r.notice().at));
    r.logAdd('opener', 'Treasure');
    const full = kept(r);
    const untouched = Object.keys(full).filter((k) => JSON.stringify(full[k]) === JSON.stringify(empty[k]));
    // Two in a pair, and what ends a meeting for good, are not in here; everything else is, or this test says nothing of it.
    assert.deepEqual(untouched, ['joins', 'tombs', 'ended', 'unseatedAt', 'timers', 'duos', 'duoPoints', 'written']);
    r.leave(eve);   // home early: forgotten with the rest

    clock.t = morning;
    for (const p of r.ids()) r.forgetPerson(p);
    r.forgetLeft(isOld); r.forgetReports(isOld); r.letGo(isOld);
    assert.deepEqual(kept(r), empty, 'after night ' + (night + 1));
  }
});

test('a night ends at 06:00 on the wall, where the clocks went forward or back during it', () => {
  // Sydney: 3:00 comes straight after 1:59 on 4 October 2026; 2:59 is followed by 2:00 on 5 April 2026.
  const forward = Date.UTC(2026, 9, 3, 19, 0);   // 06:00 on the 4th there, five hours after midnight
  assert.equal(nightOf(forward - 1, 'Australia/Sydney'), '2026-10-03');
  assert.equal(nightOf(forward, 'Australia/Sydney'), '2026-10-04');
  const back = Date.UTC(2026, 3, 4, 20, 0);      // 06:00 on the 5th there, seven hours after midnight
  assert.equal(nightOf(back - 1, 'Australia/Sydney'), '2026-04-04');
  assert.equal(nightOf(back, 'Australia/Sydney'), '2026-04-05');
  assert.equal(nightOf(Date.UTC(2027, 0, 1, 2, 0), 'Europe/London'), '2026-12-31', 'New Year is still the old one\'s night');
});

test('a time to go set before the clocks change is the time on the wall', () => {
  const was = process.env.TZ;
  process.env.TZ = 'Australia/Sydney';
  try {
    const ten = Date.UTC(2026, 9, 3, 12, 0);   // 22:00, four hours before the clocks go forward
    const at = nextClock('05:30', ten);
    assert.equal(new Date(at).getHours() + ':' + new Date(at).getMinutes(), '5:30');
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

test('the phone keeps the record of a night, and nothing of what it worked with that night', async () => {
  const box = {};
  globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: (k) => { delete box[k]; } };
  const store = await import('../app/lib/store.js');
  const state = { look: 'green scarf', blocked: [{ handle: 'h1' }], bandSecret: 'x', helpAsk: { kind: 'unwell' }, somethingNew: 1 };
  const night = { me: 'aa', show: { venue: 'A hall' }, state, events: [{ at: 1, text: 'arrived' }], matches: { m1: { id: 'm1', name: 'Ben' } } };
  store.save({ nights: { '2026-01-01': night, [store.tonightKey()]: night }, kept: [] });
  const { nights } = JSON.parse(Object.values(box)[0]);
  assert.deepEqual(nights['2026-01-01'], { ...night, state: {} });
  assert.deepEqual(nights[store.tonightKey()], night, 'tonight is whole');
  delete globalThis.localStorage;
});
