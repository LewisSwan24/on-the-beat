// ON THE BEAT — runs a rig as a child and says how it ended: `node cloudflare/watched.mjs night.mjs --part 2`.
//
// Node 24.15 on Windows can end a process that opens many connections to 127.0.0.1 at once, without a word (0xC0000409, a
// check inside its own uv_tcp_connect; seen 29 Dec 2026, about one run in ten of 100 phones coming in). The rig opens
// hundreds; the relay only answers them. A run that ends like that says nothing about the relay, so it is named here, and the
// relay it leaves behind is taken down, or the next run would find its port in use.

import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const NODE_ENDED = 0xC0000409;

/** How a rig ended, in words, or nothing when it ended by itself and has said so. */
export function saidOf(code, signal) {
  if (code === NODE_ENDED) return 'NODE ITSELF ENDED THIS RUN (0xC0000409), not the relay: a fault in Node on Windows. Run it again.';
  if (signal) return 'THIS RUN WAS STOPPED: ' + signal;
  if (code > 1) return 'THIS RUN ENDED WITH CODE ' + code + ' (0x' + code.toString(16) + ')';
  return '';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [rig, ...args] = process.argv.slice(2);
  const child = spawn(process.execPath, [fileURLToPath(new URL(rig, import.meta.url)), ...args], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
  let left = null;   // the relay the rig has running, and its folder
  child.on('message', (m) => { left = m; });
  child.on('exit', (code, signal) => {
    const said = saidOf(code, signal);
    if (said) console.error('\n' + said);
    if (said && left?.pid) {
      try {
        if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(left.pid), '/t', '/f'], { stdio: 'ignore' });
        else process.kill(-left.pid, 'SIGKILL');
      } catch { /* already gone */ }
    }
    if (said && left?.state) try { rmSync(left.state, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch { console.error('Left behind: ' + left.state); }
    process.exitCode = code ?? 1;
  });
}
