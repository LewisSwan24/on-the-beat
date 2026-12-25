// A block and a report hold for the night: also when the other person left first, and also when they are said twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom } from '../relay/room.js';
import { createRelay } from '../relay/server.js';
import { helpers, pause } from './relay-harness.js';

/** Two on SAY HI, and the handle each sees of the other. */
function two() {
  const room = createRoom({ spots: ['merch'] });
  for (const id of ['ana', 'ben']) { room.join(id); room.arm(id, 'hi', room.viewFor(id).me.rev); }
  return { room, ben: room.viewFor('ana').near[0].handle };
}

test('blocking somebody who has just left still holds when they come back', () => {
  const { room, ben } = two();
  room.leave('ben');
  assert.equal(room.block('ana', ben), true);
  room.join('ben');
  room.arm('ben', 'hi', room.viewFor('ben').me.rev);
  assert.equal(room.viewFor('ana').near.length, 0);
  assert.equal(room.viewFor('ben').near.length, 0);
});

test('a report about somebody who has just left names them to the team', () => {
  const { room, ben } = two();
  room.leave('ben');
  room.report('ana', ben, 'followed me');
  assert.equal(room.reports().at(-1).about, 'ben');
});

test('an action said again under the same name is done once', async () => {
  const relay = await createRelay({ port: 0, host: '127.0.0.1' });
  const { phone, cleanup } = helpers(() => relay.port);
  try {
    const ana = await phone('said-twice');
    const r = [...relay.rooms.values()][0];
    const report = { t: 'report', handle: null, why: 'loud', once: 'abc1' };
    ana.send(report);
    ana.send(report);
    ana.send({ ...report, once: 'abc2' });
    await pause(200);
    assert.equal(r.room.reports().length, 2);
  } finally { cleanup(); await relay.close(); }
});
