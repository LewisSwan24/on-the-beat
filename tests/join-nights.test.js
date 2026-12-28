// ON THE BEAT — two halves of a night made one (cloudflare/join-nights.js), with real rooms on both sides of the gap.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom } from '../relay/room.js';
import { joinNights, joinRooms } from '../cloudflare/join-nights.js';

const clock = { t: Date.UTC(2026, 11, 28, 10) };
const now = () => clock.t;
const plain = (x) => JSON.parse(JSON.stringify(x));
const room = (restore) => createRoom({ now, ...(restore ? { restore } : {}) });
/** The two halves: `before` acts in the first, then everybody named is back in an empty room and `after` acts there. */
function halves(before, after, people = ['ana', 'ben', 'cai']) {
  const was = room();
  for (const id of people) was.join(id);
  before(was);
  clock.t += 60_000;
  const is = room();
  for (const id of people) is.join(id);
  after(is);
  return room(plain(joinRooms(plain(was.dump()), plain(is.dump()))));
}
const near = (r, a, b) => r.viewFor(a, r.board()).near.find((x) => x.handle === r.viewFor(a, r.board()).near[b]?.handle)?.handle;
const helps = (r) => plain(r.dump()).reports.filter((x) => x.help);

test('asks for help: one of each half, one made again, and one the team dealt with since', () => {
  const r = halves((a) => {
    a.report('ana', null, 'by the bar', { help: true });
    a.report('ben', null, 'dizzy', { help: true, kind: 'unwell' });
    a.report('dee', null, 'x', { help: true });   // nobody here by that name: nothing
  }, (b) => {
    b.report('ben', null, '', { help: true });
    b.report('cai', null, 'on the stairs', { help: true });
    const mine = plain(b.dump()).reports.find((x) => x.from === 'ben');
    b.markHandled(mine.id, true);
  });
  const all = helps(r);
  assert.deepEqual(all.map((x) => [x.from, x.why, !!x.handledAt]), [['ana', 'by the bar', false], ['ben', 'dizzy', true], ['cai', 'on the stairs', false]]);
  assert.equal(new Set(all.map((x) => x.id)).size, 3);
  r.report('ana', null, 'another', { kind: 'other' });
  assert.equal(new Set(plain(r.dump()).reports.map((x) => x.id)).size, 4, 'and the next one has a name of its own');
});

test('NOT NOW said since holds, a block from before holds, and a match the two made meanwhile is over', () => {
  const r = halves((a) => {
    a.arm('ana', 'hi'); a.arm('ben', 'hi');
    a.block('ana', near(a, 'ana', 0));
  }, (b) => {
    for (const id of ['ana', 'ben']) b.arm(id, 'hi');
    b.wave('ana', near(b, 'ana', 0));
    b.wave('ben', near(b, 'ben', 0));
    assert.equal(b.viewFor('ana', b.board()).matches.length, 1);
    b.setInvisible('cai', true, 'phone');
  });
  const ana = r.viewFor('ana', r.board());
  assert.equal(ana.matches.length, 0);
  assert.equal(ana.near.length, 0);
  assert.equal(r.viewFor('cai', r.board()).me.invisible, true);
});

test('what the team set: since, or else as it stood; and no two of its lines have one name', () => {
  const was = room().dump(), is = room().dump();
  Object.assign(was, { notice: { text: 'old', at: 1 }, opener: { track: 'Symphony', at: 1 }, pausedAt: 0, teamBoard: [{ id: 'l1', text: 'a', at: 1 }, { id: 'l2', text: 'b', at: 2 }], handed: [{ id: 'h4', text: 'a scarf', at: 1 }], teamLog: [{ id: 1, at: 1, kind: 'opener' }], waits: [{ place: 'bar', level: 'long', at: 1 }] });
  Object.assign(is, { notice: { text: 'new', at: 9 }, teamBoard: [{ id: 'l1', text: 'c', at: 9 }], handed: [{ id: 'h1', text: 'a key', at: 9 }], teamLog: [{ id: 1, at: 9, kind: 'notice' }], waits: [{ place: 'bar', level: 'none', at: 9 }] });
  const out = joinRooms(plain(was), plain(is));
  assert.equal(out.notice.text, 'new');
  assert.deepEqual(out.earlier.map((x) => x.text), ['old']);
  assert.equal(out.opener.track, 'Symphony');
  assert.deepEqual(out.teamBoard.map((x) => [x.id, x.text]), [['l1', 'a'], ['l2', 'b'], ['l3', 'c']]);
  assert.deepEqual(out.handed.map((x) => x.id), ['h4', 'h5']);
  assert.deepEqual(out.teamLog.map((x) => x.id), [1, 2]);
  assert.deepEqual(out.waits.map((x) => x.level), ['none']);
});

test('rooms, sign-ins and wristbands of either half are there; a wristband that got somebody since is theirs', () => {
  const half = (key, o) => ({ v: 1, at: 1, staffKey: key.repeat(64), rooms: [], bands: [], gone: [], tokens: [], ...o });
  const e = (key) => ({ key, room: room().dump(), heard: [[key, 1]], sound: [], tells: [], clips: [] });
  const out = joinNights(
    half('a', { rooms: [e('x'), e('y')], bands: [{ id: '1', person: 'ana' }, { id: '2', person: 'ben' }], gone: [['3', 1]], tokens: [['t1', {}]] }),
    half('b', { at: 2, rooms: [e('y'), e('z')], bands: [{ id: '1', person: null, waiting: true }, { id: '2', person: 'cai' }, { id: '3', person: 'dee' }], tokens: [['t2', {}]] }),
  );
  assert.deepEqual(out.rooms.map((r) => r.key), ['x', 'y', 'z']);
  assert.deepEqual(out.bands.map((b) => [b.id, b.person]), [['1', 'ana'], ['2', 'cai'], ['3', 'dee']]);
  assert.deepEqual(out.tokens.map(([t]) => t), ['t1', 't2']);
  assert.deepEqual([out.gone, out.at, out.staffKey[0]], [[], 2, 'a']);
});
