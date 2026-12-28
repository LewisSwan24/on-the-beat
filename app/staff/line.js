// ON THE BEAT — the staff page's line to the relay (docs/superpowers/specs/2026-09-28-staff-reports-design.md §3).
//
// As the phone's (app/lib/net.js), a socket can die without closing: the page asks every two seconds and takes
// six of silence as a dead socket. Every time a socket opens, `onOpen` signs in again with tonight's token.

import { isDeaf, OPEN_MAX_MS, OPEN_MS } from '../lib/net.js';

const PING_EVERY = 2000;

// Never said to be lost: a sign-in is said again by itself, and the rest changes nothing for anybody.
const QUIETLY = ['ping', 'staff', 'push', 'signout', 'tryAlert'];

export function connectStaff({ onOpen, onMessage, onStatus, onUnsure }) {
  let ws = null;
  let heard = 0;
  let closed = false;
  let retry = null;
  let backoff = 500;
  // What was sent on this socket and may not have arrived: no answer yet to a ping that went after it.
  let sent = [];
  let pings = 0, pongs = 0;
  let askedAt = 0;   // when the first ping still unanswered went
  let triedAt = 0, patience = OPEN_MS;   // when this socket was begun, and how long it has to open
  const isOpen = () => ws && ws.readyState === 1;
  const send = (m) => {
    if (!isOpen()) return false;
    ws.send(JSON.stringify(m));
    if (m.t === 'ping') { if (pings === pongs) askedAt = Date.now(); pings += 1; }
    else if (!QUIETLY.includes(m.t)) sent.push({ m, after: pings });
    return true;
  };

  function open() {
    clearTimeout(retry);
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    const stuck = ws;   // one still on its way, when the browser says there is a network again
    if (stuck) { stuck.onopen = stuck.onmessage = stuck.onclose = stuck.onerror = null; try { stuck.close(); } catch { /* already gone */ } }
    const sock = new WebSocket(proto + location.host + '/api/ws');
    ws = sock;
    triedAt = Date.now();
    sent = [];
    pings = 0;
    pongs = 0;
    onStatus?.('connecting');
    sock.onopen = () => {
      if (ws !== sock) return;
      heard = Date.now();
      backoff = 500;
      patience = OPEN_MS;
      onStatus?.('live');
      onOpen?.();
    };
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      heard = Date.now();
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t !== 'pong') { onMessage?.(m); return; }
      pongs += 1;
      sent = sent.filter((x) => pongs <= x.after);
    };
    sock.onclose = () => { if (ws === sock) again(); };
    sock.onerror = () => {};
  }

  function again() {
    if (closed) return;
    const old = ws;
    ws = null;
    if (old) {
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try { old.close(); } catch { /* already gone */ }
    }
    // Said rather than sent again: by the time it is back, somebody else on the team may have done it.
    if (sent.length) onUnsure?.(sent.map((x) => x.m));
    sent = [];
    onStatus?.('offline');
    retry = setTimeout(open, backoff * (0.5 + Math.random()));   // each at its own moment, as the phones do (lib/net.js)
    backoff = Math.min(backoff * 2, 5000);
  }

  const beat = setInterval(() => {
    if (ws && ws.readyState === 0 && Date.now() - triedAt > patience) { patience = Math.min(patience * 1.5, OPEN_MAX_MS); again(); return; }
    if (!isOpen()) return;
    if (isDeaf({ heard, unanswered: pings > pongs, askedAt })) { again(); return; }
    send({ t: 'ping' });
  }, PING_EVERY);
  const onOnline = () => { if (!isOpen()) { clearTimeout(retry); backoff = 500; open(); } };
  window.addEventListener('online', onOnline);
  open();

  return {
    /** Sent now, or false with no live socket: a sign-in or a mark is never queued. */
    send,
    close() {
      closed = true;
      clearInterval(beat);
      clearTimeout(retry);
      window.removeEventListener('online', onOnline);
      const old = ws;
      ws = null;
      if (old) { old.onclose = null; try { old.close(); } catch { /* gone */ } }
    },
  };
}
