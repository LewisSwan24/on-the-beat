// An error in work that no message asked for (a timer, one person's view) loses that piece. The relay stays up for everyone else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRelay } from '../relay/server.js';
import { helpers } from './relay-harness.js';

const VENUE = 'one-goes-wrong';

test('one person whose view cannot be made: nobody else misses theirs, and the log says what broke and not whose it was', async (t) => {
  const said = [];
  t.mock.method(console, 'log', (...a) => said.push(a.join(' ')));
  const relay = await createRelay({ port: 0, host: '127.0.0.1' });
  const { phone, cleanup } = helpers(() => relay.port);
  try {
    const ana = await phone(VENUE);
    const ben = await phone(VENUE);
    const r = [...relay.rooms.values()].find((x) => x.sockets.size === 2);
    const first = [...r.sockets][0].me;   // Ana's, so the one after it is Ben's
    const made = r.room.viewFor;
    r.room.viewFor = (id, ...rest) => { if (id === first) throw new TypeError('a secret about them'); return made(id, ...rest); };
    ben.send({ t: 'profile', name: 'Ben', contact: '' });
    assert.equal((await ben.until((v) => v.me.name === 'Ben')).me.name, 'Ben');
    assert.notEqual(ana.view.me.name, 'Ben');
    const line = said.filter((x) => x.startsWith('timer: view threw'));
    assert.equal(line.length, 1, 'said once, not at every push');
    assert.match(line[0], /TypeError/);
    assert.ok(!said.join().includes('a secret') && !said.join().includes(first), 'neither the message nor the person');
  } finally { cleanup(); await relay.close(); }
});

test('one venue whose proximity cannot be worked out: the next venue is still looked at', async () => {
  const relay = await createRelay({ port: 0, host: '127.0.0.1' });
  const { phone, cleanup } = helpers(() => relay.port);
  try {
    await phone('first-venue');
    await phone('second-venue');
    const [a, b] = [...relay.rooms.values()];
    let looked = 0;
    a.room.nearTick = () => { throw new RangeError('no'); };
    b.room.nearTick = () => { looked += 1; return false; };
    relay.tickNear();
    assert.ok(looked >= 1);
  } finally { cleanup(); await relay.close(); }
});
