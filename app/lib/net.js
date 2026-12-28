// The phone's line to its room.
//
// The relay carries the night across a restart, but it can come back without
// it (its file lost, or one a new build cannot read), and a person who has
// been gone longer than its grace period is taken out of the room. So on every
// join the phone says again who it is and what it is doing, and the room is
// rebuilt from the phones — but only as facts marked `again`, which the relay
// applies only when they are news to it and only when they hide the person
// (relay/room.js fromPhone(), rule 3). A page load says nothing new: what it
// holds is kept here and re-said, never queued.
//
// A socket can die without closing: it reads open, takes every send and
// fires nothing. So the phone asks every two seconds, and six seconds of
// hearing nothing at all is taken as death. What was sent in those seconds may
// be lost, a block or a report among it: an action is kept until the relay has
// answered a ping that went after it, and sent again on the next socket if it
// never did. Each carries a name of its own (`once`), so that one which had
// arrived after all is not done twice.

import { withPart } from '../../relay/parts.js';

const FULL = ['room full', 'too many venues'];
const FULL_AGAIN_MS = 15_000;
const PING_EVERY = 2000;
const DEAF_MS = 6000;
const QUEUE_MAX = 40;
// A line that was taken and never answered: the browser itself waits for minutes. Longer each time, for a network that is only slow.
export const OPEN_MS = 10_000, OPEN_MAX_MS = 30_000;
// Five seconds of dance are half a megabyte, and in a full venue they take longer to go than six seconds. All that while
// the relay has nothing to answer, so a line with a clip on it is dead only once nothing of the clip has moved for
// this long. A phone's system may take the whole of it at once and say no more, so there is time for it to go at 12 KB a second.
const clipDeaf = (bytes) => Math.min(60_000, 20_000 + bytes / 12);
/** How often a clip is tried before its person is told that it does not get through. */
const CLIP_TRIES = 3;
/** On a good line a clip is there sooner than a new line would be. */
const CLIP_QUICK_MS = 1000;
const CLIP_NO = ['clip refused', 'clip too fast'];
// The relay takes 40 frames at once from a socket and 20 a second after that (relay/server.js FRAMES_AT_ONCE), and hangs up on
// one that sends more. A phone back after a long gap says who it is, then this much of what waited, and the rest in turn.
const BURST = 34;
const DRIP_MS = 100;
/** Words that are true only as they are said: I am here, I am on my way, come and find me. Not sent once they are this old. */
const MOMENT_MS = 3 * 60_000;
const ofTheMoment = (m) => ['onWay', 'there', 'note'].includes(m.t) || (m.t === 'duo' && m.do === 'word');
/** What is never dropped for want of room in the queue. */
const MUST = ['block', 'unblock', 'report', 'reportMore', 'helpOver', 'unclip'];
/** What does not wait behind a clip on its slow way: the line is let go, and this is the first thing said on the next. */
const URGENT = ['report', 'reportMore', 'block'];
/** The standing facts whose first saying is not the same as saying them again (`again`, below): they wait their turn as well. */
const FIRST_COUNTS = ['arm', 'invisible', 'pair', 'practice'];

/**
 * The order facts are re-said in. The wristband's switches first: they touch nothing in the room, and a
 * wristband claimed after a restart gets them in its first show. Then the claim, so the wristband's kept
 * hold lands before anything that changes the room. Then practice (the wristband guide), so a person
 * practising is hidden again before their card can show them.
 */
export const SAID_ORDER = ['noArea', 'helpLow', 'sound', 'beat', 'calm', 'dimmer', 'slow', 'stepFree', 'quieter', 'staffed', 'justTwo', 'between', 'ways', 'pronoun', 'tongues', 'watch', 'passed', 'goBy', 'seen', 'tell', 'pair', 'practice', 'invisible', 'profile', 'pick', 'look', 'arm', 'leave'];

/**
 * How long before trying again. A relay that restarts drops every phone in the same instant, and one small machine cannot
 * take them all back in the next: each comes at its own moment, half to one and a half times `backoff` away, and one in a
 * pocket up to HIDDEN_LATER_MS after that. A phone that is picked up comes back at once.
 */
