// ON THE BEAT — a shows file, read as the relay will read it, before it is uploaded.
//
//   npm run shows                     # the list that ships with the relay
//   npm run shows -- <file.json>      # another file: a copy, or the SHOWS file of a relay of your own
//
// The relay checks a shows file only as it starts, and says what it dropped in its log (docs/show-night.md): by then the
// machine has restarted. This runs the relay's own checks first, then says what a guest would get from each show, and
// what is allowed but likely a slip: times out of order, a clock time that is not one, no times, one spot, no quiz. It
// reads the file and sends nothing. It ends with an error when an entry, a quiz or a venue's facts would be dropped.

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPOTS } from '../relay/room.js';
import { chooseShows } from '../relay/server.js';
import { INFO_TOPICS } from '../relay/venue-info.js';

const TIMES = ['doors', 'support', 'break', 'headline', 'end'];
const bundled = fileURLToPath(new URL('../relay/shows.json', import.meta.url));

/** Minutes into the night: the small hours come after the evening. Null for what is not a clock time. */
const minutes = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return (Number(m[1]) < 6 ? Number(m[1]) + 24 : Number(m[1])) * 60 + Number(m[2]);
};

/** What is allowed in a show but likely not meant. */
export function slips(show, all) {
  const out = [];
  const given = TIMES.filter((k) => show[k]);
  if (!given.length) out.push('no times: phones say "no times yet", and nothing goes by the clock');
  for (const k of given) if (minutes(show[k]) === null) out.push(`"${k}" is "${show[k]}", which is not a time like "19:00"`);
  const timed = given.filter((k) => minutes(show[k]) !== null);
  for (let i = 1; i < timed.length; i += 1) {
    if (minutes(show[timed[i]]) <= minutes(show[timed[i - 1]])) out.push(`"${timed[i]}" (${show[timed[i]]}) is not after "${timed[i - 1]}" (${show[timed[i - 1]]})`);
  }
  if (timed.length && !show.end) out.push('no "end": nobody is said goodnight, and the reminders cannot tell when the show is on');
  if (show.spots?.length === 1) out.push('one meeting spot: every match is sent to the same place');
  if ((show.lat == null) !== (show.lon == null)) out.push('"lat" and "lon" come together: with one, the show is not sorted by distance');
  if (Math.abs(show.lat ?? 0) > 90 || Math.abs(show.lon ?? 0) > 180) out.push('"lat" or "lon" is not a place on Earth: they may be swapped');
  if (show.seated && !show.break && !show.end) out.push('seated with no "break" and no "end": there is no gap to send people to');
  if (all.filter((s) => s.id === show.id).length > 1) out.push('its id is in the file twice: the first one is used');
  return out;
}

function main() {
  const file = process.argv[2] ?? bundled;
  if (!existsSync(file)) { console.log('no file at ' + file); return 1; }
  let dropped = 0;
  let shipped = false;
  const shows = chooseShows(file, bundled, (line) => {
    if (/ dropped: /.test(line)) dropped += 1;
    if (/ using the \d+ that ship with the relay$/.test(line)) shipped = true;
    console.log(line);
  });
  if (shipped) { console.log('\nNOT USABLE: the relay would start with its own list'); return 1; }
  let odd = 0;
  for (const s of shows) {
    console.log('\n' + s.id);
    console.log('  ' + [s.act || 'no act', s.venue || 'no venue name', s.seated ? 'seated' : ''].filter(Boolean).join(' · '));
    console.log('  ' + (TIMES.filter((k) => s[k]).map((k) => k + ' ' + s[k]).join('  ') || 'no times'));
    console.log('  meet: ' + (s.spots?.length ? s.spots : SPOTS).map((x) => x + (s.easy?.includes(x) ? ' (step-free)' : '') + (s.quieter?.includes(x) ? ' (quieter)' : '') + (s.find?.[x] ? ' (' + s.find[x] + ')' : '')).join(' | '));
    console.log('  set list ' + (s.setlist?.length ?? 0) + ', quiz ' + (s.quiz?.length ? s.quiz.length + ' questions' : 'none, so LET\'S GUESS! is greyed'));
    const info = Object.keys(INFO_TOPICS).filter((k) => s.info?.[k]);
    console.log('  good to know: ' + (info.length ? info.join(', ') : 'nothing, so staff write it on the night'));
    for (const x of slips(s, shows)) { odd += 1; console.log('  ? ' + x); }
  }
  console.log('\n' + (dropped ? dropped + ' DROPPED, see above' : 'THE RELAY WOULD TAKE ALL OF IT') + (odd ? ', ' + odd + ' to look at' : ''));
  return dropped ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
