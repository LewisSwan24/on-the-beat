// ON THE BEAT — worker.js with a KV that can be taken down, and a stop on demand, for try.mjs alone. Never shipped:
// wrangler.jsonc names worker.js.

import worker, { Relay as Real } from './worker.js';

let down = false;   // the runtime's, not the object's: it stands while the object starts again

const failing = (kv) => ({
  get: async (...a) => { if (down) throw new TypeError('taken down by try.mjs'); return kv.get(...a); },
  put: async (...a) => { if (down) throw new TypeError('taken down by try.mjs'); return kv.put(...a); },
});

export class Relay extends Real {
  constructor(ctx, env) { super(ctx, { ...env, NIGHT_KEY: failing(env.NIGHT_KEY) }); }
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname !== '/fault') return super.fetch(request);
    if (searchParams.has('down')) down = searchParams.get('down') === '1';
    if (searchParams.has('stop')) this.ctx.abort('stopped by try.mjs');
    return Response.json({ down });
  }
}

export default worker;
