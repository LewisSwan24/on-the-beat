// ON THE BEAT — a rig that is ended from outside says so, and leaves no relay behind (cloudflare/watched.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { saidOf } from '../cloudflare/watched.mjs';

const here = fileURLToPath(new URL('../cloudflare/', import.meta.url));

test('each way of ending has words of its own, and one that spoke for itself has none', () => {
  assert.match(saidOf(0xC0000409, null), /NODE ITSELF ENDED/);
  assert.match(saidOf(null, 'SIGKILL'), /SIGKILL/);
  assert.match(saidOf(3, null), /CODE 3/);
  assert.equal(saidOf(0, null) + saidOf(1, null), '');
});

test('the relay and the folder of a rig that was ended go with it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'otb-watched-'));
  try {
    const state = join(dir, 'state');
    writeFileSync(join(dir, 'rig.mjs'), `
      import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs';
      mkdirSync(${JSON.stringify(state)});
      const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', detached: process.platform !== 'win32' });
      process.send({ pid: c.pid, state: ${JSON.stringify(state)} }, () => { console.log('PID ' + c.pid); process.exit(5); });`);
    const run = spawn(process.execPath, [join(here, 'watched.mjs'), relative(here, join(dir, 'rig.mjs'))], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    for (const s of [run.stdout, run.stderr]) s.on('data', (d) => { out += d; });
    const code = await new Promise((r) => run.on('close', r));
    assert.equal(code, 5, out);
    assert.match(out, /CODE 5/);
    assert.ok(!existsSync(state));
    const pid = Number(out.match(/PID (\d+)/)[1]);
    assert.throws(() => process.kill(pid, 0), 'the relay is gone');
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
});
