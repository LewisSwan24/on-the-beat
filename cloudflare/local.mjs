// ON THE BEAT — the Cloudflare relay started on this computer, in wrangler's own runtime, for try.mjs and night.mjs. WRANGLER
// may name a wrangler.js to use. Nothing here reaches Cloudflare.

import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pause } from '../tests/relay-harness.js';

const root = fileURLToPath(new URL('..', import.meta.url));

/** On `port`, with a storage folder of its own that `clear` removes. `main` is another Worker of this folder to run in worker.js's place. */
export function localRelay({ port, codes, main }) {
  const state = mkdtempSync(join(tmpdir(), 'otb-cf-'));
  const url = (path) => 'http://127.0.0.1:' + port + path;
  // wrangler finds the stand-ins (`alias`) from its configuration's own folder, so another Worker gets one of its own there.
  const config = main ? 'cloudflare/' + main + '.gen.jsonc' : 'cloudflare/wrangler.jsonc';
  if (main) writeFileSync(join(root, config), readFileSync(join(root, 'cloudflare/wrangler.jsonc'), 'utf8').replace('"main": "worker.js"', '"main": "' + main + '"'));
  let child = null;
  async function start() {
    // Without --local-upstream the Worker is told it is at the address in `routes`, and sends every request on to the live one.
    const args = ['dev', '-c', config, '--ip', '127.0.0.1', '--port', String(port), '--local-upstream', '127.0.0.1:' + port,
      '--persist-to', state, '--var', 'STAFF_CODES:' + codes];
    const node = process.env.WRANGLER ? [process.execPath, [process.env.WRANGLER, ...args]] : ['npx', ['--yes', 'wrangler@4', ...args]];
    child = spawn(node[0], node[1], { cwd: root, stdio: 'ignore', shell: !process.env.WRANGLER, detached: process.platform !== 'win32' });
    // One that ends without being told to is a fault to look into, and must not be read as a line that dropped.
    const mine = child;
    process.send?.({ pid: child.pid, state });   // for watched.mjs, should this process be ended under it
    mine.on('exit', (code, signal) => { if (child === mine) { child = null; console.error('  THE RELAY ENDED BY ITSELF: ' + (signal ?? 'code ' + code + ' (0x' + (code >>> 0).toString(16) + ')')); } });
    let wrong = '';
    for (let i = 0; i < 120; i += 1) {
      try {
        const there = await fetch(url('/api/shows'), { signal: AbortSignal.timeout(2000), redirect: 'manual' });
        if (there.status === 200) return;
        wrong = 'it answers ' + there.status + ' ' + (there.headers.get('location') ?? '');
      } catch { await pause(500); continue; }
      break;
    }
    throw new Error('wrangler did not start' + (wrong ? ': ' + wrong : ''));
  }
  /** Stopped as a deploy stops it: at once, with no word to it. */
  async function stop() {
    if (!child) return;
    const { pid } = child;
    child = null;
    process.send?.({ state });
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' });
      else process.kill(-pid, 'SIGKILL');
    } catch { /* already gone */ }
    await pause(1500);
  }
  async function clear() {
    await stop();
    if (main) rmSync(join(root, config), { force: true });
    for (let i = 0; i < 10; i += 1) { try { rmSync(state, { recursive: true, force: true }); break; } catch { await pause(500); } }
  }
  return { state, url, start, stop, clear };
}
