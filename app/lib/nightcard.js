// Tonight as a picture to keep: the act, the venue, the date, and this person's own night in counts. Drawn on the phone and
// handed to it. Nobody they met is on it, by name or otherwise, and it is sent nowhere.

import { langNow, tr } from '../i18n/index.js';
import { metCount } from './found.js';
import { nightOf } from './phase.js';

const DATES = { zh: 'zh-CN', hant: 'zh-TW' };
const W = 1080;
const H = 1350;
const COLOURS = ['#4ED7F1', '#F2D65E', '#DA8CF2', '#FF9F4A'];
const SANS = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const DISP = 'Chewy, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';

/** What the picture says, from tonight's record: { act, venue, date, lines: [[number or words, what it is]] }. */
export function nightSaid(night, pick, date = new Date()) {
  const matches = Object.values(night?.matches ?? {});
  const met = metCount(matches);
  const called = (night?.events ?? []).some((e) => e.kind === 'opener' && / — you called it$/.test(e.text));
  const lines = [];
  if (matches.length) lines.push([String(matches.length), matches.length === 1 ? 'match' : 'matches']);
  if (met) lines.push([String(met), met === 1 ? 'person found' : 'people found']);
  if (pick) lines.push([pick, called ? 'my opener, and I called it' : 'my pick for the opener']);
  return {
    act: night?.show?.act || '', venue: night?.show?.venue || '',
    // The evening's date, also once it is past midnight, as the phone's language writes one.
    date: new Date(nightOf(date) + 'T12:00').toLocaleDateString(DATES[langNow()] ?? 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), lines,
  };
}

/** Words cut into lines no wider than `max`, at spaces, or anywhere for one long word or for Chinese. At most `most` lines. */
function wrapped(ctx, text, max, most) {
  const out = [];
  let line = '';
  for (const piece of String(text).split(/(\s+)/).flatMap((w) => (ctx.measureText(w).width > max || /[㐀-鿿]/.test(w) ? [...w] : [w]))) {
    if (line && ctx.measureText(line + piece).width > max) { out.push(line.trim()); line = ''; }
    line += piece;
  }
  if (line.trim()) out.push(line.trim());
  if (out.length <= most) return out;
  return [...out.slice(0, most - 1), out[most - 1].slice(0, -1) + '…'];
}

export async function drawNight(said, doc = globalThis.document) {
  await doc.fonts?.load('400 96px Chewy').catch(() => {});
  const canvas = doc.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  [[140, 120, '#0C9DE2'], [960, 420, '#A93FD9'], [260, 1200, '#E06A12']].forEach(([x, y, c]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 460);
    g.addColorStop(0, c + '88');
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  let y = 150;
  const put = (text, font, colour, step, most = 1) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    for (const line of wrapped(ctx, text, W - 160, most)) { ctx.fillText(line, 80, y); y += step; }
  };
  put('ON THE BEAT!', '400 52px ' + DISP, COLOURS[0], 120);
  if (said.act) put(said.act, '400 112px ' + DISP, '#fff', 118, 3);
  y += 10;
  if (said.venue) put(said.venue, '400 40px ' + SANS, '#fff', 54, 2);
  put(said.date, '400 34px ' + SANS, '#B9B8C2', 100);
  said.lines.forEach(([big, small], i) => {
    y += 40;
    put(big, '400 92px ' + DISP, COLOURS[i % COLOURS.length], 92, 2);
    y -= 34;
    put(tr(small), '400 36px ' + SANS, '#fff', 60);
  });
  ctx.font = '400 34px ' + SANS;
  ctx.fillStyle = '#B9B8C2';
  ctx.fillText(tr('Your companion to discover music friends'), 80, H - 80);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no picture'))), 'image/png'));
}
