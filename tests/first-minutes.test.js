// ON THE BEAT — the first minutes of a guest and of somebody on the team, in the three languages: how many taps, whether every
// button, field and page has a name to be read out, and whether any of it is still in English. How it looks is for a browser.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRelay } from '../relay/server.js';
import { makeEntry } from '../relay/staff.js';
import { openPage } from './page.js';
import { pause } from './relay-harness.js';

const VENUE = 'test-night-zara-larsson';
let relay, p, setLang;
before(async () => {
  relay = await createRelay({ port: 0, host: '127.0.0.1', clock: () => Date.now(), staffCodes: JSON.stringify({ [VENUE]: await makeEntry('test-passcode-1') }) });
  p = await openPage({ port: relay.port });
  ({ setLang } = await p.load('/app/i18n/index.js'));
});
after(async () => { await p.close(); await relay.close(); });

const LANGS = { en: 'en-AU', zh: 'zh-CN', hant: 'zh-TW' };
// Names are not translated: the shows', the app's own cards, and keys on the wristband.
const NAMES = /ON THE BEAT!? test night|ON THE BEAT!?|SAY HI :?\)?|SAY HI|FIRST SONG\??|LET'S \w+!?|NOT NOW|Suncorp Stadium, Brisbane|English|BRUNO MARS|ZARA LARSSON/g;

/** What a screen reader would stumble on, and what is not in the language asked for. */
function faults(lang) {
  const out = [];
  const named = (el) => (el.getAttribute('aria-label') ?? el.getAttribute('placeholder') ?? '').trim() || p.said(el)
    || (el.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim()
    || (el.getAttribute('id') && p.said(p.all('label').find((l) => l.getAttribute('for') === el.getAttribute('id')) ?? el))
    || (() => { for (let n = el.parentNode; n; n = n.parentNode) if (n.tagName === 'LABEL') return p.said(n); return ''; })();
  for (const el of p.all('button, a, input, select, textarea')) {
    const name = named(el);
    if (!name) out.push('no name: ' + el.tagName + ' ' + el.className);
    if (/^[a-z]+_[a-z_]+/.test(name)) out.push('an icon read out: ' + name.slice(0, 40));
  }
  if (!p.all('h1, h2').length) out.push('no heading');
  if (lang !== 'en') for (const m of p.text({ names: false }).replace(NAMES, ' ').matchAll(/[A-Za-z’']{2,}(?:[ ,]+[A-Za-z’']+){2,}/g)) out.push('in English: ' + m[0].slice(0, 80));
  return out;
}
const speak = (lang) => { navigator.language = LANGS[lang]; navigator.languages = [LANGS[lang]]; localStorage.clear(); sessionStorage.clear(); setLang(); };

for (const lang of Object.keys(LANGS)) {
  test('a guest is on Home in five taps and a name, in ' + lang, async () => {
    speak(lang);
    await p.open('/app/App.jsx');
    await p.until(() => p.all('input').length);
    const found = [...faults(lang)];
    let taps = 0;
    await p.type(p.all('input').find((i) => i.getAttribute('type') !== 'checkbox'), 'Sam');
    for (; taps < 8 && !p.all('.intent').length;) {
      const show = p.button(/ZARA LARSSON/);
      if (show) { await p.tap(show); taps += 1; found.push(...faults(lang)); }
      await p.tap(p.all('.cta').at(-1) ?? p.all('button').at(-1));
      taps += 1;
      await pause(150);
      found.push(...faults(lang));
    }
    assert.ok(p.all('.intent').length, 'Home, after ' + taps + ' taps');
    assert.ok(taps <= 5, taps + ' taps');
    await p.tap(p.all('button').find((b) => /menu|菜单|選單/i.test(b.getAttribute('aria-label') ?? '')));
    found.push(...faults(lang));
    assert.deepEqual([...new Set(found)], []);
  });

  test('somebody on the team is in with a venue and a passcode, and every tab reads, in ' + lang, async () => {
    speak(lang);
    await p.open('/app/staff/Staff.jsx');
    await p.until(() => p.all('input').length);
    const found = [...faults(lang)];
    await p.type(p.all('[id="venue"]')[0], VENUE);
    await p.type(p.all('[id="code"]')[0], 'test-passcode-1');
    await p.tap(p.all('button').find((b) => b.getAttribute('type') === 'submit'));
    const tabs = await p.until(() => (p.all('[role="tab"]').length ? p.all('[role="tab"]') : null));
    for (const t of tabs) { await p.tap(t); await pause(60); found.push(...faults(lang)); }
    assert.deepEqual([...new Set(found)], []);
  });
}
