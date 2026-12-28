// ON THE BEAT — a whole night with many phones against the Cloudflare relay, on this computer: `npm run cf:night`.
//
//   npm run cf:night                         # 100 phones, about ten minutes
//   npm run cf:night -- --part 1             # the show and what it costs, about four of them
//   npm run cf:night -- --part 2             # help on bad lines, and 06:00, about six
//   npm run cf:night -- --phones 200
//
// The phones are the app's own line to the relay (app/lib/net.js), without the screens. They come in all at once, use their
// cards, lose the signal and come back, ask for help in the same second, and live through a stop of the relay with no
// warning. Then half of them ask for help, take it back and ask again on lines that break in every way, with the relay stopped
// twice meanwhile; and 06:00 comes, with a new night and a new key. What is checked is what they and two staff pages were told. What is counted is what Cloudflare counts: requests,
// twenty messages in as one, and rows written; and from that, a show of five hours. Nothing here reaches Cloudflare.

import { randomBytes, randomInt } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { pause } from '../tests/relay-harness.js';
import { madeCode, makeEntry } from '../relay/staff.js';
import { localRelay } from './local.mjs';
import { heldAsk, helpNow, isOver, ASK_AGAIN_MS, TAKEN_BACK_MS } from '../app/lib/help.js';

const given = (name, or) => { const at = process.argv.indexOf('--' + name); return at < 0 ? or : Number(process.argv[at + 1]); };
const PHONES = given('phones', 100);
const ASKING = Math.min(20, PHONES >> 1);
const PART = given('part', 0);   // 0: both
const PORT = 8798;
const VENUE = 'test-night-zara-larsson';
const HOURS = 5;
const FREE = { requests: 100_000, rows: 100_000 };   // a day, at developers.cloudflare.com/durable-objects/platform/pricing, 28 Dec 2026

const code = madeCode();
const relay = localRelay({ port: PORT, codes: JSON.stringify({ [VENUE]: await makeEntry(code) }), main: 'count.js' });

// ---------- the browser, as much of it as net.js asks for ----------
const tally = { http: 0, opened: 0, messages: 0, bytesDown: 0 };
class Socket extends WebSocket {
  // Each line from an address of its own: one address may send sixty asks for help an hour, and here all of them are one computer.
  constructor(url) { super(url, { headers: { 'cf-connecting-ip': '10.0.' + randomInt(256) + '.' + randomInt(256) } }); this.on('error', () => {}); this.on('open', () => { tally.opened += 1; }); this.on('message', (d) => { tally.bytesDown += d.length; }); Socket.last = this; }
  // `dead`: what is sent goes nowhere and nothing comes, though it reads open. `deaf`: what is sent arrives, and no answer does.
  send(d) { tally.messages += 1; if (!this.dead) super.send(d); }
  emit(type, ...a) { return type === 'message' && (this.dead || this.deaf) ? true : super.emit(type, ...a); }
}
globalThis.WebSocket = Socket;
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.location = { protocol: 'http:', host: '127.0.0.1:' + PORT };
const { connect } = await import('../app/lib/net.js');
const { connectStaff } = await import('../app/staff/line.js');

// Once more after a line that was cut or refused, as every browser does by itself.
const fetched = (path) => fetch(relay.url(path)).catch(() => pause(300).then(() => fetch(relay.url(path))));
const get = async (path) => { tally.http += 1; const r = await fetched(path); await r.arrayBuffer(); assert.equal(r.status, 200, path); };
const assets = readdirSync(fileURLToPath(new URL('../dist/assets', import.meta.url))).filter((f) => !f.startsWith('staff')).map((f) => '/assets/' + f);
const middle = (list, part = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))];
const secs = (ms) => (ms / 1000).toFixed(1) + ' s';
async function until(what, test, ms = 60_000) {
  const from = Date.now();
  while (!test()) { if (Date.now() - from > ms) throw new Error('waited ' + secs(ms) + ' for ' + what); await pause(20); }
  return Date.now() - from;
}

