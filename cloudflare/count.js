// ON THE BEAT — worker.js with its storage counted, a clock that can be put forward and a stop on demand, for night.mjs
// alone. Never shipped: wrangler.jsonc names worker.js.

import worker, { Relay as Real } from './worker.js';

const count = { rowsWritten: 0, rowsRead: 0, alarmsSet: 0, alarmsRun: 0, stored: 0 };

// The relay's clock and the seal's, `ahead` of the real one. The runtime's, not the object's: it stands while the object starts again.
let ahead = 0;
const real = Date.now;
Date.now = () => real() + ahead;

/** Which night and key what is stored is sealed under (seal.js: OTBS1, the night, the key's own name), and which one KV holds. Never the key. */
async function sealedUnder(storage, kv) {
  const files = [...storage.sql.exec('SELECT path, data FROM files WHERE part = 0')].map(({ path, data }) => ({ path, head: Buffer.from(data.slice(0, 23)) }));
  const key = await kv.get('night-key', 'json');
  return { kv: key && { night: key.night, id: key.id }, files: files.filter((f) => f.path !== '/data/push-keys.json').map(({ path, head }) => ({ path, night: head.toString('latin1', 5, 15), id: head.toString('hex', 15, 23) })) };
}

function counted(storage) {
  const { sql } = storage;
  const exec = sql.exec.bind(sql);
  const cursors = [];
  // What a statement cost is known once it has run to its end, which for a write is at once.
  sql.exec = (...a) => { const c = exec(...a); cursors.push(c); if (cursors.length > 50) settle(); return c; };
  const settle = () => { for (const c of cursors.splice(0)) { count.rowsWritten += c.rowsWritten; count.rowsRead += c.rowsRead; } count.stored = sql.databaseSize; };
  const setAlarm = storage.setAlarm.bind(storage);
  storage.setAlarm = (at) => { count.alarmsSet += 1; return setAlarm(at - ahead); };
  return settle;
}

export class Relay extends Real {
  constructor(ctx, env) {
    const settle = counted(ctx.storage);
    super(ctx, env);
    this.settle = settle;
    this.kv = env.NIGHT_KEY;
  }
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname !== '/count') return super.fetch(request);
    if (searchParams.has('ahead')) ahead = Number(searchParams.get('ahead'));
    if (searchParams.has('stop')) this.ctx.abort('stopped by night.mjs');
    this.settle();
    return Response.json({ ...count, ...(searchParams.has('key') ? await sealedUnder(this.ctx.storage, this.kv) : {}) });
  }
  async alarm() { count.alarmsRun += 1; return super.alarm(); }
}

export default worker;
