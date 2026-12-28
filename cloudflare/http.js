// ON THE BEAT — node:http's createServer for a Durable Object: a Request in, the relay's own handler, a Response out.
//
// Nothing listens: `answer()` is what the object calls. The relay writes each answer in one go, status and headers and
// then the body, so there is no streaming here.

let current = null;   // the one server the relay makes

/** What the relay reads of a request. `address` is the visitor's, as Cloudflare names it. */
export function requestOf(request) {
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers);
  headers['x-forwarded-proto'] = url.protocol.slice(0, -1);
  headers.host ??= url.host;
  return { method: request.method, url: url.pathname + url.search, headers, socket: { remoteAddress: headers['cf-connecting-ip'] ?? '127.0.0.1' } };
}

class Answer {
  headersSent = false;
  #status = 200;
  #headers = new Headers();
  #done;
  constructor(done) { this.#done = done; }
  setHeader(name, value) { this.#headers.set(name, String(value)); }
  writeHead(status, headers = {}) {
    this.#status = status;
    for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
    this.headersSent = true;
    return this;
  }
  end(body = null) {
    this.headersSent = true;
    this.#done(new Response([101, 204, 304].includes(this.#status) ? null : body, { status: this.#status, headers: this.#headers }));
  }
  destroy() { this.#done(new Response(null, { status: 500 })); }
}

export function createServer(handler) {
  const server = {
    handler,
    sockets: null,   // the WebSocketServer on it (ws.js)
    listen(port, host, up) { queueMicrotask(up); },
    address: () => ({ port: 0 }),
    close(done) { current = null; done?.(); },
  };
  current = server;
  return server;
}

/** How many phones, wristbands and staff pages are on the line now. */
export const openSockets = () => current?.sockets?.clients.size ?? 0;

/** One request, answered by the relay: a page, a clip or a list, or the socket everything else goes over. */
export function answer(request) {
  if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
    return current.sockets?.upgrade(request) ?? new Response(null, { status: 400 });
  }
  return new Promise((done) => {
    current.handler(requestOf(request), new Answer((res) => done(request.method === 'HEAD' ? new Response(null, res) : res)));
  });
}
