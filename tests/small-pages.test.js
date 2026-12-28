// ON THE BEAT — small modules a page leans on: tonight's picture, a question answered before it is asked, a page that crashed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nightSaid } from '../app/lib/nightcard.js';
import { setLang } from '../app/i18n/index.js';
import { answeredBy } from '../app/lib/answered.js';
import { AGAIN_MS, openAgain } from '../app/lib/crash.js';

test('the picture of a night saved after midnight has the evening\'s date, in the phone\'s language', () => {
  const night = { show: { act: 'ANA', venue: 'A hall' }, matches: {}, events: [] };
  assert.equal(nightSaid(night, '', new Date(2026, 11, 29, 0, 30)).date, '28 December 2026');
  assert.equal(nightSaid(night, '', new Date(2026, 11, 28, 23, 30)).date, '28 December 2026');
  setLang('zh');
  try { assert.equal(nightSaid(night, '', new Date(2027, 0, 1, 1, 0)).date, '2026年12月31日'); } finally { setLang('en'); }
});

test('a question is held against what the team wrote, in each script, and never against what it is not about', () => {
  const said = { info: [{ topic: 'toilets', text: 'By the stairs.' }, { topic: 'water', text: 'At the bar.' }], waits: [{ place: 'bar', level: 'long' }], handed: [{ id: 'h1', text: 'a jacket' }] };
  const about = (t, kind) => { const r = answeredBy(t, said, kind); return [r.info.map((x) => x.topic).join(), r.waits.length, r.handed.length].join(' '); };
  assert.equal(about('where is the loo'), 'toilets 0 0');
  for (const t of ['吧台要等多久', '吧檯要等多久', 'how long at the bar']) assert.equal(about(t), ' 1 0', t);
  assert.equal(about('洗手間在哪'), 'toilets 0 0');
  assert.equal(about('I lost my jacket'), ' 0 1');
  assert.equal(about('', 'lost'), ' 0 1');
  assert.equal(about('is the singer nice'), ' 0 0');
});

test('a page that failed opens again by itself only so often, and never where it cannot count', () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  assert.deepEqual([1000, 2000, 3000].map((now) => openAgain(2, { now, store })), [true, true, false]);
  assert.equal(openAgain(2, { now: 3000 + AGAIN_MS, store }), true);
  assert.equal(openAgain(2, { now: 1, store: { getItem() { throw new Error('private'); } } }), false);
});
