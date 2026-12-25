// ON THE BEAT — the staff page's line to the relay (docs/superpowers/specs/2026-09-28-staff-reports-design.md §3).
//
// As the phone's (app/lib/net.js), a socket can die without closing: the page asks every two seconds and takes
// six of silence as a dead socket. Every time a socket opens, `onOpen` signs in again with tonight's token.

const PING_EVERY = 2000;
const DEAF_MS = 6000;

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
  const isOpen = () => ws && ws.readyState === 1;
  const send = (m) => {
    if (!isOpen()) return false;
    ws.send(JSON.stringify(m));
    if (m.t === 'ping') pings += 1;
    else if (!QUIETLY.includes(m.t)) sent.push({ m, after: pings });
    return true;
  };

  function open() {
    clearTimeout(retry);
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    const sock = new WebSocket(proto + location.host + '/api/ws');
    ws = sock;
    sent = [];
    pings = 0;
    pongs = 0;
    onStatus?.('connecting');
    sock.onopen = () => {
      if (ws !== sock) return;
      heard = Date.now();
      backoff = 500;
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
    if (!isOpen()) return;
    if (Date.now() - heard > DEAF_MS) { again(); return; }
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