function phone(n) {
  const p = { n, view: null, live: false, over: false, offline: false, errors: [], liveAt: 0 };
  const me = randomBytes(16).toString('hex');
  p.open = () => {
    p.view = null;
    p.net = connect({ venue: VENUE, me,
      onView: (v) => { p.view = v; p.help?.look(); },
      onMessage: (m) => { if (m.t === 'error') p.errors.push(m.why); if (m.t === 'over') { p.over = true; queueMicrotask(() => p.net.close()); } },
      onStatus: (s) => {
        p.live = s === 'live';
        if (p.live) p.liveAt = Date.now();
        if (s !== 'connecting') return;
        p.sock = Socket.last;
        if (p.offline) setImmediate(() => p.sock.terminate());
      } });
    p.net.say('profile', { t: 'profile', name: 'Phone ' + n, contact: '' });
  };
  p.open();
  return p;
}

/** Asking for help and taking it back, as the app does it around its line (app/App.jsx, GET HELP): the same steps, with no screen. */
function helpOn(p) {
  const h = { ask: null, open: null, names: [], took: null, tries: 0, triedAt: 0, why: '' };
  const now = () => { const v = helpNow(p.view); return isOver(v, h.open) ? null : v; };
  const send = () => { h.names = [...h.names, p.net.send({ t: 'report', help: true, why: h.why, kind: null, low: false })].slice(-8); };
  h.want = (why) => {
    h.why = why;
    if (now()) { send(); return; }
    Object.assign(h, { ask: { at: Date.now() }, names: h.ask || (h.open && !h.open.over) ? h.names : [], tries: 0, triedAt: 0 });
    h.look();
  };
  h.fine = () => {
    const help = now(), { ask } = h;
    h.ask = null;
    const old = h.open;
    if (ask && !help && !h.triedAt && !h.names.length && (!old || old.over)) return;
    const tap = Date.now(), at = help?.at ?? old?.seen ?? old?.at, but = [...(old?.but ?? []), ...h.names].slice(-8);
    Object.assign(h, { open: { id: help?.id, at, but, tap, over: true }, names: [], took: { tap } });
    p.net.send({ t: 'helpOver', at, but });
  };
  h.reload = () => { p.net.close(); Object.assign(h, { took: null, tries: 0, triedAt: 0 }); p.open(); };
  h.look = () => {
    if (!p.view?.me) return;
    let settled = true;
    if (h.open?.over) {
      if (h.took?.tap !== h.open.tap) { h.took = { tap: h.open.tap }; p.net.send({ t: 'helpOver', at: h.open.at, but: h.open.but, again: true }); }
      const waits = p.net.pending('helpOver');
      if (!waits) h.took.doneAt ??= Date.now();
      settled = !waits && (!helpNow(p.view) || Date.now() - h.took.doneAt > TAKEN_BACK_MS);
    }
    const { open, lost } = heldAsk(p.view, h.open, { settled });
    if (lost && !h.ask) Object.assign(h, { open: null, ask: lost, tries: 0, triedAt: 0 }); else h.open = open;
    if (h.ask && now()) h.ask = null;
    if (!h.ask || !p.net.live()) return;
    if (h.tries && Date.now() - h.triedAt < (ASK_AGAIN_MS[h.tries - 1] ?? ASK_AGAIN_MS.at(-1))) return;
    h.triedAt = Date.now();
    h.tries += 1;
    send();
  };
  h.clock = setInterval(h.look, 2000);
  return h;
}
function staffPage() {
  const s = { reports: [], token: null, outs: 0, keeping: null };
  s.line = connectStaff({ onOpen: () => s.line2(), onMessage: (m) => { if (m.t === 'staff' && m.ok) s.token = m.token ?? s.token; if (m.t === 'staff' && m.ok === false) { s.token = null; s.outs += 1; setTimeout(() => s.line2(), 1000); } if (m.t === 'keeping') s.keeping = m.keeping; if (m.t === 'reports') { s.reports = m.reports; s.onReports?.(); } } });
  s.line2 = () => queueMicrotask(() => s.line.send({ t: 'staff', venue: VENUE, ...(s.token ? { token: s.token } : { code }) }));
  return s;
}
const helps = (s) => s.reports.filter((r) => r.help && !r.handledAt);
const counts = async () => (await fetch(relay.url('/count'))).json();
const say = (what) => console.log('  ok  ' + what);

