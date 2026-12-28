// ON THE BEAT — GET HELP from the button to the team: the whole app in a page (page.js), and the team on their own sockets.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createRelay, WS_PATH } from '../relay/server.js';
import { createRoom } from '../relay/room.js';
import { heldAsk, helpNow } from '../app/lib/help.js';
import { makeEntry } from '../relay/staff.js';
import { openPage } from './page.js';
import { helpers, pause } from './relay-harness.js';

const VENUE = 'test-night-zara-larsson';
let relay, p, h;
const team = new Set();
const start = async (port) => createRelay({ port, host: '127.0.0.1', clock: () => Date.now(), staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
before(async () => {
  relay = await start(0);
  h = helpers(() => relay.port);
  p = await openPage({ port: relay.port });
  localStorage.setItem('otb:v1', JSON.stringify({ promisesSeen: true, startSeen: true, tellOffered: true, guideSeen: true, name: 'Ana' }));
  await p.open('/app/App.jsx');
  await p.tap(/ZARA LARSSON/);
  await p.tap("THAT'S THE ONE");
  await p.until('SAY HI');
});
after(async () => { for (const s of team) s.ws.terminate(); h.cleanup(); await p.close(); await relay.close(); });

/** Somebody on the team, signed in: the reports as their page has them. */
async function staff() {
  const ws = new WebSocket('ws://127.0.0.1:' + relay.port + WS_PATH);
  const s = { ws, reports: [], send: (m) => ws.send(JSON.stringify(m)), helps: () => s.reports.filter((r) => r.help && !r.handledAt) };
  team.add(s);
  let inside;
  const signed = new Promise((r) => { inside = r; });
  ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.t === 'staff') inside(m.ok); if (m.t === 'reports') s.reports = m.reports; });
  await new Promise((r) => { ws.once('open', r); });
  s.send({ t: 'staff', venue: VENUE, code: 'test-passcode-1' });
  assert.equal(await signed, true);
  s.gone = async () => { team.delete(s); ws.close(); await pause(50); };
  return s;
}
const until = async (what, test, ms = 3000) => { for (const end = performance.now() + ms; !test();) { if (performance.now() > end) throw new Error('waited for ' + what); await pause(15); } };

async function ask(words = '') {
  if (!p.button('Get help from the venue team')) await p.tap('Menu');
  await p.tap('Get help from the venue team');
  await p.until('Should someone come to you?');
  if (words) await p.type(p.all('textarea')[0] ?? p.all('input')[0], words);
  await p.tap('ASK THEM TO COME');
}
const over = async () => { await p.tap("I'M OK NOW"); await p.until(() => !p.button("I'M OK NOW")); };

test('with nobody on the team there, the phone says so at once, and stops saying it when somebody opens the page', async () => {
  await ask('by the left bar');
  await p.until(/nobody from the team has the app open/);
  assert.doesNotMatch(p.text(), /the venue team has it/);
  const ana = await staff();
  assert.deepEqual(ana.helps().map((r) => r.why), ['by the left bar'], 'it was waiting for them');
  await p.until('the venue team has it.', 8000);
  // One who loads the page again is not gone.
  await ana.gone();
  await pause(6000);
  assert.match(p.text(), /the venue team has it\./);
  await p.jump(30_000);
  await p.until('so do not wait for it', 8000);
  await over();
});

test('two on the team have it at once, and the phone says somebody is coming when either says so', async () => {
  const [ana, ben] = [await staff(), await staff()];
  await ask('dizzy');
  await until('both pages', () => ana.helps().length === 1 && ben.helps().length === 1);
  await p.until('the venue team has it.');
  ben.send({ t: 'coming', id: ben.helps()[0].id, on: true });
  await p.until('Someone is on the way');
  await until('the other page', () => ana.helps()[0].comingAt);
  ben.send({ t: 'coming', id: ben.helps()[0].id, on: false });
  await p.until('Nobody from the venue team is on the way now.');
  // Asked again it is the same ask with new words.
  await p.tap('CHANGE THE WORDS');
  await p.type(p.all('textarea')[0] ?? p.all('input')[0], 'by the stairs now');
  await p.tap(p.all('button').find((b) => b.getAttribute('type') === 'submit'));
  await until('the new words', () => ana.helps()[0].why === 'by the stairs now');
  assert.equal(ana.helps().length, 1);
  await over();
  await until('the team to hear that they are ok', () => !ana.helps().length && !ben.helps().length);
  await ana.gone(); await ben.gone();
});

