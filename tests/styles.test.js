// ON THE BEAT — styles that must hold wherever a thing is drawn, not only inside the box it was first made for.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../app/styles.css', import.meta.url), 'utf8');
/** The body of the rule for exactly this selector, or ''. */
const rule = (selector) => new RegExp('^' + selector.replaceAll('.', '\\.') + ' \\{([^}]*)\\}', 'm').exec(css)?.[1] ?? '';

test('a chip, a row of them and a line to send look like themselves on every screen', () => {
  // They stood only under .talk, .plan and three more, so on eight other screens they were bare words in a row.
  assert.match(rule('.chip'), /border: 1px solid/);
  assert.match(rule('.chip'), /min-height: 44px/);
  assert.match(rule('div.ready'), /flex-wrap: wrap/);
  assert.match(rule('.say'), /display: flex/);
  assert.match(rule('.send'), /background: var\(--c, var\(--hi\)\)/);
});

test('the card in the middle of Home is never cut to make room for what stands above and below it', () => {
  const px = (body, name) => Number(new RegExp('(?:^|[ ;])' + name + ': (\\d+)px').exec(body)?.[1]);
  for (const size of ['', ':root[data-text="l"] ', ':root[data-text="xl"] ']) {
    const at = (name) => css.split('\n').find((l) => l.startsWith(size + name + ' {')) ?? '';
    assert.ok(px(at('.deck'), 'min-height') >= px(at('.slot'), 'height'), (size || 'normal ') + 'text');
  }
});