const phones = [];
let staff = [];
let standing = 0;   // the asks for help that are open as 06:00 comes
const wrote = { rows: 0, alarms: 0 };
try {
  await relay.start();

  // ---------- doors: everybody in ten seconds, each with nothing of the app yet ----------
  staff = [staffPage(), staffPage()];
  await until('the staff to be signed in', () => staff.every((s) => s.token));
  const came = await Promise.all(Array.from({ length: PHONES }, async (_, n) => {
    await pause(randomInt(10_000));
    const from = Date.now();
    await Promise.all(['/', ...assets, '/api/shows'].map(get));
    const p = phone(n);
    phones.push(p);
    await until('phone ' + n + ' to be in', () => p.view);
    return Date.now() - from;
  }));
  say(PHONES + ' phones in, from nothing to a room: middle ' + secs(middle(came)) + ', slowest ' + secs(Math.max(...came)));

  if (PART !== 2) await show();
  if (PART !== 1) { await badLines(); await sixOClock(); }
  console.log('\nTHE NIGHT HELD');
} catch (e) {
  console.error('  fail  ' + (e.stack ?? e) + (e.cause ? '\n  because of  ' + (e.cause.stack ?? e.cause) : ''));
  process.exitCode = 1;
} finally {
  for (const p of phones) { clearInterval(p.help?.clock); p.net.close(); }
  for (const s of staff) s.line.close();
  await relay.clear();
  process.exit();
}

async function show() {
  // ---------- the show: a tap from each every twenty seconds or so ----------
  const cards = ['hi', 'song', 'dance'];
  let playing = true;
  const taps = phones.map(async (p) => {
    let seq = 0;
    while (playing) {
      await pause(5000 + randomInt(30_000));
      if (!playing || !p.live) continue;
      const near = p.view?.near ?? [];
      if (!p.view?.me?.armed || !near.length) p.net.say('arm', { t: 'arm', intent: cards[randomInt(3)], seq: seq += 1 });
      else p.net.send({ t: 'wave', handle: near[randomInt(near.length)].handle });
    }
  });
  const a = { ...tally, at: Date.now(), ...(await counts()) };
  await pause(60_000);
  const b = { ...tally, at: Date.now(), ...(await counts()) };
  const took = (b.at - a.at) / 1000;
  const perPhone = (b.messages - a.messages) / took / (PHONES + staff.length);
  say('a minute of the show: ' + perPhone.toFixed(2) + ' messages a second from each page, ' + ((b.bytesDown - a.bytesDown) / took / PHONES / 1000).toFixed(1) + ' KB a second to each');

  // ---------- the signal goes, for a third of them ----------
  const lost = phones.filter((p) => p.n % 3 === 0);
  const from = Date.now();
  for (const p of lost) p.sock.terminate();
  await until('those who lost the signal to be back', () => lost.every((p) => p.live && p.liveAt > from));
  say(lost.length + ' phones dropped at once and back: the last after ' + secs(Math.max(...lost.map((p) => p.liveAt)) - from));

  // ---------- help, asked for in the same second ----------
  const asking = phones.filter((p) => p.n % 5 === 1).slice(0, ASKING);
  for (const p of asking) p.net.send({ t: 'report', help: true, why: 'phone ' + p.n, kind: null, low: false });
  const seen = await until('both staff pages to have them all', () => staff.every((s) => helps(s).length === asking.length), 15_000);
  await until('each to be told it is with the team', () => asking.every((p) => p.view.reported?.some((r) => r.help)), 15_000);
  assert.deepEqual(asking.flatMap((p) => p.errors), []);
  assert.equal(new Set(helps(staff[0]).map((r) => r.why)).size, asking.length);
  say(asking.length + ' asked for help in the same moment: all on both staff pages after ' + secs(seen));
  const met = helps(staff[0])[0].id;
  staff[0].line.send({ t: 'coming', id: met, on: true });
  await until('the other staff page to see that somebody is on the way', () => staff[1].reports.find((r) => r.id === met).comingAt, 5000);

  // ---------- the relay stops with no warning, and somebody asks for help while it is gone ----------
  await pause(4500);   // longer than it takes to save
  const c = await counts();
  wrote.rows += c.rowsWritten; wrote.alarms += c.alarmsSet;
  await relay.stop();
  const gone = phones.find((p) => !asking.includes(p));
  gone.net.send({ t: 'report', help: true, why: 'while it was gone', kind: null, low: false });
  const up = relay.start();
  await up;
  const back = Date.now();
  await until('everybody to be back after the stop', () => phones.every((p) => p.live && p.liveAt > back - 5000 && p.view));
  await until('the staff to have every ask, and the one made meanwhile', () => staff.every((s) => helps(s).length === asking.length + 1), 20_000);
  say('after a stop: ' + PHONES + ' phones back within ' + secs(Math.max(0, Math.max(...phones.map((p) => p.liveAt)) - back)) + ', ' + (asking.length + 1) + ' asks for help still with the team, one of them made while the relay was gone');
  assert.ok(staff[1].reports.find((r) => r.id === met).comingAt, 'who is on the way to whom is kept too');
  playing = false;
  const quiet = await counts();
  await pause(30_000);
  const end = await counts();
  const idleRows = (end.rowsWritten - quiet.rowsWritten) / 30;

  // ---------- what a show of five hours comes to ----------
  const showRows = (b.rowsWritten - a.rowsWritten + b.alarmsSet - a.alarmsSet) / took;
  const line = (what, n, of) => console.log('  ' + what.padEnd(46) + String(Math.round(n)).padStart(8) + (of ? '   ' + (100 * n / of).toFixed(0) + '% of the free day' : ''));
  const sockets = PHONES + staff.length;
  const messages = perPhone * sockets * HOURS * 3600;
  const opening = PHONES * (assets.length + 3);
  console.log('\n' + PHONES + ' phones and ' + staff.length + ' staff pages, all open for ' + HOURS + ' hours, by what was measured:');
  line('messages in', messages);
  line('requests: the messages, twenty as one', messages / 20, FREE.requests);
  line('requests: opening the app for the first time', opening, FREE.requests);
  line('rows written during the show', showRows * HOURS * 3600, FREE.rows);
  console.log('  rows written a second: ' + showRows.toFixed(2) + ' in the show, ' + idleRows.toFixed(2) + ' with nobody touching anything; the night takes ' + Math.round(end.stored / 1024) + ' KB');
}