test('asked for with no signal it is never said to be with the team; it arrives once, when there is one', async () => {
  const ana = await staff();
  await p.reach(false);
  await pause(50);
  await ask('no signal here');
  await p.until('Not sent: the team does not know yet');
  await pause(300);
  assert.equal(ana.helps().length, 0);
  await p.reach(true);
  await until('it to arrive', () => ana.helps().length === 1, 9000);
  await p.until('the venue team has it.');
  assert.equal(ana.helps()[0].why, 'no signal here');
  // And the phone goes dark: the team still has the ask, and where it was.
  await p.reach(false);
  await pause(300);
  assert.equal(ana.helps().length, 1);
  await p.reach(true);
  await p.until('the venue team has it.', 9000);
  assert.equal(ana.helps().length, 1, 'and not a second one');
  await over();
  await ana.gone();
});

test('from the wrist: the team has it, the wrist says who does, and a venue with no team takes none', async () => {
  const [bea, kim] = [await h.phone(VENUE), await h.wristband()];
  await h.pairBand(bea, kim);
  const answer = async (b) => { const was = b.helped; b.send({ t: 'help' }); await until('an answer', () => b.helped !== was); return b.helped.ok; };
  const hearing = (b) => b.ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.t === 'help') b.helped = m; });
  hearing(kim);
  const ana = await staff();
  await kim.until((s) => s.help === true, 5000);   // offered where there is a team
  assert.equal(await answer(kim), true);
  await until('the team', () => ana.helps().length === 1);
  await kim.until((s) => s.next === 'TEAM TOLD', 8000);
  assert.equal(await answer(kim), true, 'asked twice it is one ask');
  assert.equal(ana.helps().length, 1);
  bea.ws.terminate();   // the phone is dead, and the wrist is all they have
  ana.send({ t: 'coming', id: ana.helps()[0].id, on: true });
  await kim.until((s) => s.next === 'HELP IS COMING');
  ana.send({ t: 'coming', id: ana.helps()[0].id, on: false });
  await ana.gone();
  await p.jump(30_000);
  await kim.until((s) => s.next === 'FIND STAFF', 45_000);

  const [cat, lee] = [await h.phone('a room of our own'), await h.wristband()];
  await h.pairBand(cat, lee);
  hearing(lee);
  assert.notEqual(lee.show.help, true);
  assert.equal(await answer(lee), false);
});

test('a relay that starts again and knows nothing of the night: a phone whose ask was open asks again by itself, once', async () => {
  await ask('by the cloakroom');
  await p.until(() => p.button("I'M OK NOW"));
  const again = async () => { const { port } = relay; await relay.close(); team.clear(); relay = await start(port); };
  const asked = () => relay.rooms.get(VENUE)?.room.reports().filter((r) => r.help) ?? [];
  await until('the ask', () => asked().length);
  await pause(4500);   // known to have arrived: it is no longer said again for that
  await again();
  await until('the ask', () => asked().length, 12_000);
  assert.deepEqual(asked().map((r) => r.why), ['by the cloakroom']);
  await pause(2500);
  assert.equal(asked().length, 1);
  // One who said they were fine, on a line that was already dead, is not asked for.
  await relay.close();
  await p.tap("I'M OK NOW");
  relay = await start(relay.port);
  await until('the phone', () => relay.rooms.get(VENUE)?.room.size(), 12_000);
  await pause(2500);
  assert.equal(asked().length, 0);
  await p.until(() => !p.button("I'M OK NOW"));
});

/** What the relay holds of asks for help. */
const asks = () => relay.rooms.get(VENUE)?.room.reports().filter((r) => r.help) ?? [];
const waiting = () => asks().filter((r) => !r.handledAt);
const inAgain = () => until('the phone back', () => relay.rooms.get(VENUE)?.room.size(), 12_000);
const empty = async () => { const { port } = relay; await relay.close(); team.clear(); relay = await start(port); await inAgain(); await pause(300); };

test('taken back before it was known to have arrived: a relay that starts again hears nothing of it, and no alarm goes', async () => {
  await empty();
  p.deaf = true;
  try {
    await ask('never mind');
    await until('the ask', () => waiting().length === 1);
    const { port } = relay;
    await relay.close();
    await p.tap("I'M OK NOW");
    relay = await start(port);
    await inAgain();
  } finally { p.deaf = false; }
  await pause(2500);
  assert.equal(asks().length, 0, 'the team is not called for somebody who is fine');
  await p.until(() => !p.button("I'M OK NOW"));
});