const HIDDEN_LATER_MS = 5000;
export const waitFor = (backoff, { rand = Math.random, hidden = globalThis.document?.visibilityState === 'hidden' } = {}) => backoff * (0.5 + rand()) + (hidden ? rand() * HIDDEN_LATER_MS : 0);

/**
 * Whether a line is to be taken as dead. A page on the screen asks every two seconds, so six of silence are enough. One in the
 * background has its timers run once a minute at most: there the last thing heard is always old, and only a question that got no
 * answer says anything. Taken the first way, a page nobody was looking at hung up and called again every minute.
 */
export const isDeaf = ({ heard, unanswered, askedAt }, now = Date.now(), hidden = globalThis.document?.visibilityState === 'hidden', limit = DEAF_MS) => (hidden
  ? unanswered && now - askedAt > limit : now - heard > limit);

/**
 * Whether there is anything to ask the relay just now. What it says by itself shows as well as an answer would that the line is
 * alive, and each question counts against what the host allows in a day. Asked all the same when something this page sent is
 * waiting to be known as arrived, and every ASK_MS, since the relay lets go of a line that never says a word.
 */
const ASK_MS = 15_000;
export const needsAsk = ({ heard, askedLast, waiting }, now = Date.now()) => waiting || now - heard >= PING_EVERY - 200 || now - askedLast >= ASK_MS;