/** The rows and messages from `a` to now, a second. */
async function since(a) {
  const b = { ...tally, at: Date.now(), ...(await counts()) }, took = (b.at - a.at) / 1000;
  return { rows: (b.rowsWritten - a.rowsWritten + b.alarmsSet - a.alarmsSet) / took, messages: (b.messages - a.messages) / took };
}

function stamp() { return String(Date.now() % 1e6).padStart(6, '0'); }   // a moment, to put what a phone did beside what the staff were told

async function badLines() {
  for (const r of helps(staff[0])) staff[0].line.send({ t: 'handled', id: r.id, on: true });
  await until('no ask to be open', () => staff.every((s) => !helps(s).length));
  const acting = phones.filter((p) => p.n % 2 === 0);
  const wants = new Map();     // 'phone n ask k' -> whether they still want somebody to come
  const closed = new Set(), again = [], seenOpen = new Set();
  const which = (r) => /^phone \d+ ask \d+/.exec(r.why ?? '')?.[0];
  // What each staff page is told, in order: one that was over and is open again called the team for nothing.
  for (const s of staff) s.onReports = () => {
    for (const r of s.reports) {
      const ask = r.help && which(r);
      if (!ask) continue;
      const p = phones.find((x) => ask.startsWith('phone ' + x.n + ' ')), now = [r.id, r.why.slice(6), r.handledAt ? 'over' : 'open'].join(' ');
      if (s === staff[0] && p.told?.at(-1)?.slice(7) !== now && !p.told?.some((t) => t.slice(7) === now && r.handledAt)) (p.told ??= []).push(stamp() + ' ' + now);
      if (r.handledAt) closed.add(ask); else { seenOpen.add(ask); if (closed.has(ask) && !again.includes(ask)) again.push(ask); }
    }
  };
  let acts = true;
  const did = { asked: 0, back: 0, words: 0, cut: 0, dead: 0, deaf: 0, away: 0, reload: 0 };
  const busy = acting.map(async (p) => {
    p.help = helpOn(p);
    p.did = [];
    let k = 0, open = null, words = 0;
    while (acts) {
      await pause(300 + randomInt(4000));
      if (!acts) break;
      const x = randomInt(100);
      p.did.push(stamp() + ' ' + x);
      if (x < 40) {
        if (open) { p.help.fine(); wants.set(open, false); open = null; did.back += 1; } else if (k < 5) { open = 'phone ' + p.n + ' ask ' + (k += 1); wants.set(open, true); p.help.want(open); did.asked += 1; }
      } else if (x < 50) { if (open) { p.help.want(open + ', words ' + (words += 1)); did.words += 1; }
      } else if (x < 62) { p.sock.terminate(); did.cut += 1;
      } else if (x < 72) { p.sock.dead = true; did.dead += 1;
      } else if (x < 82) { p.sock.deaf = true; did.deaf += 1;
      } else if (x < 90) { p.offline = true; p.sock.terminate(); did.away += 1; setTimeout(() => { p.offline = false; }, 1000 + randomInt(9000));
      } else if (x < 95) { p.help.reload(); did.reload += 1; }
    }
    // Half of them end wanting somebody, whatever chance made of it.
    const end = p.n % 4 === 0;
    if (end && !open) { open = 'phone ' + p.n + ' ask ' + (k += 1); wants.set(open, true); p.help.want(open); did.asked += 1; }
    if (!end && open) { p.help.fine(); wants.set(open, false); did.back += 1; }
  });
  let a = { ...tally, at: Date.now(), ...(await counts()) };
  await pause(30_000);
  const cost = await since(a);
  const stops = [stamp()];
  await relay.stop();
  await relay.start();
  // The second stop comes in the instant that ten on good lines have been told: five that they are with the team, five that the team knows they are fine.
  const told = phones.filter((p) => p.n % 2).slice(0, 10);
  await pause(20_000);
  const say1 = (p) => { p.help ??= helpOn(p); wants.set('phone ' + p.n + ' ask 1', true); p.help.want('phone ' + p.n + ' ask 1'); };
  const mine = (p) => p.view?.reported?.findLast((x) => x.help);
  const [fine, wait] = [told.slice(0, 5), told.slice(5)];
  fine.forEach(say1);
  await until('the five to be with the team', () => fine.every((p) => mine(p)), 20_000);
  await pause(4000);   // saved, whatever comes
  for (const p of fine) { p.help.fine(); wants.set('phone ' + p.n + ' ask 1', false); }
  wait.forEach(say1);
  await until('the ten to be told', () => fine.every((p) => mine(p).okAt && !p.net.pending('helpOver')) && wait.every((p) => mine(p)), 20_000);
  stops.push(stamp());
  await relay.stop();
  await relay.start();
  await pause(20_000);
  acts = false;
  await Promise.all(busy);
  const open = (s) => helps(s).map(which).sort();
  const should = [...wants].filter(([, w]) => w).map(([k]) => k).sort();
  const wrong = () => staff.map((s) => ({ missing: should.filter((k) => !open(s).includes(k)), over: open(s).filter((k) => !should.includes(k)) })).find((x) => x.missing.length || x.over.length);
  // What the phone of one of them holds, and what the staff were told of it: how it came to be is not to be had again.
  const heldBy = (ask) => {
    const p = phones.find((x) => 'phone ' + x.n === /^phone \d+/.exec(ask)[0]);
    const { ask: asking, open: taken, names, took, tries, why } = p.help;
    return { stops, live: p.live, held: { asking, taken, names, took, tries, why }, shown: p.view?.reported, told: p.told, did: p.did };
  };
  try { await until('the staff to have just the asks that stand', () => !wrong(), 60_000); } catch (e) { 
    throw new Error(e.message + ': ' + JSON.stringify({ ...wrong(), ...heldBy([...wrong().over, ...wrong().missing][0]) }));
  }
  await pause(25_000);   // longer than a phone takes to ask again
  console.log('        ' + Object.entries(did).map(([k, n]) => k + ' ' + n).join(', '));
  if (wrong() || again.length) throw new Error('not as they left it: ' + JSON.stringify({ ...wrong(), again, ...heldBy(again[0] ?? [...wrong().over, ...wrong().missing][0]) }));
  assert.equal(new Set(open(staff[0])).size, helps(staff[0]).length, 'each once');
  assert.deepEqual(phones.flatMap((p) => p.errors), []);
  for (const s of staff) assert.equal(s.keeping, null, 'saved all the while');
  say(did.asked + ' asks for help on bad lines, ' + did.back + ' taken back, the relay stopped twice: the ' + should.length + ' that stand are with the team, and none taken back came again');
  say('while it lasted: ' + (cost.messages / (PHONES + staff.length)).toFixed(2) + ' messages a second from each page, ' + cost.rows.toFixed(2) + ' rows written a second');
  standing = should.length;
}