test('taken back with no signal: an ask made from the wrist after that stands, and the phone shows it', async () => {
  await empty();
  await ask('first');
  await until('the ask', () => waiting().length === 1);
  await pause(4500);   // known to have arrived
  await p.reach(false);
  await p.tap("I'M OK NOW");
  await p.until(() => !p.button("I'M OK NOW"));
  await pause(20);
  relay.rooms.get(VENUE).room.askedAgain(asks()[0].from);   // what HELP held on their wristband does while an ask is open (helpFromBand)
  await p.reach(true);
  await inAgain();
  await pause(2500);
  assert.equal(waiting().length, 1, 'they asked again after they had said they were fine');
  await p.until(() => p.button("I'M OK NOW"));
  await over();
  await until('it to be taken back', () => !waiting().length);
});

test('taken back with no signal, and the page loaded again before there is one: it is taken back all the same', async () => {
  await empty();
  await ask('by the bar');
  await until('the ask', () => waiting().length === 1);
  await p.until(/nobody from the team|the venue team has it/);
  await p.reach(false);
  await p.tap("I'M OK NOW");
  await pause(50);
  await p.open('/app/App.jsx');
  await p.reach(true);
  await until('it to be taken back', () => !waiting().length, 12_000);
  await p.until(() => !p.button("I'M OK NOW"));
});

test('taken back before the relay showed it, and the page loaded again: taken back all the same', async () => {
  await empty();
  await ask('by the bar');
  p.sockets.at(-1).onmessage = () => {};   // sent, and the phone hears nothing more
  await until('the ask', () => waiting().length === 1);
  await p.reach(false);
  await p.tap("I'M OK NOW");
  await pause(50);
  await p.open('/app/App.jsx');
  await p.reach(true);
  await until('it to be taken back', () => !waiting().length, 12_000);
});

test('taken back and asked again with no signal: the new ask arrives, also over a page loaded again', async () => {
  await empty();
  await ask('first');
  await until('the ask', () => waiting().length === 1);
  await p.until(/nobody from the team|the venue team has it/);
  await p.reach(false);
  await p.tap("I'M OK NOW");
  await p.until(() => !p.button("I'M OK NOW"));
  await ask('second');
  await p.until('Not sent: the team does not know yet');
  await pause(50);
  await p.open('/app/App.jsx');
  await p.reach(true);
  await until('the new one', () => asks().length === 2 && waiting().length === 1, 12_000);
  await pause(2500);
  assert.equal(waiting().length, 1);
  assert.equal(asks().length, 2, 'once');
  await p.until(() => p.button("I'M OK NOW"));
  await over();
  await until('it to be taken back', () => !waiting().length);
});

test('taken back, asked again and taken back on a line that is dead, and the page loaded again: neither is left open', async () => {
  await empty();
  await ask('first');
  await until('the ask', () => waiting().length === 1);
  await p.until(/nobody from the team|the venue team has it/);
  await pause(4500);
  p.sockets.at(-1).send = () => {};   // it reads open, and what is sent goes nowhere
  await p.tap("I'M OK NOW");
  await p.until(() => !p.button("I'M OK NOW"));
  await ask('second');
  await p.tap("I'M OK NOW");
  await pause(50);
  await p.open('/app/App.jsx');
  await until('it to be taken back', () => !waiting().length, 12_000);
  await pause(1000);
  assert.equal(waiting().length, 0);
  await p.until(() => !p.button("I'M OK NOW"));
});

test('asked twice before the relay showed the first, with the signal gone by then, and taken back: it is not left open', async () => {
  await empty();
  p.sockets.at(-1).onmessage = () => {};   // what is sent arrives, and the phone hears nothing more
  await ask('by the bar');
  await until('the ask', () => waiting().length === 1);
  await p.reach(false);
  await ask('by the door');
  await p.tap("I'M OK NOW");
  await p.reach(true);
  await until('it to be taken back', () => !waiting().length, 12_000);
  await pause(1000);
  assert.equal(waiting().length, 0);
  await p.until(() => !p.button("I'M OK NOW"));
});

test('with the team, the page loaded again with no signal, asked once more and taken back: the one the team has is not left open', async () => {
  await empty();
  await ask('by the bar');
  await until('the ask', () => waiting().length === 1);
  await p.until(/nobody from the team|the venue team has it/);
  await pause(300);
  await p.reach(false);
  await p.open('/app/App.jsx');
  await ask('by the door');
  await p.tap("I'M OK NOW");
  await p.reach(true);
  await until('it to be taken back', () => !waiting().length, 12_000);
  await pause(1000);
  assert.equal(waiting().length, 0);
  await p.until(() => !p.button("I'M OK NOW"));
});

