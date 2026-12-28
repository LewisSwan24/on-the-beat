// ON THE BEAT — the Cloudflare relay's stand-ins for Node (cloudflare/), held against what the relay asks of Node.
//
// They are run for real by `npm run cf:try`, which needs wrangler. Here: that a call the relay starts to make, or a
// setting that changes on one host, cannot be forgotten on the other.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const relay = readdirSync(new URL('../relay/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => read('relay/' + f));
const conf = JSON.parse(read('cloudflare/wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

/** The names relay/ imports from a module. */
const asked = (from) => relay.flatMap((text) => [...text.matchAll(new RegExp("import \\{([^}]*)\\} from '" + from + "'", 'g'))])
  .flatMap((m) => m[1].split(',').map((n) => n.trim())).filter(Boolean);

test('every call the relay makes of a module Cloudflare stands in for is in the stand-in', () => {
  for (const [from, file] of Object.entries(conf.alias)) {
    const text = read('cloudflare/' + file.slice(2));
    const names = asked(from);
    assert.ok(names.length, 'the relay no longer uses ' + from);
    for (const name of names) {
      assert.match(text, new RegExp('export (?:async )?(?:const|function|class) ' + name + '\\b'), from + ' ' + name + ' is missing from ' + file);
    }
  }
});

test('the night turns over and the app is policed the same on Cloudflare as on Fly', () => {
  const fly = read('fly.toml');
  for (const [name, value] of Object.entries(conf.vars)) {
    assert.equal(new RegExp('^\\s*' + name + ' = "([^"]*)"', 'm').exec(fly)?.[1], value, name);
  }
});

test('Cloudflare keeps no log at all, so none of who opened what, their addresses or their devices', () => {
  assert.deepEqual(conf.observability, { enabled: false });
  assert.ok(!conf.logpush && !conf.tail_consumers);
});

test('there is one relay object, and it is the one the settings name', () => {
  assert.deepEqual(conf.durable_objects.bindings, [{ name: 'RELAY', class_name: 'Relay' }]);
  assert.match(read('cloudflare/worker.js'), /export class Relay extends DurableObject/);
  assert.equal(read('cloudflare/worker.js').match(/idFromName\(/g).length, 1);
});

test('a relay tried on this computer is told so, and never sends its requests on to the live address', () => {
  const script = read('cloudflare/local.mjs');
  assert.ok(conf.routes.length, 'an address in routes is what wrangler dev takes for its own');
  assert.match(script, /'--local-upstream', '127\.0\.0\.1:' \+ port/);
  assert.match(script, /redirect: 'manual'/);
});

test('an open page keeps the object and its clocks, though nobody on it is in a room yet', () => {
  assert.match(/async alarm\(\) \{([^}]*)\}/.exec(read('cloudflare/worker.js'))[1], /if \(openSockets\(\) \|\| /);
  assert.match(read('cloudflare/http.js'), /export const openSockets = /);
});

test('the operator is told no Fly command for the live relay', () => {
  for (const doc of ['docs/rehearsal-night.md', 'scripts/preflight.mjs']) assert.doesNotMatch(read(doc), /flyctl/, doc);
  const night = read('docs/show-night.md');
  assert.equal(night.match(/flyctl/g).length, 1, 'only how to read the log of a relay hosted on Fly');
});