/** 06:00, by a relay whose clock is put forward: last night goes, a new one starts, and two minutes later its key does. */
async function sixOClock() {
  const DAY = 86_400_000, zone = 10 * 3_600_000;   // Brisbane, all year
  let ahead = (Math.floor((Date.now() + zone - 6 * 3_600_000) / DAY) + 1) * DAY + 6 * 3_600_000 - zone - Date.now() - 60_000;
  const clock = async (more = 0, also = '') => (await fetch(relay.url('/count?key&ahead=' + (ahead += more) + also))).json();
  const before = await clock();
  await until('everybody back, the clock being a minute to six', () => phones.every((p) => p.live && p.view), 60_000);
  await until('the asks to be there still', () => staff.every((s) => helps(s).length === standing), 30_000);
  assert.equal(before.kv.id, before.files.find((f) => f.path === '/data/night.json').id);
  const last = phones.filter((p) => p.n % 2).slice(0, 3);
  for (const p of last) p.net.send({ t: 'report', help: true, why: 'just before six ' + p.n, kind: null, low: false });
  await until('those asked for just before six', () => staff.every((s) => helps(s).length === standing + 3), 15_000);
  await until('every phone to hear that the night is over', () => phones.every((p) => p.over), 150_000);
  for (const p of phones) clearInterval(p.help?.clock);
  await until('the staff to be signed out, and in again with the passcode', () => staff.every((s) => s.outs && s.token), 60_000);
  assert.deepEqual(staff.map((s) => s.reports.length), [0, 0], 'nothing of last night is left');
  say('06:00: ' + phones.length + ' phones and both staff pages were told, and nothing of the night is left on the staff page');

  // ---------- the new night, first under last night's key, and then under its own ----------
  const early = Array.from({ length: Math.min(30, PHONES) }, (_, n) => phone(1000 + n));
  phones.splice(0, phones.length, ...early);
  await until('the first of the new night to be in', () => early.every((p) => p.view));
  const asks = async (some, words) => {
    const was = helps(staff[0]).length;
    for (const p of some) { p.help ??= helpOn(p); p.help.want('phone ' + p.n + ' ask 1, ' + words); }
    await until('the asks ' + words, () => staff.every((s) => helps(s).length === was + some.length), 15_000);
  };
  await asks(early.slice(0, 6), 'before the key');
  const old = await clock();
  assert.equal(old.kv.id, before.kv.id, 'last night’s key stands until last night is cleared');
  await clock(45_000);
  let now;
  const from = Date.now();
  do { await pause(1000); now = await clock(); if (Date.now() - from > 150_000) throw new Error('no new key: ' + JSON.stringify(now)); } while (now.kv?.id === before.kv.id);
  await pause(3000);
  now = await clock();
  assert.notEqual(now.kv.night, before.kv.night);
  assert.deepEqual([...new Set(now.files.map((f) => f.id + f.night))], [now.kv.id + now.kv.night], 'all that is stored is under the new key');
  await asks(early.slice(6, 12), 'after the key');
  early[0].help.fine();
  early[6].help.fine();
  await until('two to be taken back', () => staff.every((s) => helps(s).length === 10), 15_000);
  const back = Date.now();
  await clock(0, '&stop').catch(() => {});   // it answers late, or not at all: the phones are quicker
  await until('everybody back after a stop', () => early.every((p) => p.live && p.liveAt > back && p.view), 60_000);
  await pause(12_000);
  assert.deepEqual(staff.map((s) => helps(s).map((r) => r.why).sort()), [0, 1].map(() => early.slice(0, 12).filter((p) => p.n !== 1000 && p.n !== 1006).map((p) => p.help.why).sort()));
  for (const s of staff) assert.equal(s.keeping, null, 'saved all the while');
  say('a new key two minutes later, for all that is stored; 12 asks before and after it, 2 taken back, and a stop: the 10 that stand are with the team');
}