test('an old cancel closes the ask it was meant for and no other', async () => {
  const [bea, kim] = [await h.phone(VENUE), await h.wristband()];
  await h.pairBand(bea, kim);
  const mine = () => bea.view.reported.filter((r) => r.help).at(-1);
  bea.send({ t: 'report', help: true, once: 'n1' });
  await bea.until((v) => v.reported.some((r) => r.help && !r.handledAt));
  const old = mine().at;
  await pause(20);
  kim.send({ t: 'help' });   // the wrist, while the first is still open
  await bea.until(() => mine().at !== old);
  bea.send({ t: 'helpOver', at: old, but: ['n1'] });
  await pause(200);
  assert.equal(mine().handledAt, 0, 'the wrist asked after that');
  bea.send({ t: 'helpOver', at: mine().at });
  await bea.until(() => mine().handledAt);
  // By the name it was sent under, when the phone never saw it; and a page from before this names nothing and closes what is open.
  bea.send({ t: 'report', help: true, once: 'n2' });
  await bea.until(() => !mine().handledAt);
  bea.send({ t: 'helpOver', but: ['n1'] });
  await pause(200);
  assert.equal(mine().handledAt, 0);
  bea.send({ t: 'helpOver', but: ['n1', 'n2'] });
  await bea.until(() => mine().handledAt);
  bea.send({ t: 'report', help: true, once: 'n3' });
  await bea.until(() => !mine().handledAt);
  bea.send({ t: 'helpOver' });
  await bea.until(() => mine().handledAt);
  // One that comes to the relay after its cancel, off a line the phone has let go of, comes to nothing.
  bea.send({ t: 'helpOver', but: ['n4'] });
  bea.send({ t: 'report', help: true, once: 'n4' });
  await pause(200);
  assert.ok(mine().handledAt);
});

test('from a page that failed to draw: asked over a line of its own, and never said to be with a team that is not there', async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    const broken = () => { throw new Error('made up'); };
    const guard = () => p.open('/app/Guard.jsx', 'Guard', (h) => ({ children: h(broken) }));
    const open = () => relay.rooms.get(VENUE).room.reports().filter((r) => r.help && !r.handledAt).length;
    const was = open();
    await guard();
    await p.tap('I need help: have someone come to me');
    await p.until(/nobody from the team has the app open/, 8000);
    const ana = await staff();
    await p.until('the venue team has it.', 8000);
    assert.equal(open(), was + 1, 'asked once');
    assert.equal(ana.helps().length, was + 1);
    await ana.gone();
    // The same night in a room somebody made, which has no team.
    const s = JSON.parse(localStorage.getItem('otb:v1'));
    for (const n of Object.values(s.nights)) n.show = { ...n.show, room: 'a room of our own' };
    localStorage.setItem('otb:v1', JSON.stringify(s));
    await guard();
    await p.tap('I need help: have someone come to me');
    await p.until('it did not get through.');
  } finally { console.error = quiet; }
});

test('an ask for help is the last thing to go when a venue has more reports than are kept', async () => {
  const { createRoom } = await import('../relay/room.js');
  const room = createRoom({});
  room.join('a'.repeat(32));
  room.report('a'.repeat(32), null, 'help', { help: true });
  for (let i = 0; i < 1005; i += 1) room.report('a'.repeat(32), null, 'spill ' + i);
  assert.equal(room.reports().filter((r) => r.help).length, 1);
  assert.equal(room.reports().length, 1000);
});

test('somebody who waits for help and reports five other things still sees that they asked', () => {
  let t = 1_800_000_000_000;
  const room = createRoom({ now: () => t });
  room.join('ana');
  room.report('ana', null, 'by the left bar', { help: true });
  for (let i = 0; i < 8; i += 1) { t += 60_000; room.report('ana', null, 'a wet floor ' + i); }
  const mine = () => room.viewFor('ana').reported;
  assert.equal(helpNow(room.viewFor('ana'))?.why, 'by the left bar');
  assert.equal(mine().length, 6);
  room.markHandled(room.reports().find((r) => r.help).id, true);
  assert.equal(helpNow(room.viewFor('ana')), null);
  assert.equal(mine().length, 6, 'and what became of it once it is dealt with');
});

test('an ask the team has dealt with is still known to whoever made it after five more reports, so their phone does not ask again', () => {
  const room = createRoom({});
  room.join('a');
  room.report('a', null, 'help', { help: true });
  const { open } = heldAsk(room.viewFor('a'), null);
  for (let i = 0; i < 6; i += 1) room.report('a', null, 'something else ' + i);
  room.markHandled(room.reports()[0].id, true);
  assert.equal(heldAsk(room.viewFor('a'), open).lost, null);
});