export function connect({ venue, me, onView, onStatus, onMessage }) {
  let ws = null;
  let heard = 0;
  let closed = false;
  let retry = null;
  let backoff = 500;
  let needs = false; // this person asks for the venue's team: a full room keeps a little space for that
  let full = false;  // the relay has no space for this person: the socket is open, and they are in no room
  let held = null;   // the view as last put together, on this socket
  let queue = [];    // [{ m, kind? }]: actions waiting for a way through, oldest first
  let sent = [];     // [{ m, kind?, after }]: actions sent on this socket that may not have arrived; `after` is how many pings went before
  let pings = 0, pongs = 0;   // on this socket
  let askedAt = 0;            // when the first ping still unanswered went
  let askedLast = 0;          // when the last ping went
  let letIn = false; // the relay has shown this socket its room: until then an answer to a ping says nothing of being heard
  let drip = null;
  let triedAt = 0, patience = OPEN_MS;   // when this socket was begun, and how long it has to open
  let clipAt = 0, movedAt = 0, left = 0;   // when the last clip was given to the socket, when more of it last went, and how much of it had not
  let count = 0;
  const page = Math.random().toString(36).slice(2, 8);
  // What this phone is, re-said on every join.
  const said = Object.fromEntries(SAID_ORDER.map((k) => [k, null]));

  const status = (s) => onStatus?.(s);
  const raw = (m) => ws?.send(JSON.stringify(m));
  const isOpen = () => ws && ws.readyState === 1;

  let hello = () => {};

  function put(x) {
    raw(x.m);
    sent = [...sent, { ...x, after: pings }].slice(-QUEUE_MAX);
    if (!x.m.data) return;
    clipAt = movedAt = Date.now();
    left = ws.bufferedAmount ?? 0;
    ask();   // its answer says that the clip is there
  }
  const clipOut = () => sent.some((x) => x.m.data);
  /** Clips after everything else, and the last one only for each place it can go to, as the relay keeps them. */
  function clipsLast() {
    const clips = queue.filter((x) => x.m.data);
    queue = [...queue.filter((x) => !x.m.data), ...clips.filter((x, i) => !clips.slice(i + 1).some((y) => y.m.to === x.m.to))];
  }
  /** What may not have arrived goes back to the front of what waits; a clip that was tried often enough does not. */
  function unsure() {
    const back = sent.map(({ m, kind, at, tries = 0 }) => ({ m, kind, at, ...(m.data ? { tries: tries + 1 } : {}) }));
    const lost = back.filter((x) => x.tries >= CLIP_TRIES);
    queue = [...back.filter((x) => !lost.includes(x)), ...queue];
    sent = [];
    clipsLast();
    if (lost.length) onMessage?.({ t: 'unsent' });
    clearTimeout(drip);
    drip = null;
  }
  /** Sends what waits: `n` at once, and the rest one at a time. */
  function flush(n) {
    clearTimeout(drip);
    drip = null;
    if (!isOpen() || full) return;
    const old = queue.filter((x) => ofTheMoment(x.m) && Date.now() - x.at > MOMENT_MS);
    if (old.length) { queue = queue.filter((x) => !old.includes(x)); onMessage?.({ t: 'unsaid', list: old.map((x) => x.m) }); }
    // A clip only once the relay has let this phone in: a full room would have it sent for nothing.
    const ready = queue.filter((x) => letIn || !x.m.data);
    const go = ready.slice(0, n);
    queue = queue.filter((x) => !go.includes(x));
    for (const x of go) put(x);
    if (ready.length > go.length) drip = setTimeout(() => flush(1), DRIP_MS);
  }
  function wait(x) {
    if (x.kind) queue = queue.filter((y) => y.kind !== x.kind);   // the last word on a standing fact is the only one
    queue.push(x);
    clipsLast();
    if (queue.length <= QUEUE_MAX) return;
    const at = queue.findIndex((y) => !MUST.includes(y.m.t));
    queue.splice(at < 0 ? 0 : at, 1);
  }

  function open() {
    clearTimeout(retry);
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    const stuck = ws;   // one still on its way, when the browser says there is a network again
    if (stuck) { stuck.onopen = stuck.onmessage = stuck.onclose = stuck.onerror = null; try { stuck.close(); } catch { /* already gone */ } }
    const sock = new WebSocket(proto + location.host + '/api/ws');
    ws = sock;
    triedAt = Date.now();
    pings = 0;
    pongs = 0;
    letIn = false;
    status('connecting');
    // Who this phone is and all it stands for, said to the relay: on a new socket, and again after a full room.
    hello = () => {
      // NOT NOW rides on the join: it counts only if the join makes the person anew.
      held = null;
      raw({ t: 'join', venue, me, parts: true, ...(needs ? { help: true } : {}), ...(said.invisible?.on ? { quiet: true } : {}) });
      const facts = SAID_ORDER.filter((k) => said[k]);
      for (const k of facts) raw({ ...said[k], again: true });
      flush(Math.max(1, BURST - facts.length));
    };
    sock.onopen = () => {
      if (ws !== sock) return;
      heard = Date.now();
      backoff = 500;
      patience = OPEN_MS;
      full = false;
      hello();
      status('live');
    };
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      heard = Date.now();
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'view') {
        if (full) { full = false; status('live'); }
        const first = !letIn;
        letIn = true;
        held = m.view;
        onView?.(held);
        if (first && queue.length && !drip) flush(1);
      } else if (m.t === 'error' && FULL.includes(m.why)) {
        // No space: nothing said counts until there is. Asked again by itself, each phone at its own moment.
        full = true;
        letIn = false;
        unsure();
        status('full');
        clearTimeout(retry);
        retry = setTimeout(() => { if (ws === sock && isOpen()) hello(); }, FULL_AGAIN_MS + Math.random() * FULL_AGAIN_MS);
      } else if (m.t === 'part') {
        held = withPart(held, m);
        // A part of something else than what is held: a new socket starts from a whole view.
        if (held) onView?.(held); else again();
      } else if (m.t === 'pong') {
        pongs += 1;
        if (!letIn) return;
        const there = sent.filter((x) => pongs > x.after);
        sent = sent.filter((x) => pongs <= x.after);
        for (const { m: c } of there) if (c.data) onMessage?.({ t: 'sent', to: c.to ?? null, photo: c.mime?.startsWith('image/') });
      } else if (m.t === 'sent') {
        // The answer to the ping that went after the clip says the same, and says it too for one that had arrived before.
      } else {
        if (m.t === 'error' && CLIP_NO.includes(m.why)) { const at = sent.findIndex((x) => x.m.data); sent = sent.filter((x, i) => i !== at); }
        onMessage?.(m);
      }
    };
    sock.onclose = () => { if (ws === sock) again(); };
    sock.onerror = () => {};
  }

  function again() {
    if (closed) return;
    const old = ws;
    ws = null;
    unsure();
    if (old) {
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try { old.close(); } catch { /* already gone */ }
    }
    status('offline');
    retry = setTimeout(open, waitFor(backoff));
    backoff = Math.min(backoff * 2, 5000);
  }

  function ask() {
    if (pings === pongs) askedAt = Date.now();
    askedLast = Date.now();
    pings += 1;
    raw({ t: 'ping' });
  }

  const beat = setInterval(() => {
    if (ws && ws.readyState === 0 && Date.now() - triedAt > patience) { patience = Math.min(patience * 1.5, OPEN_MAX_MS); again(); return; }
    if (!isOpen()) return;
    const clip = sent.find((x) => x.m.data)?.m.data.length ?? 0;
    if (clip && ws.bufferedAmount < left) movedAt = Date.now();
    left = ws.bufferedAmount ?? 0;
    const since = clip ? movedAt : 0;
    if (isDeaf({ heard: Math.max(heard, since), unanswered: pings > pongs, askedAt: Math.max(askedAt, since) }, undefined, undefined, clip ? clipDeaf(clip) : DEAF_MS)) { again(); return; }
    // Asked already, behind the clip: more questions would only stand in the same line.
    if (clip && pings > pongs) return;
    if (needsAsk({ heard, askedLast, waiting: sent.length > 0 || pings > pongs })) ask();
  }, PING_EVERY);

  const onOnline = () => { if (!isOpen()) { clearTimeout(retry); backoff = 500; open(); } };
  window.addEventListener('online', onOnline);
  // Looked at again while it waits to try: now.
  const onSeen = () => { if (document.visibilityState === 'visible' && !ws && !closed) onOnline(); };
  globalThis.document?.addEventListener?.('visibilitychange', onSeen);

  open();

  return {
    /** Is there a live socket right now? Showing changes are only sent on one. */
    live: () => !!isOpen() && !full,
    /** Is one of these still not known to have arrived? */
    pending: (t) => [...sent, ...queue].some((x) => x.m.t === t),
    /** An action. Sent now, or kept and sent when the signal comes back. Gives the name it goes under. */
    send(m) {
      const x = { m: { ...m, once: page + (count += 1).toString(36) }, at: Date.now() };
      if (m.t === 'unclip') {
        // Also those still on their way: not sent again, and not taken if the old line brings one after this.
        const clips = [...sent, ...queue].filter((y) => y.m.data);
        if (clips.length) x.m.but = clips.map((y) => y.m.once);
        sent = sent.filter((y) => !y.m.data);
        queue = queue.filter((y) => !y.m.data);
      }
      if (m.t === 'helpOver') {
        // Taken back: an ask not known to have arrived is not sent again, or the next line would call the team for nothing.
        const ours = (y) => y.m.t === 'report' && y.m.help;
        sent = sent.filter((y) => !ours(y));
        queue = queue.filter((y) => !ours(y));
      }
      if (URGENT.includes(m.t) && isOpen() && !full && clipOut() && Date.now() - clipAt > CLIP_QUICK_MS) {
        wait(x);
        again();
        clearTimeout(retry);
        open();
        return x.m.once;
      }
      if (isOpen() && !full && !queue.length && (letIn || !m.data)) put(x); else wait(x);
      return x.m.once;
    },
    /** A standing fact about this phone, sent now and re-said after every reconnect. */
    say(kind, m) {
      said[kind] = m;
      queue = queue.filter((x) => x.kind !== kind);   // an older word on it, still waiting, would go after this one
      if (isOpen() && !full && !queue.length) raw(m);
      else if (isOpen() || FIRST_COUNTS.includes(kind)) wait({ m, kind });   // the rest are re-said by the next hello
    },
    /** A standing fact this phone already holds: not sent now, only re-said after a reconnect. */
    keep(kind, m) {
      said[kind] = m;
    },
    /** They need the venue's team, or no longer do. Waiting at a full room's door, they knock again at once. */
    needIn(on) {
      if (needs === on) return;
      needs = on;
      if (on && full && isOpen()) { clearTimeout(retry); hello(); }
    },
    /** Stop saying it on reconnect. */
    forget(kind) {
      said[kind] = null;
    },
    close() {
      closed = true;
      clearInterval(beat);
      clearTimeout(retry);
      clearTimeout(drip);
      window.removeEventListener('online', onOnline); globalThis.document?.removeEventListener?.('visibilitychange', onSeen);
      const old = ws;
      ws = null;
      if (old) { old.onclose = null; try { old.close(); } catch { /* gone */ } }
    },
  };
}
