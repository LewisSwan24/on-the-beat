// ON THE BEAT — the `ws` package's server for a Durable Object, as much of it as relay/server.js uses.
//
// One difference matters. A Worker cannot send a WebSocket ping, so it cannot ask a silent line if it is still there.
// Every client here says something by itself (a wristband and the staff page every two seconds, a phone at least every
// fifteen, a page in the background at least once a minute), so a line that has said nothing for SILENT_MS is taken as gone.

import { requestOf } from './http.js';

export const SILENT_MS = 180_000;
const OPEN = 1;

class Socket {
  OPEN = OPEN;
  #raw;
  #on = {};
  #heardAt = Date.now();
  #over = false;
  constructor(raw, maxPayload) {
    this.#raw = raw;
    raw.binaryType = 'arraybuffer';
    raw.addEventListener('message', ({ data }) => {
      if (this.#over) return;
      this.#heardAt = Date.now();
      const buf = Buffer.from(data);
      if (buf.length > maxPayload) {
        this.#shut(1009, 'too big');
        this.#say('error', new RangeError('Max payload size exceeded'));
        return;
      }
      this.#say('message', buf);
    });
    raw.addEventListener('close', () => this.#shut(1000, ''));
    raw.addEventListener('error', () => this.#shut(1011, ''));
  }
  get readyState() { return this.#over ? 3 : this.#raw.readyState; }
  on(event, fn) { (this.#on[event] ??= []).push(fn); return this; }
  #say(event, arg) { for (const fn of this.#on[event] ?? []) fn(arg); }
  #shut(code, reason) {
    if (this.#over) return;
    this.#over = true;
    try { this.#raw.close(code, reason); } catch { /* already closed */ }
    this.#say('close');
  }
  send(data) {
    if (this.readyState !== OPEN) return;
    try { this.#raw.send(data); } catch { this.#shut(1011, ''); }
  }
  ping() { if (Date.now() - this.#heardAt < SILENT_MS) this.#say('pong'); }
  // As `ws` does, the relay hears of a close after the call that asked for it is over.
  close(code = 1000, reason = '') { queueMicrotask(() => this.#shut(code, reason)); }
  terminate() { queueMicrotask(() => this.#shut(1011, '')); }
}

export class WebSocketServer {
  clients = new Set();
  #welcome = [];
  #options;
  constructor(options) {
    this.#options = options;
    options.server.sockets = this;
  }
  on(event, fn) { if (event === 'connection') this.#welcome.push(fn); return this; }
  close(done) { done?.(); }

  /** One handshake: 400 off the path, whatever verifyClient says, or a socket the relay is handed. */
  upgrade(request) {
    const { path, maxPayload, verifyClient } = this.#options;
    const req = requestOf(request);
    if (req.url.split('?')[0] !== path) return new Response(null, { status: 400 });
    return new Promise((answered) => {
      verifyClient({ origin: req.headers.origin, req }, (ok, status, why) => {
        if (!ok) { answered(new Response(why, { status })); return; }
        const [client, server] = Object.values(new WebSocketPair());
        server.accept();
        const ws = new Socket(server, maxPayload);
        this.clients.add(ws);
        ws.on('close', () => this.clients.delete(ws));
        for (const fn of this.#welcome) fn(ws, req);
        answered(new Response(null, { status: 101, webSocket: client }));
      });
    });
  }
}
