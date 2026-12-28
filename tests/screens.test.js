// ON THE BEAT — whole screens drawn to text, for what a person must find on them.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite;
before(async () => {
  vite = await createServer({ configFile: false, root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'), server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } });
});
after(() => vite.close());

const none = () => {};
const draw = async (file, name, props) => renderToStaticMarkup(createElement((await vite.ssrLoadModule(file))[name], props));

test('the blue screens have the menu, so getting help is never more than a tap away from them', async () => {
  for (const name of ['Beacon', 'WristBeacon']) {
    const html = await draw('/app/screens/Hi.jsx', name, { near: [], onMenu: none, onStop: none, onNear: none, onShowFor: none });
    assert.match(html, /<button[^>]*aria-label="Menu"/, name);
  }
});

test('a meeting says when the two matched, and that they met only once they have found each other; and who else is in it', async () => {
  const at = Date.now() - 60000;
  const more = { talk: undefined, show: null, spots: [], about: { ways: [], tongues: [], look: '', pronoun: null }, onBack: none };
  const match = { id: 'm1', name: 'Ben', intent: 'hi', at, spot: 'by the door', meetAt: at, number: 7, with: ['Dee'] };
  const before = await draw('/app/screens/Met.jsx', 'Mate', { ...more, match });
  assert.match(before, /matched at/);
  assert.doesNotMatch(before, />met at|met at \d/);
  assert.match(before, /Dee is in this meeting too\./);
  const found = await draw('/app/screens/Met.jsx', 'Mate', { match: { ...match, foundAt: at + 1000, mineFound: true, theirsFound: true }, ...more });
  assert.match(found, /met at/);
});

test('someone already met by the quiz has no TAKE BACK left on their row', async () => {
  const row = { handle: 'h1', band: 'in this room', score: { right: 3, of: 5 }, asked: true };
  const page = (t) => draw('/app/screens/Guess.jsx', 'Teams', { teams: [t], score: { right: 3, of: 5 }, onBack: none, onTeam: none, onTakeBack: none, onMore: none });
  assert.match(await page(row), /TAKE BACK/);
  const met = await page({ ...row, met: true });
  assert.doesNotMatch(met, /TAKE BACK/);
  assert.match(met, /You both said yes\./);
});

test('a list of venues that is on the screen is never said not to have loaded; an empty one is', async () => {
  const props = { lost: true, loading: false, chosen: null, onChoose: none, onNotAtShow: none, onFind: none, onMake: none };
  const said = /could not|not loaded|no signal/i;
  const empty = await draw('/app/screens/Onboard.jsx', 'Venue', { ...props, shows: [] });
  assert.match(empty, said);
  assert.doesNotMatch(await draw('/app/screens/Onboard.jsx', 'Venue', { ...props, shows: [{ id: 'a', act: 'ANA', venue: 'A hall' }] }), said);
});
