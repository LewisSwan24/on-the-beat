// ON THE BEAT — the relay: the pages, and one room per venue.
//
// One process holds every room, so two phones at one gig are always in the
// same room (a function host that scales out can put them in two). It keeps
// the night in memory and nothing on disk: stop it and the night is gone.
//
// What a phone may know is decided in room.js and nowhere else. This file only
// carries messages in and pushes each person's own view out, whenever anything
// in their room changes.

import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, isAbsolute, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { createRoom, FEW, handleLedger, HANDLES_MAX, INTENTS, MARKS, SPOTS } from './room.js';
import { LOW_AT, bandNext, bandShow, headlineOn, meetingOpen, minsToGap, minuteOf, OK_NUMBER, cleanCode, newCode } from './band.js';
import { addressKey } from './address.js';
import { rolling } from './limits.js';
import { createMeter, formatLoad, startLine } from './load.js';
import { nightOf } from './night.js';
import { originAllowed } from './origin.js';
import { callFor, placeOf } from './calls.js';
import { heldOf, partFrame } from './parts.js';
import { checkCode, entryPrint, isEntry } from './staff.js';
import { openClips, openNight } from './store.js';
import { createPusher, isPushService, loadKeys, subscriptionOf } from './push.js';
import { houseFault, houseOf, withoutHouse } from './house.js';
import { quizFault, quizOf, withoutQuiz } from './quiz.js';

export const WS_PATH = '/api/ws';
export const PAIR_CHECK_MS = 60_000;          // a pending pairing waits this long for YES
export const BAND_ALONE_MS = 60 * 60_000;     // a wristband alone holds its person, or waits for its owner, this long
export const GRACE_MS = 120_000;              // a locked screen is not leaving
export const HEARD_GAP_MS = 5000;             // a wristband may say what it heard at most this often (near spec §2)
export const PUSH_EVERY_MS = 10_000;          // a venue's staff devices hear of new reports at most this often
export const CARDS_PER_ADDRESS = 3;           // venue cards one network may make a night (venue cards spec §1)
export const CARDS_MAX = 200;                 // venue cards the relay holds a night
export const PEOPLE_MAX = 400;                // people in one room; PEOPLE_MAX in the environment, for a bigger or smaller machine
const BACK_ROOM = 1.25;                       // and this much more for whoever was in it earlier tonight
const MAX_FRAME = 1_600_000;          // a five-second clip, base64, with room to spare
const CLIP_MAX = 1_200_000;           // bytes of video per clip
const PHOTO_MAX = 300_000;            // bytes of one posed photo (dance-or-pose spec §2)
const JPEG_MARK = Buffer.from([0xff, 0xd8, 0xff]);
// Every room's clips together, the oldest going first. Fly's machine gives the process 207 MB, and a store of 96 MB was too much
// of it: in a 207 MB cgroup (scripts/load.mjs --cgroup-mem 207M --clip-kb 375) a hundred phones posting clips reached 178 MB of
// memory with the old cap and 161 MB with this one, a full store included. A hundred floor clips of five seconds at 600 kbit/s
// are 37.5 MB, the plan number for a venue. A machine with more memory can hold more.
const ALL_CLIPS_MAX = 40_000_000;
const CLIP_TTL_MS = 3_600_000;        // "it loops on the floor for an hour"
const PING_MS = 15_000;
const ASLEEP_MS = 20 * 60_000;       // a person who can be told on a sleeping phone is held this long without one
const BAND_GRACE_MS = 60_000;         // a wristband that drops keeps its letters this long
const SET_GAP_MS = 1000;              // a wristband may change its person at most once a second
const WAVE_GAP_MS = 1000;             // and wave back at most once a second, on a stamp of its own
const FOUND_GAP_MS = 1000;            // and say found at most once a second, on a stamp of its own
const CLINK_GAP_MS = 500;             // and say it clinked at most twice a second, on a stamp of its own
const CLINK_PAIR_MS = 2000;           // two bands' clinks this close are one: both found
const TRIES_MS = 60_000;              // the window pairing attempts are counted in
const SOCKET_TRIES = 5;               // pairing attempts one socket may make in it
const ADDRESS_TRIES = 20;             // pairing attempts one address may make in it, over every socket
const HEX32 = /^[a-f0-9]{32}$/;
const AIR = /^[a-f0-9]{12}$/;         // a wristband's radio: its Wi-Fi MAC, new every boot
const HEARD_MAX = 16;                 // the most bands one report may name
// Every wristband during a quiet set, whatever its person's own switches say: they are back when it ends.
const HUSHED = { sound: false, beat: false, calm: true, dimmer: true };
const TELL_TICK_MS = 20_000;
const TELL_GAP_MS = 1000;             // a phone hands over its subscription at most this often
const ENDED_MAX = 1000;
// When a phone was last heard moves with its every ping, and decides only what happens an hour later. Kept to the minute,
// a room where nobody does anything is not written again every time the night is saved.
const HEARD_KEPT_MS = 60_000;
const UNKEPT_MS = 4000;              // a night not kept for this long is said to staff: a new key takes less
const TEAM_GONE_MS = 20_000;          // how long no staff page is open before somebody waiting for help is told that
const NEAR_TICK_MS = 5000;            // how often each room works out who is near whom
const VIEW_COST_MS = 0.003;           // what one person's view costs for each person in the room, where no clock can say: 29 ms for a push to 100 (a laptop, 27 Dec 2026)
const PUSH_GAP_MS = 100;              // a room's views go out at most this often: a burst of changes is one push
const PUSH_SLACK = 4;                 // and a room waits this many times what its pushes cost, so pushing is a quarter of the relay's time at most
const LOST_MS = 2 * 60_000;           // a wristband not heard from for this long, that did not say it was switching off
const CALL_LANGS = ['en', 'zh', 'hant'];   // what a sleeping phone may be told in (app/public/sw.js, staff-sw.js)
const pushLang = (l) => (CALL_LANGS.includes(l) && l !== 'en' ? { lang: l } : {});   // a staff device's, said only when it is not English
const HELP_ROOM = 20;                 // people let into a full room because they ask for the venue's team
const LOUD_MS = 30_000;               // an important notice is heard on a wristband through a quiet set for this long
const TRY_ALERT_MS = 10_000;          // staff try the alert at most this often a venue
const POCKET_MS = 4000;               // a phone nobody is looking at is caught up at most this often
const PUSH_GAP_MAX_MS = 2000;         // however much a push costs, a room's views are never held longer than this
const ONCE_KEPT = 100;               // the newest actions a room remembers of each person, so that one said again is not done twice: more than a phone keeps to say again
const FRAMES_AT_ONCE = 40;            // frames one socket may send at once: far past a reconnect's burst
const FRAMES_A_SECOND = 20;           // and the rate it earns them back; a phone or a band says one every two seconds
// Nothing a phone or a band says comes near this size but a clip, so a frame this big is charged to a budget of its own
// as it arrives, before it is parsed: 20 clips a second from one socket was 24 MB a second to parse, decode and push.
const BIG_FRAME = 64_000;
const CLIPS_AT_ONCE = 3;              // big frames one socket may send at once: a phone records five seconds a clip
const CLIP_EVERY_MS = 3000;           // and the pace it earns one back at
const STAFF_TOKENS_MAX = 1000;        // staff sign-ins kept for tonight; past it the oldest is forgotten
// A venue's share of them: its passcode holder signing in over and over forgets that venue's oldest, never another's.
// Fifty devices a venue can hold a notification subscription (PUSH_SUBS_MAX), so this leaves room for as many again.
const STAFF_TOKENS_PER_VENUE = 100;
const PUSH_SUBS_MAX = 50;             // staff devices a venue sends notifications to; past it the oldest is forgotten
const NOTICE_GAP_MS = 20_000;         // a venue's staff may send its phones a new notice at most this often
const CODE_MAX = 200;                 // the longest passcode a staff sign-in may carry
const CHECKS_AT_ONCE = 8;             // passcode checks running at once: libuv's pool has four threads, so a queue is only ever a guesser's
const REPORT_WINDOW_MS = 3_600_000;   // the window reports are counted in
const PERSON_REPORTS = 10;            // reports one person may send in it
const ADDRESS_REPORTS = 60;           // and one network, over everyone on it
const NIGHT_V = 1;                    // the night file's format: a build that cannot read the last one bumps it

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

// The staff page's policy (docs/superpowers/specs/2026-09-29-staff-security-design.md §4): its own scripts, styles,
// fonts, worker, manifest and socket, and nothing else. It can be this tight because the page has no inline script or
// style, and because its fonts are files of its own (app/fonts/) rather than Google's. `ws:` and `wss:` are named
// beside 'self' because some browsers do not count a WebSocket to the page's own host as 'self'.
export const STAFF_POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'",
  "font-src 'self'", "img-src 'self' data:", "connect-src 'self' ws: wss:", "worker-src 'self'",
  "manifest-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
// The phone app's policy (docs/superpowers/specs/2026-09-30-app-csp-design.md): the staff page's, with `media-src`
// added for the two places a clip plays — the five seconds just recorded, from a blob URL the phone made itself,
// and the floor's, from /clip/; and `img-src blob:` for a posed photo's preview before it is sent. Nothing else widens: the built app has no inline script or style, no eval and no
// worker of its own, and the camera scanner needs no allowance here (a MediaStream on a <video> is not a fetched
// source, and getUserMedia answers to the browser's permission, not to this header).
export const APP_POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'",
  "font-src 'self'", "img-src 'self' data: blob:", "media-src 'self' blob:",
  "connect-src 'self' ws: wss:", "worker-src 'self'", "manifest-src 'self'",
  "base-uri 'none'", "object-src 'none'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
// What the phone app was served under before its policy, and still is by a relay told so (APP_CSP=framing-only): the
// framing rule alone. The policy above is written and was walked in headless Chrome and WebKit, but no iPhone has read
// its `connect-src` yet, so Fly holds the app to this until one has (docs/superpowers/specs/2026-09-30-app-csp-design.md,
// "Rollout switch"). The staff page is not in the switch: it has run under its full policy since 29 Sep 2026.
export const FRAMING_ONLY = "frame-ancestors 'none'";

/** A venue's room key: its name, folded, so "The Roundhouse " and "the roundhouse" meet. */
/**
 * One byte range of a body `size` long, from a Range header: [first, last], 'none' when it starts past the end, or
 * null for no header or one this does not read (several ranges, another unit, nonsense), which gets the whole body.
 */
export function rangeOf(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') {   // the last n bytes
    const n = Number(m[2]);
    return n > 0 ? [Math.max(0, size - n), size - 1] : 'none';
  }
  const from = Number(m[1]);
  if (m[2] !== '' && Number(m[2]) < from) return null;
  if (from >= size) return 'none';
  return [from, m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)];
}

export const venueKey = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);

/** A venue key as a log line may carry it. A stranger typed it, so no control, format or separator character goes through. */
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '?');

/** A wristband's id: the first 32 hex of SHA-256 over its 16-byte key. Only the wristband knows the key. */
export const bandIdOf = (key) => createHash('sha256').update(Buffer.from(key, 'hex')).digest('hex').slice(0, 32);
// Three things are enough to act as someone: a phone's id, a wristband's secret, a staff token. The relay holds
// each only as its SHA-256, in memory and in the night file
// (docs/superpowers/specs/2026-09-29-restart-persistence-design.md §4).
const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');
/** The person a phone's id stands for inside the relay: the id itself never goes further than the join. */
export const personOf = (me) => sha256(me).slice(0, 32);
const secretHashOf = (secret) => sha256(secret);
const tokenHashOf = (token) => sha256(token);

// A name out of a shows file, as a log line may carry it: short, and with no control character.
const shown = (text) => { const t = plain(text); return t.length > 80 ? t.slice(0, 80) + '...' : t; };

// The fields of a show the phone app draws as text, and the two it reads as a list of text. React cannot draw an object, so one
// of them typed wrong in a hand-edited file would blank the app for every phone; such an entry is dropped, and the rest stand.
// Only the id is required: a field that is absent, or null, is the app's own default.
const SHOW_TEXT = ['act', 'venue', 'doors', 'support', 'break', 'headline', 'end'];
const SHOW_LISTS = ['spots', 'setlist'];

/** What is wrong with one entry of a shows file, or '' when it stands. A show is named by its id, which is its room's key. */
const showFault = (s) => {
  if (!s || typeof s !== 'object') return 'not a show';
  if (typeof s.id !== 'string') return 'no id';
  const key = venueKey(s.id);
  if (!key) return 'the id is empty';
  if (key !== s.id) return `the id "${shown(s.id)}" should read "${shown(key)}"`;
  for (const f of SHOW_TEXT) if (s[f] != null && typeof s[f] !== 'string') return `"${f}" must be text`;
  for (const f of SHOW_LISTS) if (s[f] != null && !(Array.isArray(s[f]) && s[f].every((x) => typeof x === 'string'))) return `"${f}" must be a list of text`;
  // Where the venue is, for phones that sort tonight's rooms by distance (docs/superpowers/specs/2026-10-13-venue-cards-design.md).
  for (const f of ['lat', 'lon']) if (s[f] != null && !(typeof s[f] === 'number' && Number.isFinite(s[f]))) return `"${f}" must be a number`;
  return '';
};

/** A show with its quiz as the relay keeps it, or with none: a quiz that breaks a rule is dropped and said, and the show stands. */
const quizChecked = (s, say, file) => {
  if (s.quiz == null) return withoutQuiz(s);
  const fault = quizFault(s.quiz);
  if (!fault) return { ...s, quiz: quizOf(s.quiz) };
  say(`shows: the quiz of "${shown(s.id)}" in ${file} dropped: ${fault}`);
  return withoutQuiz(s);
};

/** A show with its own facts (house.js), or with none of them: one that breaks a rule drops them all and is said, and the show stands. */
const houseChecked = (s, say, file) => {
  const fault = houseFault(s, s.spots?.length ? s.spots : SPOTS);
  if (!fault) return s;
  say(`shows: the venue's own facts for "${shown(s.id)}" in ${file} dropped: ${plain(fault)}`);
  return withoutHouse(s);
};

/** A shows file's entries as { all }, or why there are none as { why }. A byte order mark a Windows editor left is not a fault. */
function readShowsFile(file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    return { why: err?.code === 'ENOENT' ? `no file at ${file}` : `cannot read ${file} (${err?.code ?? err?.message})` };
  }
  let all;
  try {
    all = JSON.parse(text.codePointAt(0) === 0xfeff ? text.slice(1) : text);
  } catch (err) {
    return { why: `${file} is not JSON (${plain(err.message)})` };
  }
  return Array.isArray(all) ? { all } : { why: `${file} is not a list of shows` };
}

/** Tonight's shows, as the venue team wrote them. A venue nobody listed still gets a room. Never complains: chooseShows says what is wrong. */
export function loadShows(file) {
  return (readShowsFile(file).all ?? []).filter((s) => !showFault(s)).map((s) => houseChecked(quizChecked(s, () => {}, file), () => {}, file));
}

/**
 * The shows the relay starts with: `file` when it holds at least one usable show, else `bundled`, the list that ships
 * with the relay, and never none. Every way a file can fail is said once on `say`, with the file's name, and so is every
 * entry dropped and why, so a typo is found in the log and not in the middle of a night. No `file` named is the ordinary
 * case and is silent.
 */
export function chooseShows(file, bundled, say = (line) => console.log(line)) {
  if (!file) return loadShows(bundled);
  const read = readShowsFile(file);
  const kept = [];
  (read.all ?? []).forEach((s, i) => {
    const fault = showFault(s);
    if (fault) say(`shows: entry ${i + 1} of ${file} dropped: ${fault}`);
    else kept.push(houseChecked(quizChecked(s, say, file), say, file));
  });
  if (kept.length) {
    say(`shows: ${kept.length} from ${file}`);
    return kept;
  }
  const shipped = loadShows(bundled);
  say(`shows: ${read.why ?? `${file} has no usable show`}, using the ${shipped.length} that ship with the relay`);
  return shipped;
}

/**
 * STAFF_CODES: a JSON object of venue id -> passcode entry (relay/staff.js), or nothing. Anything else throws
 * when the relay starts, naming the venue and never the entry.
 */
export function readStaffCodes(text) {
  const entries = new Map();
  if (!text) return entries;
  let all;
  try { all = JSON.parse(text); } catch { throw new Error('STAFF_CODES is not JSON'); }
  if (!all || typeof all !== 'object' || Array.isArray(all)) throw new Error('STAFF_CODES is not an object of venue -> entry');
  for (const [venue, entry] of Object.entries(all)) {
    if (!venue || venueKey(venue) !== venue) throw new Error('STAFF_CODES: ' + JSON.stringify(venue) + ' is not a venue id');
    if (!isEntry(entry)) throw new Error('STAFF_CODES: the entry for ' + venue + ' is not one npm run staff-code makes');
    entries.set(venue, entry);
  }
  return entries;
}

/**
 * The relay: the app, and one socket per phone and per wristband.
 *
 * The clock and the waits are options so tests can drive them: `clock` reads
 * the time, `pairCheckMs` is how long a pairing waits for YES,
 * `bandAloneMs` how long a wristband alone holds its person or waits for its
 * owner, and `graceMs` how long a person with no phone and no live wristband
 * stays. `nightTz` is the venue's time zone, an IANA name, whose 06:00 ends
 * the night; the machine's own by default.
 * `clipEveryMs` is how often a socket earns back one of its three big (clip-sized) frames; CLIP_EVERY_MS, a test sets it.
 * `pushSlack` is how many times a room's push cost it waits before the next (PUSH_SLACK), and `pushClock` reads the milliseconds
 * a push is timed by (performance.now()); a test moves them. Null, for a host whose clock stands still while code runs
 * (cloudflare/worker.js), and a push costs what the views worked out in it are known to (VIEW_COST_MS).
 * `lightsEveryMs` is how often every wristband's face is redrawn (1000); a test stretches it to see what a change sends at once.
 * `staffTokensMax` and `staffTokensPerVenue` are how many staff sign-ins the relay keeps in all and for one venue
 * (STAFF_TOKENS_MAX, STAFF_TOKENS_PER_VENUE); the oldest goes first, a test sets them small.
 * `staffCodes` is STAFF_CODES (readStaffCodes()): the venues with a staff page, and their passcodes' entries.
 * `keeping` says how the night's storage does where that can fail without a write failing: { kept, lost } (cloudflare/seal.js).
 * `nightFile` is where the night is kept across a restart, or none: in memory only
 * (docs/superpowers/specs/2026-09-29-restart-persistence-design.md). `saveEveryMs` is how often it is written,
 * when it changed.
 * `pushKeysFile` is where the relay's Web Push keys are kept, or none: made at start and kept in memory
 * (docs/superpowers/specs/2026-09-29-staff-push-design.md §2). `pushAllowed` is for tests: the check a push
 * service's address must pass, in place of the push services' own hosts (§3), and `pushEveryMs` the window (§4).
 * `staffCheck` is for tests: what checks a passcode against its entry, in place of relay/staff.js's checkCode.
 * `appCsp` is which policy the phone app's pages carry: 'full' (APP_POLICY), the default, or 'framing-only'
 * (FRAMING_ONLY); the staff page carries its own either way, and anything else throws here.
 * `loadEveryMs` is how often the relay says its load (relay/load.js), while anyone is on it: 0, the default, says
 * nothing and starts no meter. `loadSay` is where a line goes, the log by default, and `loadMeter` is for tests: the
 * reader of the process, in place of relay/load.js's createMeter. `handlesMax` is the most handles all its rooms may hold
 * between them (HANDLES_MAX, in relay/room.js); a test sets it small.
 */
export function createRelay({ port = 0, host = '0.0.0.0', root, shows: showsFile, maxBands = 5_000, maxRooms = 5_000,
  clock = Date.now, pairCheckMs = PAIR_CHECK_MS, bandAloneMs = BAND_ALONE_MS, graceMs = GRACE_MS, nightTz,
  clientIpHeader, keeping = null, allClipsMax = ALL_CLIPS_MAX, clipEveryMs = CLIP_EVERY_MS, lightsEveryMs = 1000, pushSlack = PUSH_SLACK, pushClock = () => performance.now(), staffTokensMax = STAFF_TOKENS_MAX, staffTokensPerVenue = STAFF_TOKENS_PER_VENUE, staffCodes = process.env.STAFF_CODES, nightFile, saveEveryMs = 1000,
  pushKeysFile, pushAllowed = isPushService, pushEveryMs = PUSH_EVERY_MS, staffCheck = checkCode,
  loadEveryMs = 0, loadSay = (line) => console.log(line), loadMeter, appCsp = 'full', handlesMax = HANDLES_MAX, cardsMax = CARDS_MAX, peopleMax = PEOPLE_MAX } = {}) {
  const now = () => clock();
  // The handles every room of this relay holds are one budget (relay/room.js, handleLedger), so a venue of any size cannot
  // take the machine's memory with it: past it a handle is worked out each time, and is the same.
  const handles = handleLedger(handlesMax);
  // A value that is neither throws here, when the relay starts: a typo that quietly served the wrong policy to every phone
  // is worse than a machine that says why it will not run.
  if (appCsp !== 'full' && appCsp !== 'framing-only') {
    throw new TypeError("appCsp (APP_CSP) must be 'full' or 'framing-only', not " + JSON.stringify(appCsp));
  }
  const appPolicy = appCsp === 'full' ? APP_POLICY : FRAMING_ONLY;
  // A misspelt zone throws here, when the relay starts, not at its first sweep in the middle of the night.
  nightOf(now(), nightTz);
  // The venues with a staff page (docs/superpowers/specs/2026-09-28-staff-reports-design.md §2). A mistake in
  // STAFF_CODES throws here too.
  const staffEntries = readStaffCodes(staffCodes);
  // A venue's passcode entry as a sign-in records it, or null when the venue has no staff page
  // (docs/superpowers/specs/2026-09-29-staff-security-design.md §1).
  const printOf = (key) => (staffEntries.has(key) ? entryPrint(staffEntries.get(key)) : null);
  // The night's file, if it has one (docs/superpowers/specs/2026-09-29-restart-persistence-design.md §2).
  const store = nightFile ? openNight(nightFile) : null;
  // Tonight's clips, one file each in a folder beside it: night.json's are in night-clips/.
  const disk = store ? openClips(nightFile.replace(/\.json$/, '') + '-clips') : null;
  if (store && !disk) console.log('clips: in memory only (no folder beside the night file)');
  /** A room's clips: kept on disk as they come, and taken off it as they go, whichever way they go. */
  class Clips extends Map {
    set(ref, c) { super.set(ref, c); disk?.write(ref, c.buf); return this; }
    delete(ref) { const had = super.delete(ref); if (had) disk?.remove(ref); return had; }
  }
  const startedAt = now();
  let unread = false;    // there was a night file for tonight, or something in its place, and it could not be read
  const saved = readNight();
  const here = fileURLToPath(new URL('..', import.meta.url));
  const dist = root ?? join(here, 'dist');
  // The build this relay serves, by the name of each page's script: told to a page as it comes, which may be an older one
  // left open through an update. None without a build.
  const buildOf = (page, name) => {
    try { return new RegExp('/assets/(' + name + '-[\\w-]+\\.js)').exec(readFileSync(join(dist, page), 'utf8'))?.[1] ?? null; } catch { return null; }
  };
  const builds = { app: buildOf('index.html', 'main'), staff: buildOf('staff.html', 'staff') };
  // The file SHOWS names (fly.toml points it at the volume) when it holds a usable show, else the list that ships with
  // the relay: a bad file is said in the log and never leaves the relay with none (docs/show-night.md).
  const shows = chooseShows(showsFile ?? process.env.SHOWS, join(here, 'relay', 'shows.json'));
  // A quiz's answers stay here: the list phones are given never carries one (docs/superpowers/specs/2026-10-13-lets-guess-design.md §1).
  const listed = (s) => withoutHouse(withoutQuiz(s));
  const showsJson = JSON.stringify(shows.map(listed));
  // The venue list as phones are given it: a venue whose staff moved tonight's times lists them as moved.
  const showsNow = () => {
    let moved = false;
    const list = shows.map((s) => {
      const t = rooms.get(s.id)?.room.times();
      if (!t) return listed(s);
      moved = true;
      const { at: _, ...five } = t;
      return { ...listed(s), ...five };
    });
    // Then the rooms the people at unlisted gigs made tonight, but not one two of them said is not a real venue.
    const cards = [...rooms.values()]
      .map((r) => [r.key, r.room.card()])
      .filter(([, c]) => c && !c.hidden)
      .map(([id, { hidden: _, ...c }]) => ({ id, ...c }));
    if (!moved && !cards.length) return showsJson;
    return JSON.stringify([...list, ...cards]);
  };
  /**
   * What the poster shows of one venue: its name, its act and tonight's times, and how many people play there
   * tonight. Nothing a person said, and never the quiz. Null for a venue nobody lists.
   */
  const posterOf = (id) => {
    const s = JSON.parse(showsNow()).find((x) => x.id === id);
    if (!s) return null;
    const out = { id: s.id };
    for (const k of ['act', 'venue', 'doors', 'support', 'break', 'headline', 'end']) if (typeof s[k] === 'string') out[k] = s[k];
    const room = rooms.get(id)?.room;
    // A few is said as a few, as everywhere: on a wall, a small number points at people.
    const n = room?.size() ?? 0;
    if (n > 0 && n < FEW) out.few = true; else out.here = n;
    out.cards = INTENTS.filter((c) => !room?.closed()?.cards.includes(c) && (c !== 'guess' || (room ? room.hasQuiz() : quizFor(id))));
    const notice = room?.notice();
    if (notice) out.notice = notice;   // what every phone here already shows
    const info = room?.info() ?? [];
    if (info.length) out.info = info;
    const waits = room?.waits() ?? [];
    if (waits.length) out.waits = waits;
    if (room?.paused()) out.paused = true;
    if (staffEntries.has(id)) out.team = true;   // somebody reads its reports: the help sheet is only for such a venue
    return out;
  };
  // Venue cards made from each address tonight (spec §1). In memory: a restart starts the count again; the cap of
  // cardsMax is counted from the rooms, so it holds across one.
  const cardsFrom = new Map();
  let cardsNight = null;
  const listedIds = new Set(shows.map((s) => s.id));
  const cardsTonight = () => { let n = 0; for (const r of rooms.values()) if (r.room.card()) n += 1; return n; };
  // key -> { room, sockets:Set, clips:Map(ref -> {mime, buf, by, slot, at}), left:Map(id -> timer),
  //          heard:Map(id -> when a phone of theirs last spoke), staff:Set of signed-in staff sockets }
  const rooms = new Map();
  let closing = false;
  // Each viewer's own address for a clip: its ref and a ticket only this relay can make, for that clip and that
  // viewer. It opens the clip only while their view shows it (serveClip), so a blocked person's old address stops.
  const clipKey = randomBytes(32);
  const ticketFor = (ref, id) => createHmac('sha256', clipKey).update(ref + ':' + id).digest('hex').slice(0, 32);
  const addressed = (ref, id) => (ref ? ref + '.' + ticketFor(ref, id) : ref);
  // Wrong pairing codes by address, so four letters cannot be walked: 23^4 is
  // 279,841 codes, and one unthrottled socket walked them in fifteen seconds.
  const tries = new Map();   // address -> [times of wrong codes]
  // Reports sent, by person and by network, over the last hour: a flood must not fill a venue's staff list or keep
  // its devices buzzing (docs/superpowers/specs/2026-09-29-staff-security-design.md §3).
  const reportsBy = rolling({ ms: REPORT_WINDOW_MS, max: PERSON_REPORTS });
  const reportsFrom = rolling({ ms: REPORT_WINDOW_MS, max: ADDRESS_REPORTS });
  // Asks for help are counted on their own: no number of reports or questions from a venue's one network shuts them out.
  const helpsBy = rolling({ ms: REPORT_WINDOW_MS, max: PERSON_REPORTS });
  const helpsFrom = rolling({ ms: REPORT_WINDOW_MS, max: ADDRESS_REPORTS });
  // Staff signed in with a right passcode tonight: a token's hash -> { key, night, entry, push? }. Good until the
  // venue's 06:00, and only while the venue's passcode entry is the one it was made under: `entry` is its print
  // (§1), and STAFF_CODES is read once, at start, so nothing in memory is under another.
  const tokens = new Map();
  let checking = 0;   // passcode checks running now (§2)
  // Staff see a reported person as a tag: the same at one venue all night, and nothing like any handle a phone
  // is shown. A night carried across a restart keeps its key, and so its tags.
  const staffKey = saved ? Buffer.from(saved.staffKey, 'hex') : randomBytes(32);
  const tagOf = (key, id) => 'P-' + createHmac('sha256', staffKey).update(key + '|' + id).digest('hex').slice(0, 6).toUpperCase();
  // Staff devices' notifications are signed with the relay's own keys, kept in pushKeysFile across restarts
  // (docs/superpowers/specs/2026-09-29-staff-push-design.md §2).
  const pusher = createPusher({ keys: loadKeys(pushKeysFile), now, allowed: pushAllowed });

  // A moment as the venue's own clock reads it, "20:45": every band's show asks, so each minute is worked out once.
  const clock24 = new Intl.DateTimeFormat('en-GB', { timeZone: nightTz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const clockSaid = new Map();
  const clockOf = (ms) => {
    const minute = Math.floor(ms / 60_000);
    if (!clockSaid.has(minute)) {
      if (clockSaid.size > 500) clockSaid.clear();
      clockSaid.set(minute, clock24.format(ms));
    }
    return clockSaid.get(minute);
  };

  /** The quiet corners a venue's show suggests, or the relay's own. */
  function spotsFor(key) {
    const show = shows.find((s) => s.id === key);
    return Array.isArray(show?.spots) && show.spots.length ? show.spots.map(String) : SPOTS;
  }

  /** Tonight's LET'S GUESS questions for a venue, with their answers, or null for a show with none. */
  function quizFor(key) {
    return shows.find((s) => s.id === key)?.quiz ?? null;
  }

  /** What a kept ref holds, for the room's views: 'photo' or 'clip'. */
  const clipKindOf = (key, ref) => (rooms.get(key)?.clips.get(ref)?.mime === 'image/jpeg' ? 'photo' : 'clip');

  /** On a seated night, the next moment people there can leave their row, by tonight's own times; else null. */
  function gapAt(key) {
    const r = rooms.get(key);
    const to = r ? minsToGap(r.room.times() ?? r.room.card() ?? shows.find((x) => x.id === key), clockOf(now())) : null;
    return to === null ? null : (Math.floor(now() / 60_000) + to) * 60_000;
  }

  // What a room's handles are made from: of this relay's lasting keys, the venue and the night. So a relay that lost the night
  // makes the same handles again, and a phone that says once more whom it blocked still means the same person.
  const saltFor = (key) => pusher.nameFor('room|' + key + '|' + nightOf(now(), nightTz));

  function roomFor(key) {
    if (!rooms.has(key)) {
      if (rooms.size >= maxRooms) {
        for (const r of [...rooms.values()]) gcRoom(r);   // reclaim venues nobody is in
        if (rooms.size >= maxRooms) return null;          // every venue is genuinely in use
      }
      // sound, beat: each person's switches, as their phone last said them. Leaving forgets them; the grace does not.
      // The room reads the relay's clock: a wave's number is the time it was made, so it only goes up.
      rooms.set(key, { key, room: createRoom({ salt: saltFor(key), spots: spotsFor(key), gapAt: () => gapAt(key), house: houseOf(shows.find((s) => s.id === key)), quiz: quizFor(key), clipKind: (ref) => clipKindOf(key, ref), now, ledger: handles }), sockets: new Set(), clips: new Clips(), left: new Map(), heard: new Map(), sound: new Map(), beat: new Map(), calm: new Map(), dimmer: new Map(), slow: new Map(), tells: new Map(), staff: new Set() });
    }
    return rooms.get(key);
  }

  let worked = 0;   // ms of views worked out so far, by VIEW_COST_MS
  const costNow = pushClock ?? (() => worked);
  /**
   * Every change in a room ends here. Working out a view is a pass over the room for each of its phones, so
   * one push per change let one socket's burst of changes stall the whole relay. Now a room's views go out
   * at most every PUSH_GAP_MS, on the real clock, and the push that goes carries every change before it.
   * The pass grows with the square of a room's people, so a room that is slow to push waits longer: pushSlack times what
   * its pushes have lately cost (the last one and the average before it each count half), up to PUSH_GAP_MAX_MS. A crowd's
   * views then come later and the relay keeps time for pings, joins and pairings, which a fixed gap let the pushes take.
   */
  function push(r) {
    if (r.due || closing) return;
    const gap = Math.min(PUSH_GAP_MAX_MS, Math.max(PUSH_GAP_MS, (r.pushCost ?? 0) * pushSlack));
    r.due = setTimeout(() => {
      r.due = null;
      r.pushedAt = Date.now();
      if (closing) return;
      const began = costNow();
      safely('push', () => pushNow(r));
      const spent = costNow() - began;
      r.pushCost = r.pushCost === undefined ? spent : (r.pushCost + spent) / 2;
    }, Math.max(0, (r.pushedAt ?? 0) + gap - Date.now()));
  }

  /**
   * Work nobody's message asked for: a timer's, or one person's share of it. If it throws, that piece is lost and the relay
   * goes on for everyone else, where an error in a timer would end it. Said in the log once a minute for each kind of work,
   * with where it happened and nothing of whose it was.
   */
  const lastFailed = new Map();
  function safely(what, work) {
    try { return work(); } catch (e) {
      const t = Date.now();
      if (t - (lastFailed.get(what) ?? -Infinity) >= 60_000) {
        lastFailed.set(what, t);
        const at = /[\w.-]+\.js:\d+/.exec(String(e?.stack ?? ''))?.[0];
        console.log('timer: ' + what + ' threw (' + (e?.code || e?.name || 'unknown') + (at ? ' at ' + at : '') + ')');
      }
      return undefined;
    }
  }

  /** Looked up once for a whole push: the room's board, and this room's wristbands by person, worn or being paired. */
  function lookUp(r) {
    const board = r.room.board();
    const worn = new Map();
    const pairing = new Map();
    const here = [];
    for (const b of bands.values()) {
      if (b.key === r.key && b.person && !worn.has(b.person)) worn.set(b.person, b);
      if (b.pending?.key === r.key && !pairing.has(b.pending.person)) pairing.set(b.pending.person, b);
      if (b.key === r.key || b.pending?.key === r.key) here.push(b);
    }
    return { board, worn, pairing, here };
  }

  /**
   * One phone's view, sent if it is not what that phone has. A phone that says it is not being looked at is caught up every
   * POCKET_MS at most: at a show most are in a pocket, and working out a view for each of them on every push is what fills
   * the machine. It is caught up at once when it is looked at again, and never kept waiting for a pairing's YES.
   */
  function viewTo(r, ws, { board, worn, pairing }, evenIfAway = false) {
    if (ws.seen === false && !evenIfAway && !pairing.has(ws.me) && Date.now() - (ws.viewedAt ?? -Infinity) < POCKET_MS) {
      ws.behind = true;
      later(r);
      return;
    }
    ws.behind = false;
    ws.viewedAt = Date.now();
    worked += r.room.size() * VIEW_COST_MS;
    const view = r.room.viewFor(ws.me, board);
    if (!view) return;
    const b = worn.get(ws.me) ?? null;
    // Its own field: me.band is where in the room they are.
    view.me.wristband = b ? { battery: b.battery, live: !!b.ws, off: !b.ws && !!b.off, ...(r.room.bandsBack() ? { back: r.room.bandsBack() } : {}) } : null;
    // A pairing waiting for YES belongs to the person, not the socket: every phone of theirs is asked.
    view.me.check = pairing.get(ws.me)?.pending.number ?? null;
    view.me.clip = addressed(view.me.clip, ws.me);
    // Whether a report here reaches anyone: only a venue with a staff page has a team to read it.
    view.team = staffEntries.has(r.key);
    // Said only to someone who has asked for help and is waiting: nobody on the team would hear of it just now.
    if (awayFor(r, view)) view.teamAway = true;
    for (const c of view.floor) c.ref = addressed(c.ref, ws.me);
    if (ws.parts) {
      const held = heldOf(view);
      const text = ws.held ? partFrame(ws.held, held) : JSON.stringify({ t: 'view', view });
      ws.held = held;
      if (text) ws.send(text);
      return;
    }
    const text = JSON.stringify({ t: 'view', view });
    if (text !== ws.lastView) { ws.lastView = text; ws.send(text); }
  }

  /** What waits for the pockets: once, POCKET_MS from the first thing that had to. */
  function later(r) {
    r.late ??= setTimeout(() => { r.late = null; safely('catch up', () => catchUp(r)); }, POCKET_MS);
  }

  /** The phones held back in a pocket, or one of them that is being looked at again, get what they missed. */
  function catchUp(r, only = null) {
    if (closing) return;
    const those = [...r.sockets].filter((ws) => ws.behind && (!only || ws === only));
    const calls = !only && r.callsDue;
    if (!those.length && !calls) return;
    const found = lookUp(r);
    for (const ws of those) safely('view', () => viewTo(r, ws, found, true));
    if (calls) callAsleep(r, found.board);
  }

  function pushNow(r) {
    const found = lookUp(r);
    const { board, here } = found;
    for (const ws of r.sockets) safely('view', () => viewTo(r, ws, found));
    for (const b of here) safely('band', () => showBand(b, clock(), b.key === r.key ? board : undefined));
    // Sleeping phones are looked over as often as pocketed ones: each is a view of its own to work out.
    if (r.tells.size && Date.now() - (r.calledAt ?? -Infinity) >= POCKET_MS) callAsleep(r, board);
    else if (r.tells.size) { r.callsDue = true; later(r); }
    reportsTo(r);
    saidTo(r);
  }

  /** The venue's reports, to its signed-in staff sockets that do not have this list yet. */
  function reportsTo(r, sockets = r.staff) {
    if (!sockets.size) return;
    const text = JSON.stringify({ t: 'reports', reports: r.room.staffReports((id) => tagOf(r.key, id)) });
    for (const ws of sockets) if (text !== ws.lastReports) { ws.lastReports = text; ws.send(text); }
  }

  // ---------- the grace, and leaving (rule 2) ----------
  // One grace for every trigger: a person whose last phone socket closed with
  // no live wristband, or whose wristband closed with no phone. A live
  // wristband holds its person without a phone — for BAND_ALONE_MS since a
  // phone of theirs was last heard, or until 06:00 (expire()).

  /**
   * The people here who asked to be told while their phone sleeps: each is sent one word of what is new, by their
   * browser's push service, unless the app is on their screen or a wristband on their wrist says it already. A service
   * that has let the device go ends it, and so does the night.
   */
  const ended = new Set();   // addresses a push service has let go, by endpoint: in memory only, the newest ENDED_MAX
  function callAsleep(r, board) {
    r.calledAt = Date.now();
    r.callsDue = false;
    for (const [me, tell] of r.tells) safely('call', () => {
      const view = tell.sub && r.room.has(me) ? r.room.viewFor(me, board, { lists: false }) : null;
      if (view && awayFor(r, view)) view.teamAway = true;
      if (!view) return;
      const looking = !!bandOf(r.key, me)?.ws || [...r.sockets].some((s) => s.me === me && s.seen);
      const times = view.times ?? r.room.card() ?? shows.find((s) => s.id === r.key);
      const kind = callFor(tell, { view, waves: r.room.wavesAt(me, board), now: now(), looking, playing: headlineOn(times, clockOf(now())) });
      if (!kind) return;
      const sub = tell.sub;
      pusher.send(sub, { call: kind, lang: tell.lang }, placeOf(kind)).then((status) => {
        if (![404, 410, 403, 'refused'].includes(status) || tell.sub !== sub) return;
        r.tells.delete(me);
        // Its phone has to hear it, or its settings go on saying that notifications are on. Asleep, it hears when it next
        // offers the same address.
        ended.add(sub.endpoint);
        if (ended.size > ENDED_MAX) ended.delete(ended.values().next().value);
        toPerson(r, me, { t: 'tell', on: false, again: true });
      });
    });
  }

  function startGrace(r, me) {
    stopGrace(r, me);
    // A relay that is shutting down starts no grace period: close() has
    // already cleared them, and a new one would hold the process open.
    if (closing || !r.room.has(me)) return;
    r.left.set(me, setTimeout(() => { r.left.delete(me); safely('leaving', () => leaveRoom(r, me)); }, r.tells.has(me) ? Math.max(graceMs, ASLEEP_MS) : graceMs));
  }

  function stopGrace(r, me) {
    clearTimeout(r.left.get(me));
    r.left.delete(me);
  }

  function leaveRoom(r, me) {
    r.tells.delete(me);   // out of the room, there is nothing to tell them; their phone says it again if it comes back
    r.room.leave(me);
    push(r);
    gcRoom(r);
  }

  const toPerson = (r, me, m) => { for (const s of r.sockets) if (s.me === me) s.send(JSON.stringify(m)); };
  const phoneOf = (r, me) => [...r.sockets].some((s) => s.me === me);

  // ---------- wristbands ----------
  // A wristband makes a key at every boot, and its id is the key's hash; every
  // hello proves the id with the key. It is not in a room until a phone pairs
  // it: it shows four letters, the phone types them, the wristband shows a
  // number and the phone confirms it. Then the relay gives both a secret, and
  // a paired wristband is only ever reached with it. From then on it shows what
  // its person is doing; its face button can make them invisible, and its side
  // button can change their card (setFromBand).

  const bands = new Map();   // id -> { id, ws, battery, code, key, person, testUntil, lastShow }
  const codes = new Map();   // code -> band id, while it waits to be typed
  const gone = new Map();    // id -> when: paired records and placeholders forgotten tonight

  const bandOf = (key, person) => [...bands.values()].find((b) => b.key === key && b.person === person) || null;
  const pendingOf = (key, person) => [...bands.values()].find((b) => b.pending?.key === key && b.pending.person === person) || null;
  const clampBattery = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

  const makeBand = (id, ws) => ({ id, ws, battery: null, code: null, key: null, person: null,
    testUntil: 0, lastShow: null, everWs: !!ws, goneAt: 0, claimedAt: now(), old: false,
    secretHash: null, pending: null,  // secretHash: of the secret given at YES; pending: { key, person, number, until } while a pairing waits for YES
    waiting: false,     // after a relay restart: said hello with a secret, and waits for its owner
    waitingAt: 0,
    quiet: false,       // a hold with nobody in a room to hide, kept until they are
    setAt: 0,           // when this wristband last changed its person (rule 1)
    waveAt: 0,          // when it last waved back, landed or not
    foundTry: 0,        // when it last said found, landed or not
    clinkTry: 0,        // when it last said it clinked, kept or not
    clink: null,        // its last kept clink, { match, at }, until the other band says one back
  });

  // How long a record has been dead weight: a live wristband is never that, a
  // real paired band whose wristband has connected at least once is kept, and
  // everything else — an unclaimed band that dropped, a claim no wristband ever
  // answered — is measured from when it went quiet.
  function bandIdle(b, now) {
    if (b.ws) return -1;
    if (!b.person) return now - (b.goneAt || b.claimedAt || now);
    if (!b.everWs) return now - (b.claimedAt || now);
    return -1;
  }
  // Make room for one more band by dropping the deadest one; never a live one.
  function evictBand(now) {
    let worst = null, worstIdle = -1;
    for (const b of bands.values()) { const idle = bandIdle(b, now); if (idle > worstIdle) { worst = b; worstIdle = idle; } }
    if (!worst || worstIdle < 0) return false;
    codes.delete(worst.code);
    bands.delete(worst.id);
    return true;
  }

  function showBand(b, now = clock(), board = undefined) {
    if (!b.ws) return;
    const r = b.key ? rooms.get(b.key) : null;
    const view = r?.room.viewFor(b.person, board, { lists: false }) ?? null;
    if (view && awayFor(r, view)) view.teamAway = true;
    const sound = r?.sound.get(b.person) ?? null;
    const beat = r?.beat.get(b.person) ?? null;
    const calm = r?.calm.get(b.person) ?? null;
    const slow = r?.slow.get(b.person) ?? null;
    const dimmer = r?.dimmer.get(b.person) ?? false;
    const waves = view ? r.room.wavesAt(b.person, board) : [];
    const { next = '', news = 0 } = view ? bandNext({ view, times: view.times ?? r.room.card() ?? shows.find((s) => s.id === b.key), clockOf, now, back: r.room.bandsBack(), battery: b.battery }) : {};
    // A band keeps a switch it is not told of, so one that was hushed is told all of them from then on.
    if (view?.quietSet) b.hushed = true;
    const own = view?.quietSet && !(view.notice?.loud && now - view.notice.at < LOUD_MS) ? HUSHED : b.hushed ? { sound: sound ?? true, beat: beat ?? true, calm: calm ?? false, dimmer } : { sound, beat, calm, dimmer };
    const text = JSON.stringify({ t: 'show', show: bandShow({ view, battery: b.battery, code: b.code, check: b.pending?.number ?? null, waiting: b.waiting, testUntil: b.testUntil, slow, ...own, waves, next, news, team: staffEntries.has(b.key), now }) });
    // The venue's time goes with a show and never makes one: the band counts on from it.
    if (text !== b.lastShow) { b.lastShow = text; b.ws.send(view ? text.slice(0, -2) + ',"clock":' + minuteOf(clockOf(now)) + '}}' : text); }
  }

  /** Nobody's, and nobody is pairing it: fresh letters while it is worn; forgotten when it is not. */
  function freshLetters(b) {
    codes.delete(b.code);
    Object.assign(b, { code: null, key: null, person: null, secretHash: null, pending: null, waiting: false, quiet: false });
    if (b.ws) {
      b.code = newCode(new Set(codes.keys()));
      codes.set(b.code, b.id);
    } else {
      // Nobody is wearing it. If it comes back, it comes back new.
      bands.delete(b.id);
    }
  }

  function unpairBand(b) {
    const r = b.key ? rooms.get(b.key) : null;
    freshLetters(b);
    if (r) push(r);
    showBand(b);
  }

  /** A pairing that did not end in YES. `why` is told to the person's phones: 'timeout', or null when they said NO themselves. */
  function dropPending(b, why) {
    const r = rooms.get(b.pending.key);
    const person = b.pending.person;
    freshLetters(b);
    if (r && why) toPerson(r, person, { t: 'check', ok: false, why });
    if (r) push(r);
    showBand(b);
  }

  function forget(id, at) {
    gone.set(id, at);
    if (gone.size > maxBands) gone.delete(gone.keys().next().value);
  }

  /** NOT NOW from the wrist. With nobody in a room to hide, it is kept until they are. */
  function holdOn(b) {
    const room = b.key ? rooms.get(b.key)?.room : null;
    if (b.person && room?.has(b.person)) room.setInvisible(b.person, true, 'band');
    else if (b.person || b.waiting) b.quiet = true;
  }

  /** Rule 1: the wristband may say `set`. Returns whether anything changed. */
  function setFromBand(ws, b, m) {
    // Dropped whole, before anything is touched, unless it is exactly a set.
    if (!('intent' in m) || !(m.intent === null || INTENTS.includes(m.intent)) || !Number.isInteger(m.basis)) return false;
    const refuse = (why) => { ws.send(JSON.stringify({ t: 'set', ok: false, why })); return false; };
    if (!b.person) return refuse('unpaired');
    const room = rooms.get(b.key)?.room;
    if (!room?.has(b.person)) return refuse('no room');
    if (m.basis !== room.revOf(b.person)) return refuse('changed');
    // A card the venue closed tonight. A band reads any no but `changed` as NOT SENT.
    if (m.intent && room.isClosed(m.intent)) return refuse('closed');
    if (room.isBenched(b.person)) return refuse('closed');   // taken off the app tonight by the venue's staff
    if (now() - b.setAt < SET_GAP_MS) return refuse('too fast');
    b.setAt = now();
    room.setInvisible(b.person, false, 'band');
    room.arm(b.person, m.intent, 'band');
    return true;
  }

  /**
   * A wave back from the wrist, to the newest who waved at its person
   * (docs/superpowers/specs/2026-09-25-wrist-waves-design.md §3). The relay
   * answers ok, or no and why; a refused wave changes nothing and tells
   * nobody else. Returns whether it landed.
   */
  function waveFromBand(ws, b, m) {
    // Dropped whole, unanswered and unstamped, unless it is exactly a wave.
    if (typeof m.ref !== 'string' || !/^[a-f0-9]{10}$/.test(m.ref) || !Number.isInteger(m.basis)) return false;
    const answer = (why) => { ws.send(JSON.stringify(why ? { t: 'wave', ok: false, why } : { t: 'wave', ok: true })); return !why; };
    // Stamped before anything is looked up, refused or not: finding a handle is a pass over the room.
    if (now() - b.waveAt < WAVE_GAP_MS) return answer('too fast');
    b.waveAt = now();
    if (!b.person) return answer('unpaired');
    const room = rooms.get(b.key)?.room;
    if (!room?.has(b.person)) return answer('no room');
    if (m.basis !== room.revOf(b.person) || room.armedOf(b.person) !== 'hi') return answer('changed');
    // Not someone who waved at its person, or no longer someone it may wave at. A block must read exactly as
    // leaving (promise 4). A band never starts a wave: with none to answer, nothing is recorded.
    if (!room.wavedAtYou(b.person, m.ref) || room.wave(b.person, m.ref) === false) return answer('gone');
    return answer(null);
  }

  /**
   * We found each other, said on the wrist's meeting face
   * (docs/superpowers/specs/2026-09-26-wrist-found-design.md §2): for its
   * person's meeting with that number, its number showing (meetingOpen) and not yet found by
   * both. The relay answers ok, or no and why; a refused one changes nothing
   * and tells nobody. Returns whether it landed.
   */
  function foundFromBand(ws, b, m) {
    // Dropped whole, unanswered and unstamped, unless it is exactly a found: a meeting's number is two digits.
    if (typeof m.number !== 'string' || !/^[1-9][0-9]$/.test(m.number)) return false;
    const answer = (why) => { ws.send(JSON.stringify(why ? { t: 'found', ok: false, why } : { t: 'found', ok: true })); return !why; };
    // Stamped before anything is looked up, refused or not: finding the meeting is a view of the person.
    if (now() - b.foundTry < FOUND_GAP_MS) return answer('too fast');
    b.foundTry = now();
    if (!b.person) return answer('unpaired');
    const room = rooms.get(b.key)?.room;
    if (!room?.has(b.person)) return answer('no room');
    // The meeting its face shows: the newest with that number. Over, found by both, or blocked, it is gone.
    const meeting = room.viewFor(b.person).matches
      .filter((x) => String(x.number) === m.number && meetingOpen(x, now()))
      .sort((x, y) => y.at - x.at)[0];
    if (!meeting || !room.found(b.person, meeting.id)) return answer('gone');
    return answer(null);
  }

  /**
   * LET'S FINISH from the wrist: ask by the meeting's number (SIDE's FINISH), or answer an ask with yes or no (the
   * FINISH? face). The meeting is the newest of theirs with that number not yet finished; the room decides the rest,
   * rations included, and the band is told whether it took.
   */
  function finishFromBand(ws, b, m) {
    const answer = (ok) => { ws.send(JSON.stringify({ t: 'finish', ok })); return ok; };
    const room = b.person ? rooms.get(b.key)?.room : null;
    // The answer to a friend's `ok?`, on the same face: yes is all good, no is come and find me.
    if (m.number === OK_NUMBER && (m.say === 'yes' || m.say === 'no')) return answer(!!room?.has(b.person) && room.duoWord(b.person, m.say === 'yes' ? 'good' : 'come'));
    if (typeof m.number !== 'string' || !/^[1-9][0-9]$/.test(m.number) || !['ask', 'yes', 'no'].includes(m.say)) return answer(false);
    if (!room?.has(b.person)) return answer(false);
    const meeting = room.viewFor(b.person).matches
      .filter((x) => String(x.number) === m.number && !x.finishedAt)
      .sort((x, y) => y.at - x.at)[0];
    return answer(!!meeting && room.finish(b.person, meeting.id, m.say));
  }

  /** COMING or HERE from the wrist, held to say yes: whoever they are meeting is told, as by ON MY WAY and I'M AT THE SPOT on the phone. */
  function wayFromBand(ws, b, m) {
    const room = b.person ? rooms.get(b.key)?.room : null;
    const meeting = room?.has(b.person) && typeof m.number === 'string'
      ? room.viewFor(b.person).matches.filter((x) => String(x.number) === m.number && !x.finishedAt).sort((x, y) => y.at - x.at)[0] : null;
    const ok = !!meeting && (m.here === true ? !!meeting.iAmThere || room.there(b.person, meeting.id) : !!meeting.iAmOnWay || room.onWay(b.person, meeting.id));
    ws.send(JSON.stringify({ t: 'way', ok }));
    return ok;
  }

  /** HELP from the wrist, held to say yes: the venue's team is asked to come, as from the phone and under its limits. */
  function helpFromBand(ws, b) {
    const r = b.person && staffEntries.has(b.key) ? rooms.get(b.key) : null;
    const ok = !!r?.room.has(b.person) && (r.room.askedAgain(b.person) || takeReport(r, b.person, ws.addr, { help: true, low: r.room.asksLow(b.person) }));
    ws.send(JSON.stringify({ t: 'help', ok }));
    return ok;
  }

  /** Why a report was not taken, for the phone to say: nobody is behind what it named, or too many came. */
  const takenWhy = (r, me, m) => (m.handle && !r.room.knows(me, m.handle) ? 'report about nobody' : 'report refused');

  /** The name a phone gave what it sent, or null. */
  const nameOf = (m) => (typeof m.once === 'string' && m.once.length <= 24 ? m.once : null);
  /** Under each person's own id, so that nobody's many names push out another's. False for one that is here already. */
  function remember(r, me, name) {
    r.once ??= new Map();
    if (!r.once.has(me)) r.once.set(me, new Set());
    const names = r.once.get(me);
    if (names.has(name)) return false;
    names.add(name);
    if (names.size > ONCE_KEPT) names.delete(names.values().next().value);
    return true;
  }
  /** What a phone has let go of comes to nothing, if an old line of its own brings it after this (app/lib/net.js). */
  const letGo = (r, me, but) => { if (Array.isArray(but)) for (const name of but.slice(0, 8)) if (typeof name === 'string' && name.length <= 24) remember(r, me, name); };

  /**
   * One report, or one ask for help, from a person: ten an hour each and sixty a network, of either. Both count every one sent, so
   * one who keeps sending stays refused; a refused one is neither kept, logged nor pushed. False when refused, or when nobody can be found under its handle.
   */
  function takeReport(r, me, addr, m) {
    const at = now();
    const person = (m.help === true ? helpsBy : reportsBy).take(r.key + '|' + me, at);
    const network = (m.help === true ? helpsFrom : reportsFrom).take(addr, at);
    if (!person || !network) return false;
    // To the venue's staff page, with the push that follows, and to its staff devices' notifications. The log says
    // one came and nothing it says: logs are kept.
    if (!r.room.report(me, m.handle || null, m.why, { help: m.help === true, kind: m.kind, quote: m.quote === true, low: m.low === true, name: nameOf(m) })) return false;
    console.log('REPORT', plain(r.key), r.room.reports().at(-1).id);
    if (m.help === true) save();   // written down before anybody is told: a stop before the next saving would forget somebody who waits
    alertStaff(r.key, m.help === true);
    r.unheard = heardByNobody(r);   // their phone's next view says it, with the ask
    return true;
  }

  /**
   * We clinked wrists, said on the meeting face (wrist-motion, a test branch):
   * the band felt a knock as another band said it felt one, and names that
   * band by its air. Only the band paired to the other person in that meeting
   * counts, and one band's word finds nobody: both must say it of each other
   * within CLINK_PAIR_MS, and then both are found. The relay answers ok, or no
   * and why; a refused one is not kept. Returns whether it was kept.
   */
  function clinkFromBand(ws, b, m) {
    // Dropped whole, unanswered and unstamped, unless it is exactly a clink.
    if (typeof m.air !== 'string' || !AIR.test(m.air) || typeof m.number !== 'string' || !/^[1-9][0-9]$/.test(m.number)) return false;
    const answer = (why) => { ws.send(JSON.stringify(why ? { t: 'clink', ok: false, why } : { t: 'clink', ok: true })); return !why; };
    if (now() - b.clinkTry < CLINK_GAP_MS) return answer('too fast');
    b.clinkTry = now();
    if (!b.person) return answer('unpaired');
    const room = rooms.get(b.key)?.room;
    if (!room?.has(b.person)) return answer('no room');
    // In a meeting of three or four, every pair shares the number: the one whose other band is the band felt.
    const meetings = room.viewFor(b.person).matches
      .filter((x) => String(x.number) === m.number && meetingOpen(x, now()))
      .sort((x, y) => y.at - x.at);
    if (!meetings.length) return answer('gone');
    const bandIn = (x) => { const o = room.partnerIn(b.person, x.id); return o ? { other: o, band: bandOf(b.key, o) } : null; };
    const meeting = meetings.find((x) => bandIn(x)?.band?.air === m.air);
    if (!meeting) return answer('not them');
    const { other, band: theirs } = bandIn(meeting);
    b.clink = { match: meeting.id, at: now() };
    if (theirs.clink?.match === meeting.id && now() - theirs.clink.at <= CLINK_PAIR_MS) {
      room.found(b.person, meeting.id);
      room.found(other, meeting.id);
      b.clink = theirs.clink = null;
    }
    return answer(null);
  }

  /**
   * A check turned away on the wrist: its person held the face button on a
   * number they did not ask for, which someone who read the letters off the
   * wrist may be holding open. It lands only on the check the wrist shows —
   * a hold that arrives after YES, or names another number, changes nothing.
   */
  function refuseFromBand(b, m) {
    // Only the number its check shows, said as the wrist shows it: two digits, in a string.
    if (b.pending && m.number === String(b.pending.number)) dropPending(b, 'refused');
  }

  function handleBand(ws, m) {
    const b = bands.get(ws.band);
    // Only from the wristband's current socket: a set stuck in a replaced one must not land.
    if (!b || b.ws !== ws) return;
    // What it heard is for the room's next tick, which pushes what changed: nothing to push now.
    if (m.t === 'heard') { heardFromBand(b, m); return; }
    // Dropping the check shows the new letters and pushes the room of the phone that typed.
    if (m.t === 'refuse') { refuseFromBand(b, m); return; }
    if (m.t === 'battery') b.battery = clampBattery(m.level);
    // Held: NOT NOW, from the wrist. The phone follows.
    if (m.t === 'hold') holdOn(b);
    // Turned off on the wrist: its socket closes next, and the phone says OFF rather than out of reach.
    if (m.t === 'off') b.off = true;
    // Unpaired on the wrist (UNPAIR, then a SIDE hold to say yes): its person's phones are told, and it shows
    // new letters. A band that is nobody's has nothing to unpair.
    if (m.t === 'unpair') {
      if (!b.person) return;
      const r = rooms.get(b.key);
      if (r) toPerson(r, b.person, { t: 'unpaired', by: 'band' });
      unpairBand(b);
      return;
    }
    if (m.t === 'set' && !setFromBand(ws, b, m)) return;
    if (m.t === 'wave' && !waveFromBand(ws, b, m)) return;
    if (m.t === 'found' && !foundFromBand(ws, b, m)) return;
    if (m.t === 'clink' && !clinkFromBand(ws, b, m)) return;
    if (m.t === 'finish' && !finishFromBand(ws, b, m)) return;
    if (m.t === 'help' && !helpFromBand(ws, b)) return;
    if (m.t === 'way' && !wayFromBand(ws, b, m)) return;
    const r = b.key ? rooms.get(b.key) : null;
    if (r) push(r); else showBand(b);
  }

  /**
   * What a wristband heard of the others by radio (near spec §2): `ch`, its
   * Wi-Fi channel, and `near`, [air, rssi] pairs. From a band paired in a room,
   * at most every HEARD_GAP_MS, whole or not at all. An air counts only as the
   * air of exactly one band paired in the same room; the room itself ignores the
   * band's own person and anyone no longer in it. `marks`, when there, is the
   * markers it heard: [area, rssi] pairs, each area a key of MARKS and none twice
   * (markers spec §3).
   */
  function heardFromBand(b, m) {
    const r = b.person && b.key ? rooms.get(b.key) : null;
    if (!r?.room.has(b.person) || (b.heardAt !== undefined && now() - b.heardAt < HEARD_GAP_MS)) return;
    if (!Number.isInteger(m.ch) || m.ch < 1 || m.ch > 14 || !Array.isArray(m.near) || m.near.length > HEARD_MAX) return;
    const fits = (e) => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && AIR.test(e[0])
      && Number.isInteger(e[1]) && e[1] >= -100 && e[1] <= 0;
    if (!m.near.every(fits)) return;
    // Each area once: a fourth pair is always one too many, so every() stops by then.
    const areas = new Set();
    const marks = (e) => Array.isArray(e) && e.length === 2 && Object.hasOwn(MARKS, e[0]) && !areas.has(e[0])
      && areas.add(e[0]) && Number.isInteger(e[1]) && e[1] >= -100 && e[1] <= 0;
    if (m.marks !== undefined && !(Array.isArray(m.marks) && m.marks.every(marks))) return;
    b.heardAt = now();
    // A band has its room's key only while it is paired there.
    const here = [...bands.values()].filter((o) => o.key === b.key);
    const near = [];
    for (const [air, rssi] of m.near) {
      const who = here.filter((o) => o.air === air);
      if (who.length === 1) near.push({ id: who[0].person, rssi });
    }
    r.room.heard(b.person, { ch: m.ch, near, marks: (m.marks ?? []).map(([area, rssi]) => ({ area, rssi })) });
  }

  function refuseBand(ws) {
    ws.send(JSON.stringify({ t: 'error', why: 'bad band' }));
    ws.close(4001, 'bad band');
  }

  function hello(ws, m) {
    if (ws.r) { ws.send(JSON.stringify({ t: 'error', why: 'bad band' })); return; }
    const id = String(m.id || '');
    const v2 = m.v === 2;
    const key = String(m.key || '');
    // The key proves the id; a socket says hello once.
    const proven = v2 ? HEX32.test(id) && HEX32.test(key) && bandIdOf(key) === id : /^[a-f0-9]{16,64}$/.test(id);
    if (ws.band || !proven) { refuseBand(ws); return; }
    // Its radio, if it has one: twelve hex digits, or no hello at all.
    if (m.air !== undefined && !AIR.test(String(m.air))) { refuseBand(ws); return; }
    const secret = HEX32.test(String(m.secret || '')) ? String(m.secret) : null;
    const proof = secret && secretHashOf(secret);
    let b = bands.get(id);
    // A hello with no version never reaches a record made by one with, nor the other way round.
    if (b && b.old === v2) { refuseBand(ws); return; }
    // A paired record is only reached with its secret. The live socket is left alone.
    if (b?.person && b.everWs && proof !== b.secretHash) { refuseBand(ws); return; }
    if (b?.person && !b.everWs && proof !== b.secretHash) {
      // A phone was back first and holds a placeholder, but not with this wristband's secret.
      const r = rooms.get(b.key);
      if (r) toPerson(r, b.person, { t: 'claim', ok: false, why: 'gone' });
      bands.delete(id);
      b = null;
      if (r) push(r);
    }
    if (!b) {
      if (bands.size >= maxBands && !evictBand(now())) { ws.send(JSON.stringify({ t: 'error', why: 'too many wristbands' })); return; }
      b = makeBand(id, ws);
      b.old = !v2;
      // A secret the relay does not know: it restarted, and this wristband waits for its owner.
      if (secret) Object.assign(b, { waiting: true, secretHash: proof, waitingAt: now() });
      bands.set(id, b);
    }
    // Replaced, not cut off: it may still be closing, and its frames are dropped from here on.
    if (b.ws && b.ws !== ws) b.ws.close(4000, 'replaced');
    b.ws = ws;
    b.everWs = true;
    b.off = false;  // back on: its power button turned it on
    b.lastShow = null;
    b.air = m.air === undefined ? null : String(m.air);
    ws.band = id;
    if (m.battery !== undefined) b.battery = clampBattery(m.battery);
    if (!b.person && !b.code && !b.pending && !b.waiting) freshLetters(b);
    const r = b.key ? rooms.get(b.key) : null;
    if (r) stopGrace(r, b.person);
    if (m.quiet === true) holdOn(b);
    if (r) push(r); else showBand(b);
  }

  function checkNumber() {
    // Two digits, like a meeting number, and not one another pairing is showing.
    const taken = new Set([...bands.values()].filter((b) => b.pending).map((b) => b.pending.number));
    let n = 10 + randomInt(90);
    for (let i = 0; i < 90 && taken.has(n); i += 1) n = n === 99 ? 10 : n + 1;
    return n;
  }

  /** By the four letters. Nothing pairs yet: the wristband that was reached shows a number, and the phone is asked. */
  function pairByCode(ws, r, me, m) {
    const error = (why) => ws.send(JSON.stringify({ t: 'error', why }));
    if (tooMany(ws)) { error('too many tries'); return; }
    attempt(ws);   // every attempt counts, right or wrong
    const b = bands.get(codes.get(cleanCode(m.code)));
    if (!b) { error('no such wristband'); return; }
    if (b.old) { error('old firmware'); return; }
    if (b.pending) { error('busy'); return; }
    const mine = pendingOf(r.key, me);
    if (mine) dropPending(mine, null);   // one pending per person: the newest letters win
    b.pending = { key: r.key, person: me, number: checkNumber(), until: now() + pairCheckMs };
    showBand(b);
  }

  function confirm(r, me, m) {
    const b = pendingOf(r.key, me);
    if (!b) return;
    if (m.yes !== true) { dropPending(b, null); return; }
    if (!b.ws) { dropPending(b, 'timeout'); return; }   // nothing on the wrist to give a secret to
    const old = bandOf(r.key, me);
    if (old) unpairBand(old);
    codes.delete(b.code);
    const secret = randomBytes(16).toString('hex');
    Object.assign(b, { pending: null, code: null, key: r.key, person: me, secretHash: secretHashOf(secret) });
    // Paired: it flashes white once, so the right wrist knows it was the one.
    b.testUntil = now() + 900;
    // The secret itself goes out once, to the wrist and to the phone; the relay keeps its hash.
    b.ws.send(JSON.stringify({ t: 'paired', secret }));
    toPerson(r, me, { t: 'paired', band: b.id, secret });
  }

  /** After a reconnect, by the id and the secret this phone was given. */
  function claim(ws, r, me, m) {
    const id = String(m.band || '');
    const secret = String(m.secret || '');
    const answer = (x) => ws.send(JSON.stringify({ t: 'claim', ...x }));
    const b = bands.get(id);
    const proven = HEX32.test(secret) && b?.secretHash === secretHashOf(secret);
    if (proven && b.key === r.key && b.person === me) {
      // Its own wristband — or its own placeholder, still waiting for the wristband.
      answer(b.everWs ? { ok: true, band: id } : { ok: false, why: 'waiting' });
      return;
    }
    if (proven && b.waiting) {
      // After a relay restart the wristband was back first, and this is its owner.
      const old = bandOf(r.key, me);
      if (old) unpairBand(old);
      Object.assign(b, { waiting: false, key: r.key, person: me });
      if (b.quiet) r.room.setInvisible(me, true, 'band');
      b.quiet = false;
      answer({ ok: true, band: id });
      return;
    }
    // Unproven from here, and counted: a claim is how the ids would be walked.
    if (tooMany(ws)) { ws.send(JSON.stringify({ t: 'error', why: 'too many tries' })); return; }
    attempt(ws);
    if (b || gone.has(id) || !HEX32.test(id) || !HEX32.test(secret)) { answer({ ok: false, why: 'gone' }); return; }
    // The phone is back before its wristband: a placeholder with that secret, one per person.
    for (const p of [...bands.values()]) if (!p.everWs && p.key === r.key && p.person === me) bands.delete(p.id);
    if (bands.size >= maxBands && !evictBand(now())) { ws.send(JSON.stringify({ t: 'error', why: 'too many wristbands' })); return; }
    bands.set(id, Object.assign(makeBand(id, null), { key: r.key, person: me, secretHash: secretHashOf(secret) }));
    answer({ ok: false, why: 'waiting' });
  }

  /** The video held in memory, all rooms together: what the clip caps are held to, and what the load line says. */
  function clipBytes() {
    let n = 0;
    for (const r of rooms.values()) for (const c of r.clips.values()) n += c.buf.length;
    return n;
  }

  /**
   * One clip per person per slot: 'floor' for everyone, or 'to:<handle>' for a
   * dance back. A new one replaces the old; past every room's cap together the
   * oldest go, in whichever room. A floor clip that goes is taken off the floor
   * rather than left to 404.
   */
  function keepClip(r, id, mime, data, slot) {
    // A string or nothing: the clip budget reads the mime as a string, and ["image/jpeg"] must not pass here unpaid.
    if (typeof mime !== 'string') return null;
    const buf = Buffer.from(String(data || ''), 'base64');
    // Kept as one of the two types and nothing of what followed: it is served as a header, where a character a header
    // cannot hold would throw out of the request and stop the relay.
    // A posed photo is kept only if it is a JPEG: it is served under that type, with nosniff.
    const photo = /^image\/jpeg(?:;|$)/.test(String(mime));
    const type = photo ? null : /^video\/(webm|mp4)(?:;|$)/.exec(String(mime));
    if (!buf.length || !(photo || type)) return null;
    if (photo ? buf.length > PHOTO_MAX || !buf.subarray(0, 3).equals(JPEG_MARK) : buf.length > CLIP_MAX) return null;
    const drop = (room, ref, c) => {
      room.clips.delete(ref);
      if (c.slot === 'floor' && room.room.has(c.by)) {
        room.room.postClip(c.by, null);
        if (room !== r) push(room);   // this room is pushed by the message that brought the clip
      }
    };
    for (const [ref, c] of r.clips) if (c.by === id && c.slot === slot) r.clips.delete(ref);
    const every = [...rooms.values()].flatMap((room) => [...room.clips].map(([ref, c]) => [room, ref, c]));
    let all = every.reduce((n, [, , c]) => n + c.buf.length, 0) + buf.length;
    for (const [room, ref, c] of every.sort((a, b) => a[2].at - b[2].at)) {
      if (all <= allClipsMax) break;
      drop(room, ref, c);
      all -= c.buf.length;
    }
    const ref = randomBytes(12).toString('hex');
    r.clips.set(ref, { mime: photo ? 'image/jpeg' : 'video/' + type[1], buf, by: id, slot, at: now() });
    return ref;
  }

  // ---------- staff (docs/superpowers/specs/2026-09-28-staff-reports-design.md §3) ----------
  // A socket is a phone, a wristband or staff, and only one. Staff sign in with their venue's passcode, or the
  // token a right one got tonight, and are then sent the venue's reports; they can only mark them.

  async function staffIn(ws, m) {
    const answer = (x) => ws.send(JSON.stringify({ t: 'staff', ...x }));
    if (ws.staffing) return;   // one sign-in at a time: the page waits for its answer
    if (ws.me || ws.band) { answer({ ok: false, why: 'bad staff' }); return; }
    const key = venueKey(m.venue);
    if (typeof m.token === 'string') {
      const t = tokens.get(tokenHashOf(m.token));
      if (!t || t.key !== key || t.night !== nightOf(now(), nightTz)) { answer({ ok: false, why: lostNight() ? 'lost' : 'expired' }); return; }
      signIn(ws, key, m.token, t.night);
      return;
    }
    if (typeof m.code !== 'string') { answer({ ok: false, why: 'bad staff' }); return; }
    if (tooMany(ws)) { answer({ ok: false, why: 'too many tries' }); return; }
    // Busy: four threads run the checks, and a queue behind them only helps whoever is guessing. It is the relay
    // that is full, so it is not counted against this socket or this address (§2).
    if (checking >= CHECKS_AT_ONCE) { answer({ ok: false, why: 'too many tries' }); return; }
    attempt(ws);   // every sign-in by passcode counts, right or wrong, on the pairing counters
    const entry = staffEntries.get(key);
    if (!entry) { answer({ ok: false, why: 'no staff page' }); return; }
    ws.staffing = true;
    checking += 1;
    let right;
    try {
      right = await staffCheck(entry, m.code.slice(0, CODE_MAX));
    } finally {
      checking -= 1;
      ws.staffing = false;
    }
    if (closing || ws.readyState !== ws.OPEN) return;
    // It may have joined as a phone, or said hello as a wristband, while the check ran.
    if (ws.me || ws.band) { answer({ ok: false, why: 'bad staff' }); return; }
    if (!right) { answer({ ok: false, why: 'wrong code' }); return; }
    const token = randomBytes(16).toString('hex');
    const night = nightOf(now(), nightTz);
    tokens.set(tokenHashOf(token), { key, night, entry: printOf(key) });
    // This venue's own first (oldest first, the new one last), so a flood of sign-ins here cannot reach another venue's.
    const here = [...tokens].filter(([, t]) => t.key === key);
    for (const [hash] of here.slice(0, Math.max(0, here.length - staffTokensPerVenue))) tokens.delete(hash);
    if (tokens.size > staffTokensMax) tokens.delete(tokens.keys().next().value);
    signIn(ws, key, token, night);
  }

  function signIn(ws, key, token, night) {
    const r = roomFor(key);
    if (!r) { ws.send(JSON.stringify({ t: 'staff', ok: false, why: 'too many venues' })); return; }
    // Its token's hash too: a subscription or a sign-out names the sign-in it came from (push spec §3).
    ws.staff = { key, night, hash: tokenHashOf(token) };
    r.staff.add(ws);
    ws.send(JSON.stringify({ t: 'staff', ok: true, venue: key, token, push: pusher.publicKey }));
    if (builds.staff) ws.send(JSON.stringify({ t: 'build', build: builds.staff }));
    reportsTo(r, new Set([ws]));
    saidTo(r);   // the others hear that one more device is signed in
  }

  /** A staff socket marks a report of its own venue handled, or opens it again: every staff screen there sees it. */
  function handledBy(ws, m) {
    if (typeof m.id !== 'string' || typeof m.on !== 'boolean') return;
    const r = rooms.get(ws.staff.key);
    // Only while signed in there: a socket signed out at 06:00 may still be closing.
    if (r?.staff.has(ws) && r.room.markHandled(m.id, m.on)) push(r);
  }

  /** The team changed something for the venue: kept in its log, and told to everyone it reaches. */
  function changedBy(r, kind, text) {
    r.room.logAdd(kind, text);
    push(r);
  }

  /** A staff socket names its venue's opener, or takes it back with an empty one: every phone there sees it. */
  function openerBy(ws, m) {
    if (typeof m.track !== 'string') return;
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setOpener(m.track)) changedBy(r, m.track.trim() ? 'opener' : 'openerOff', m.track);
  }

  /**
   * A staff socket sends every phone at its venue a notice, or takes it down with an empty one. A new one goes at most
   * every NOTICE_GAP_MS a venue, since each is a toast on every phone there; it is told how long to wait.
   */
  function noticeBy(ws, m) {
    if (typeof m.text !== 'string') return;
    const r = rooms.get(ws.staff.key);
    if (!r?.staff.has(ws)) return;
    const wait = (r.noticeAt ?? -Infinity) + NOTICE_GAP_MS - now();
    if (m.text.trim() && wait > 0 && m.loud !== true) {
      ws.send(JSON.stringify({ t: 'notice', notice: r.room.notice(), wait: Math.ceil(wait / 1000) }));
      return;
    }
    if (!r.room.setNotice(m.text, m.zh, m.loud === true)) return;
    if (r.room.notice()) r.noticeAt = now();
    changedBy(r, !m.text.trim() ? 'noticeOff' : m.loud === true ? 'loud' : 'notice', m.text);
  }

  /**
   * A staff socket moves its venue's times, or puts them back as listed with null: every phone there follows. The room
   * takes only five clock times in the night's order, so anything else a socket sends changes nothing.
   */
  function timesBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setTimes(m.times)) changedBy(r, m.times ? 'times' : 'timesBack');
  }

  /**
   * A staff socket closes cards for tonight, or opens them all again with []: every phone there stops laying them
   * out, and anyone showing one goes off. The room takes only a list of its cards that leaves one open.
   */
  function closedBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setClosed(m.cards)) changedBy(r, m.cards.length ? 'closed' : 'open', (r.room.closed()?.cards ?? []).join());
  }

  /** Staff plan which cards are closed from a time later tonight, or take a plan off. */
  function cardPlanBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && (m.drop ? r.room.dropCardPlan(m.at) : r.room.planCards(m.cards, m.at))) push(r);
  }

  /** Staff shut a meeting spot, or mark the step-free ones. */
  function placesBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setPlaces(m.shut, m.easy, m.quieter, m.staffed)) changedBy(r, 'spots');
  }

  /** Staff write tonight's questions, where the show came with none, or take them off. */
  function writtenBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setWritten(m.list)) changedBy(r, m.list.length ? 'quiz' : 'quizOff');
  }

  /** Staff write how to find a meeting spot. */
  function findBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (typeof m.text === 'string' && typeof m.spot === 'string' && r?.staff.has(ws) && r.room.setFind(m.spot, m.text)) changedBy(r, 'spots');
  }

  /** Staff ask everyone wearing one of the venue's wristbands to hand it in, or take that down. */
  function backBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.askBack(m.where)) changedBy(r, r.room.bandsBack() ? 'back' : 'backOff');
  }

  /** How many wristbands are on people here, as staff may see it (a few is said as few), and the ask for them if there is one. */
  function wristbandsOf(r) {
    const worn = [...bands.values()].filter((b) => b.key === r.key && b.person);
    const count = (list) => (list.length > 0 && list.length < FEW ? { few: true } : { n: list.length });
    return {
      on: count(worn),
      low: count(worn.filter((b) => b.ws && b.battery !== null && b.battery <= LOW_AT)),
      lost: count(worn.filter((b) => !b.ws && !b.off && b.goneAt && now() - b.goneAt >= LOST_MS)),
      back: r.room.bandsBack(),
    };
  }

  /** Staff say tonight is seated: new meetings wait for the break or the end. */
  function pauseBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setPaused(m.on)) changedBy(r, m.on ? 'paused' : 'resumed');
  }

  function seatedBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setSeated(m.on)) changedBy(r, m.on ? 'seated' : 'unseated');
  }

  /** Staff call a quiet set, or end it: every phone and wristband there goes quiet together. */
  function quietBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && (m.at === undefined ? r.room.setQuiet(m.mins) : r.room.planQuiet(m.mins, m.at))) changedBy(r, m.at === undefined ? (r.room.quietSet() ? 'quiet' : 'quietOff') : 'quietPlan');
  }

  /** Staff write a GOOD TO KNOW line, or clear one: every phone there may read it, and none is called to. */
  function infoBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (typeof m.text === 'string' && r?.staff.has(ws) && r.room.setInfo(m.topic, m.text)) changedBy(r, 'info', m.topic);
  }

  /** Staff say how long the wait is somewhere, or that they no longer know. */
  function waitBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.setWait(m.place, m.level)) changedBy(r, 'waits', String(m.place));
  }

  /** Something lost was handed in, or is with its owner again. */
  function handedBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (!r?.staff.has(ws)) return;
    if (typeof m.drop === 'string') { if (r.room.handBack(m.drop)) changedBy(r, 'handedBack'); } else if (typeof m.text === 'string' && r.room.handIn(m.text)) changedBy(r, 'handed', r.room.handed().at(-1).text);
  }

  /** A line for the team's own board, or one taken off it. Every staff screen there sees it, and no phone. */
  function boardBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (!r?.staff.has(ws)) return;
    const done = typeof m.drop === 'string' ? r.room.boardDrop(m.drop) : typeof m.text === 'string' && r.room.boardAdd(m.text, m.by);
    if (done) push(r);
  }

  /** Staff write a notice for later tonight, or take one off the list. Every staff screen there sees the list. */
  function planBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (!r?.staff.has(ws)) return;
    const done = typeof m.drop === 'string' ? r.room.dropPlan(m.drop) : typeof m.text === 'string' && r.room.planNotice(m.text, m.at, m.zh);
    if (done) push(r);
    else if (typeof m.text === 'string') ws.send(JSON.stringify({ t: 'plan', ok: false }));
  }

  /** Staff are on the way to an ask for help, or not after all; and someone reported is off the app tonight, or back on. */
  function reportBy(ws, m) {
    if (typeof m.id !== 'string' || typeof m.on !== 'boolean') return;
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && (m.t === 'coming' ? r.room.markComing(m.id, m.on, { who: m.who, by: typeof m.by === 'string' ? m.by : '', all: m.all === true }) : r.room.bench(m.id, m.on))) {
      if (m.t === 'coming') push(r); else changedBy(r, m.on ? 'off' : 'on');
    }
  }

  /** Somebody on the team takes a report on, or lets it go: every staff screen there says who has it. */
  function takeBy(ws, m) {
    if (typeof m.id !== 'string' || typeof m.by !== 'string') return;
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.takeOn(m.id, m.by, m.was)) push(r);
  }

  /** The team's own words on a report, for whoever has the page next. */
  function noteBy(ws, m) {
    if (typeof m.id !== 'string' || typeof m.text !== 'string') return;
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.noteOn(m.id, m.text)) push(r);
  }

  /** Staff take down what a reported person has put up. */
  function wipeBy(ws, m) {
    const r = rooms.get(ws.staff.key);
    if (typeof m.id === 'string' && r?.staff.has(ws) && r.room.wipe(m.id)) changedBy(r, 'wipe');
  }

  /** A line from the team to someone who asked for help. */
  function replyBy(ws, m) {
    if (typeof m.id !== 'string' || typeof m.text !== 'string') return;
    const r = rooms.get(ws.staff.key);
    if (r?.staff.has(ws) && r.room.replyTo(m.id, m.text)) push(r);
  }

  /** What staff said for the venue (its opener, notice, times and closed cards), to its staff sockets not yet told it. */
  let unkeptAt = 0;       // since when tonight is in memory alone though it should be kept, or 0
  let keptSaid = 'null';
  /** Whether this relay started tonight without what it held before: a file it could not read, or a key that was not there. */
  const lostNight = () => (unread || !!keeping?.().lost) && nightOf(startedAt, nightTz) === nightOf(now(), nightTz);
  /** What staff are told of it: { lost: when it started without the night, since: when it stopped being kept }, or null when all is well. */
  function keepingOut() {
    const lost = lostNight();
    const since = unkeptAt && now() - unkeptAt >= UNKEPT_MS ? unkeptAt : 0;
    return lost || since ? { ...(lost ? { lost: startedAt } : {}), ...(since ? { since } : {}) } : null;
  }

  function saidTo(r, sockets = r.staff) {
    if (!sockets.size) return;
    const said = { keeping: keepingOut(), devices: signedIn(r).size, opener: r.room.opener(), notice: r.room.notice(), times: r.room.times(), closed: r.room.closed(), quiz: r.room.hasQuiz(), written: r.room.written(), plans: r.room.plans(), board: r.room.teamBoard(), log: r.room.teamLog(), cardPlans: r.room.cardPlans(), waits: r.room.waits(), handed: r.room.handed(), info: r.room.info(), quietSet: r.room.quietSet(), quietNext: r.room.quietNext(), places: r.room.places(), seated: r.room.seated(), paused: r.room.paused(), loudRead: r.room.loudRead(), wristbands: { ...wristbandsOf(r), markers: r.room.markersOut() }, pulse: { ...r.room.pulse(), ...(r.room.size() >= peopleMax ? { full: peopleMax } : {}) } };
    for (const [t, value] of Object.entries(said)) {
      const text = JSON.stringify({ t, [t]: value });
      for (const ws of sockets) {
        ws.said ??= {};
        if (text !== ws.said[t]) { ws.said[t] = text; ws.send(text); }
      }
    }
  }

  // ---------- staff devices' notifications (docs/superpowers/specs/2026-09-29-staff-push-design.md §3) ----------

  /** Tonight's sign-ins at a venue that hold a subscription, the oldest subscription first. */
  /** Whether this person waits for help that nobody on the team would hear of. */
  const awayFor = (r, view) => !!r.unheard && view.reported.some((x) => x.help && !x.handledAt);

  /**
   * Whether an ask for help at this venue is heard by nobody: no staff page open, for longer than one takes to load again,
   * and no device of the team's that a notification reaches. `r.unheard` is what the phones were last told.
   */
  function heardByNobody(r) {
    if (r.staff.size || subscribed(r.key).length) r.teamAt = now();
    return now() - (r.teamAt ?? -Infinity) > TEAM_GONE_MS;
  }

  function subscribed(key) {
    const tonight = nightOf(now(), nightTz);
    return [...tokens.values()].filter((t) => t.key === key && t.night === tonight && t.push).sort((a, b) => a.push.at - b.push.at);
  }

  /** A signed-in staff device's subscription, onto its sign-in: one a sign-in, an endpoint once, 50 a venue. */
  function pushFrom(ws, m) {
    const t = tokens.get(ws.staff.hash);
    const sub = subscriptionOf(m.sub, pushAllowed);
    if (!t || !sub) { ws.send(JSON.stringify({ t: 'push', ok: false, why: 'bad push' })); return; }
    for (const other of tokens.values()) if (other.push?.endpoint === sub.endpoint) delete other.push;
    const held = subscribed(t.key).filter((x) => x !== t);
    while (held.length >= PUSH_SUBS_MAX) delete held.shift().push;
    t.push = { ...sub, at: now(), ...(m.urgent === true ? { urgent: true } : {}), ...pushLang(m.lang) };
    ws.send(JSON.stringify({ t: 'push', ok: true }));
  }

  /** SIGN OUT: the sign-in goes, with its subscription, and every socket signed in with it is signed out. */
  const signOutFrom = (ws) => signOutAll(ws.staff.key, new Set([ws.staff.hash]));

  /** SIGN OUT THE OTHERS: every other device signed in at this venue tonight, a lost phone among them. This one stays. */
  function signOutOthers(ws) {
    const { key, hash } = ws.staff;
    const r = rooms.get(key);
    if (!r?.staff.has(ws)) return;
    const others = signedIn(r);
    others.delete(hash);
    r.room.logAdd('signout');
    signOutAll(key, others);
  }

  /**
   * Every sign-in at a room's venue, by its hash: the ones kept, whatever their night, and the ones a socket still stands on.
   * A sign-in past the venue's cap is dropped (staffIn) while its page stays open, and that page is signed in all the same.
   */
  const signedIn = (r) => new Set([...[...tokens].filter(([, t]) => t.key === r.key).map(([h]) => h), ...[...r.staff].map((s) => s.staff.hash)]);

  function signOutAll(key, hashes) {
    for (const h of hashes) tokens.delete(h);
    const r = rooms.get(key);
    for (const s of [...(r?.staff ?? [])]) {
      if (!hashes.has(s.staff.hash)) continue;
      r.staff.delete(s);
      s.send(JSON.stringify({ t: 'staff', ok: false, why: 'signed out' }));
      s.close(4004, 'signed out');
    }
    if (r) saidTo(r);
  }

  // ---------- sending (push spec §4) ----------

  // A venue's staff devices hear of new reports at most once a window: key -> { again, timer }.
  const alerts = new Map();
  const openAt = (key) => rooms.get(key)?.room.reports().filter((x) => !x.handledAt).length ?? 0;

  /** A report was taken at `key`: its devices are told now, or when the window ends. */
  function alertStaff(key, help = false) {
    const w = alerts.get(key);
    // Somebody asked for help: that never waits for a window to end.
    if (w && help) { clearTimeout(w.timer); alerts.delete(key); pushAll(key); return; }
    if (w) { w.again = true; return; }
    pushAll(key);
  }

  /**
   * Every device subscribed at `key` is sent the venue and how many are open, and a window opens. A report in it
   * brings one more push when it ends, unless nothing is open by then. A push service's 404, 410 or 403 forgets that
   * device. The log says how many, never to whom.
   */
  function pushAll(key) {
    const w = { again: false, timer: null };
    alerts.set(key, w);
    w.timer = setTimeout(() => {
      alerts.delete(key);
      safely('alert', () => { if (w.again && openAt(key) > 0) pushAll(key); });
    }, pushEveryMs);
    // One that somebody is on the way to is urgent again when its words have changed since.
    const help = (rooms.get(key)?.room.reports() ?? []).filter((x) => x.help && !x.handledAt && (!x.comingAt || x.unsure === x.comingAt || x.wordsAt > x.comingAt)).length;
    const urgent = help > 0 || !!rooms.get(key)?.room.urgentWaits();
    const payload = { venue: shows.find((s) => s.id === key)?.venue ?? key, open: openAt(key), ...(help ? { help } : urgent ? { urgent: true } : {}) };
    sendAll(key, payload, !urgent);
  }

  /** TRY IT, before doors: every staff device of the venue sounds and is notified as for a report, and no report is made. */
  function tryAlertBy(ws) {
    const r = rooms.get(ws.staff.key);
    if (!r?.staff.has(ws) || now() - (r.triedAt ?? -Infinity) < TRY_ALERT_MS) return;
    r.triedAt = now();
    for (const s of r.staff) s.send(JSON.stringify({ t: 'tryAlert', at: r.triedAt, devices: subscribed(r.key).length }));
    sendAll(r.key, { venue: shows.find((s) => s.id === r.key)?.venue ?? r.key, open: 0, test: true });
  }

  /**
   * One push to every device subscribed at `key`. An `everyday` one leaves out those that asked for urgent ones only, unless
   * that is all of them: a report is never told to nobody because of a switch.
   */
  function sendAll(key, payload, everyday = false) {
    const all = subscribed(key);
    const rest = everyday ? all.filter((t) => !t.push.urgent) : all;
    const held = rest.length ? rest : all;
    if (!held.length) return;
    Promise.all(held.map((t) => {
      const sub = t.push;
      return pusher.send(sub, { ...payload, ...pushLang(sub.lang) }, payload.test ? 'test' : 'reports').then((status) => ({ t, sub, status }));   // a test never takes a real one's place
    })).then((results) => {
      let sent = 0;
      let gone = 0;
      let failed = 0;
      for (const { t, sub, status } of results) {
        if (typeof status === 'number' && status >= 200 && status < 300) sent += 1;
        else if (status === 404 || status === 410 || status === 403 || status === 'refused') {
          gone += 1;
          if (t.push === sub) delete t.push;   // unless the device has sent a new one since
        } else failed += 1;
      }
      console.log('push: ' + key + ' ' + sent + ' sent, ' + gone + ' gone, ' + failed + ' failed');
    });
  }

  function handle(ws, m) {
    // A phone of theirs was heard: any message, pings included (rule 2).
    if (ws.r && ws.me) ws.r.heard.set(ws.me, now());
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    // A signed-in staff socket only marks reports, names the opener, sends a notice, moves the times, closes cards,
    // hands over its device's subscription, or signs out: what a phone or a wristband would say is ignored.
    if (ws.staff) {
      if (m.t === 'handled') handledBy(ws, m);
      if (m.t === 'opener') openerBy(ws, m);
      if (m.t === 'notice') noticeBy(ws, m);
      if (m.t === 'times') timesBy(ws, m);
      if (m.t === 'closed') closedBy(ws, m);
      if (m.t === 'cardPlan') cardPlanBy(ws, m);
      if (m.t === 'plan') planBy(ws, m);
      if (m.t === 'board') boardBy(ws, m);
      if (m.t === 'tryAlert') tryAlertBy(ws);
      if (m.t === 'info') infoBy(ws, m);
      if (m.t === 'wait') waitBy(ws, m);
      if (m.t === 'handed') handedBy(ws, m);
      if (m.t === 'quietSet') quietBy(ws, m);
      if (m.t === 'reply') replyBy(ws, m);
      if (m.t === 'wipe') wipeBy(ws, m);
      if (m.t === 'places') placesBy(ws, m);
      if (m.t === 'written') writtenBy(ws, m);
      if (m.t === 'find') findBy(ws, m);
      if (m.t === 'seated') seatedBy(ws, m);
      if (m.t === 'pause') pauseBy(ws, m);
      if (m.t === 'bandsBack') backBy(ws, m);
      if (m.t === 'coming' || m.t === 'bench') reportBy(ws, m);
      if (m.t === 'take') takeBy(ws, m);
      if (m.t === 'note') noteBy(ws, m);
      if (m.t === 'push') pushFrom(ws, m);
      if (m.t === 'signout') signOutFrom(ws);
      if (m.t === 'signoutOthers') signOutOthers(ws);
      return;
    }
    // Its check runs off the event loop; a failure there ends this socket, never the process.
    if (m.t === 'staff') { staffIn(ws, m).catch(() => ws.terminate()); return; }
    if (m.t === 'wristband') { hello(ws, m); return; }
    if (ws.band) { handleBand(ws, m); return; }
    if (m.t === 'join') {
      const key = venueKey(m.venue);
      const said = String(m.me || '');
      if (!key || !/^[a-f0-9]{16,64}$/.test(said)) { ws.send(JSON.stringify({ t: 'error', why: 'bad join' })); return; }
      // Its hash from here on: the id a phone says is what makes it that person (restart spec §4).
      const me = personOf(said);
      // A socket stands for one person in one room. Joining as someone else, or somewhere else, is leaving as
      // whoever it stood for — at once, unless another phone or a live wristband of theirs still holds them —
      // or one socket could leave people behind with no phone and no grace, on SAY HI for as long as the venue
      // is busy. The app itself opens a new socket for a new venue or a new night.
      if (ws.r && (ws.r.key !== key || ws.me !== me)) {
        const was = ws.r;
        was.sockets.delete(ws);
        ws.r = null;
        if (!phoneOf(was, ws.me) && !bandOf(was.key, ws.me)?.ws) {
          stopGrace(was, ws.me);
          leaveRoom(was, ws.me);
        }
      }
      const nextRoom = roomFor(key);
      if (!nextRoom) { ws.send(JSON.stringify({ t: 'error', why: 'too many venues' })); return; }
      // A room as full as this machine holds: better one more person outside than everybody's night slow. Whoever is in
      // it stays, and whoever was here tonight has some room kept to come back to. So does somebody who needs the venue's
      // team: HELP_ROOM more, and no more than that, since any phone can say so.
      const space = peopleMax * (nextRoom.room.wasHere(me) ? BACK_ROOM : 1) + (m.help === true && staffEntries.has(key) ? HELP_ROOM : 0);
      if (!nextRoom.room.has(me) && nextRoom.room.size() >= space) {
        ws.send(JSON.stringify({ t: 'error', why: 'room full' }));
        return;
      }
      ws.r = nextRoom;
      ws.me = me;
      // A phone that can put a view together from its parts says so; every join starts from a whole one.
      ws.parts = m.parts === true;
      ws.held = null;
      ws.viewedAt = undefined;   // the first view of a join never waits
      stopGrace(ws.r, me);
      ws.r.heard.set(me, now());
      // `quiet` counts only if this join makes the person.
      ws.r.room.join(me, { quiet: m.quiet === true });
      // A hold on their wristband while they were out of the room.
      const b = bandOf(key, me);
      if (b?.quiet) { ws.r.room.setInvisible(me, true, 'band'); b.quiet = false; }
      ws.r.sockets.add(ws);
      push(ws.r);
      if (builds.app) ws.send(JSON.stringify({ t: 'build', build: builds.app }));
      return;
    }
    const r = ws.r;
    if (!r) return;
    const room = r.room, me = ws.me;
    // An action said again on a new socket, because its phone could not tell whether it had arrived (app/lib/net.js): done once.
    if (nameOf(m) !== null && !remember(r, me, m.once)) return;
    switch (m.t) {
      case 'profile': room.setProfile(me, { name: m.name, contact: m.contact }); break;
      case 'arm':
      case 'invisible':
        // Rules 3 to 5 are in room.fromPhone(). A seq that is there but not a number drops the frame.
        if ('seq' in m && !Number.isFinite(m.seq)) return;
        if (room.fromPhone(me, m) === 'changed') ws.send(JSON.stringify({ t: 'refused', why: 'changed', seq: Number.isFinite(m.seq) ? m.seq : 0 }));
        break;
      case 'pair':
        if (m.code !== undefined && m.code !== null) pairByCode(ws, r, me, m);
        else claim(ws, r, me, m);
        break;
      case 'confirm': confirm(r, me, m); break;
      case 'unpair': { const b = bandOf(r.key, me); if (b) unpairBand(b); break; }
      case 'testLight': {
        const b = bandOf(r.key, me);
        if (b) { b.testUntil = now() + 2000; showBand(b); }
        break;
      }
      case 'sound':
        // The person's own switch, for their own band's shows. Like TEST THE LIGHT it reaches nobody else's.
        if (typeof m.on !== 'boolean') return;
        r.sound.set(me, m.on);
        break;
      case 'beat':
        // The same, for whether their band's card pulses on the beat.
        if (typeof m.on !== 'boolean') return;
        r.beat.set(me, m.on);
        break;
      case 'calm':
        // And for whether it blinks and flashes, or keeps to steady colours.
        if (typeof m.on !== 'boolean') return;
        r.calm.set(me, m.on);
        break;
      case 'seen':
        // Whether the app is on this phone's screen now: a phone being looked at is not sent a notification.
        ws.seen = m.on === true;
        if (ws.seen && ws.behind) catchUp(r, ws);
        return;
      case 'tellKey': ws.send(JSON.stringify({ t: 'tellKey', key: pusher.publicKey })); return;
      case 'tell': {
        // Told while this phone is asleep, for the night: its browser's subscription, or none to stop.
        if (m.sub && now() - (ws.toldAt ?? -Infinity) < TELL_GAP_MS) return;
        ws.toldAt = now();
        const sub = m.sub ? subscriptionOf(m.sub, pushAllowed) : null;
        if (sub && ended.has(sub.endpoint)) {
          ws.toldAt = undefined;   // the new address it makes is not one offer too many
          ws.send(JSON.stringify({ t: 'tell', on: false, again: true }));
          return;
        }
        const had = r.tells.get(me);
        if (sub) r.tells.set(me, { ...had, sub, hush: m.hush === true, lang: CALL_LANGS.includes(m.lang) ? m.lang : 'en' });
        else r.tells.delete(me);
        ws.send(JSON.stringify({ t: 'tell', on: !!sub }));
        break;
      }
      case 'slow':
        // And for how long its face and a choice on it wait.
        if (typeof m.on !== 'boolean') return;
        r.slow.set(me, m.on);
        break;
      case 'dimmer':
        // And for how bright it is.
        if (typeof m.on !== 'boolean') return;
        r.dimmer.set(me, m.on);
        break;
      case 'practice':
        // The wristband guide: while it runs its person is on nobody's list (room.setPractice). Only true or false.
        if (typeof m.on !== 'boolean') return;
        room.setPractice(me, m.on);
        break;
      case 'pick': room.pick(me, m.track); break;
      case 'loudSeen': room.readLoud(me, m.at); break;
      case 'wave': room.wave(me, m.handle, m.quietly === true); break;
      case 'like': room.like(me, m.handle); break;
      case 'unlike': room.unlike(me, m.handle); break;
      case 'answer': room.answer(me, m.q, m.choice); break;
      case 'team': room.team(me, m.handle); break;
      case 'block': room.block(me, m.handle); break;
      case 'unblock': room.unblock(me, m.handle); break;
      case 'report': {
        // Changing the words of an ask for help already open is not another report.
        if (m.help === true && room.hasHelp(me)) { if (room.report(me, null, m.why, { help: true, kind: m.kind, low: m.low === true, name: nameOf(m) }) === 'words') alertStaff(r.key, true); break; }
        if (!takeReport(r, me, ws.addr, m)) ws.send(JSON.stringify({ t: 'error', why: takenWhy(r, me, m), ...(m.help === true ? { help: true } : {}) }));
        break;
      }
      case 'reportMore':
        if (room.reportMore(me, String(m.id ?? ''), m.text)) alertStaff(r.key);
        break;
      case 'helpOver': letGo(r, me, m.but); if (room.helpOver(me, m)) save(); break;   // or a stop would call the team again for one who is fine
      case 'fill': {
        // A venue card: made by the first fill with a venue, then each empty field first in wins (spec §1). The
        // address is counted here and never passed to the room: the night file must not hold addresses.
        const making = !room.card();
        const no = (why) => ws.send(JSON.stringify({ t: 'error', why: 'fill ' + why }));
        if (making && listedIds.has(r.key)) { no('listed'); break; }
        if (making && cardsTonight() >= cardsMax) { no('full'); break; }
        if (making && (cardsFrom.get(ws.addr) || 0) >= CARDS_PER_ADDRESS) { no('limit'); break; }
        const { t: _, ...fields } = m;
        const said = room.fillCard(me, fields);
        if (said !== 'ok') { no(said); break; }
        if (making) cardsFrom.set(ws.addr, (cardsFrom.get(ws.addr) || 0) + 1);
        break;
      }
      case 'wrong': room.wrongCard(me, String(m.field || '')); break;
      case 'keep': room.keep(me, m.match, m.on); break;
      case 'found': room.found(me, m.match); break;
      case 'finish': room.finish(me, String(m.match ?? ''), String(m.say ?? '')); break;
      case 'admit': room.admit(me, String(m.join ?? ''), String(m.say ?? '')); break;
      case 'move': room.askMove(me, String(m.match ?? ''), m.at, String(m.spot ?? '')); break;
      case 'onWay': room.onWay(me, String(m.match ?? '')); break;
      case 'there': room.there(me, String(m.match ?? '')); break;
      case 'again': room.lookAgain(me, String(m.match ?? '')); break;
      case 'moveSay': room.answerMove(me, String(m.match ?? ''), String(m.ask ?? ''), m.yes === true); break;
      case 'duo':
        if (m.do === 'code') room.duoCode(me);
        else if (m.do === 'type') { if (!room.duoType(me, String(m.code ?? ''))) ws.send(JSON.stringify({ t: 'duo', ok: false })); }
        else if (m.do === 'end') room.duoEnd(me);
        else if (m.do === 'word') { if (!room.duoWord(me, m.word)) ws.send(JSON.stringify({ t: 'duoWord', ok: false })); }
        else if (m.do === 'point') room.duoPoint(me, String(m.spot ?? ''));
        else room.duoSay(me, String(m.ask ?? ''), m.do === 'yes');
        break;
      case 'others': room.others(me, String(m.list ?? '')); break;
      case 'showFor': room.showFor(me, m.mins); break;
      case 'takeBack': room.takeBack(me, m.handle, String(m.card ?? '')); break;
      case 'pronoun': room.setPronoun(me, m.is ?? null); break;
      case 'tongues': room.setTongues(me, m.list); break;
      case 'helpLow': room.setHelpLow(me, m.on); break;
      case 'noArea': if (typeof m.on === 'boolean') room.setNoArea(me, m.on); break;
      case 'goBy': room.setGoBy(me, m.at ?? null); break;
      case 'passed': room.setPassed(me, m.list); break;
      case 'watch': room.setWatch(me, m.cards); break;
      case 'staffed': room.setStaffed(me, m.on); break;
      case 'quieter': if (typeof m.on === 'boolean') room.setQuieter(me, m.on); break;
      case 'stepFree': if (typeof m.on === 'boolean') room.setStepFree(me, m.on); break;
      case 'ways': room.setWays(me, m.list); break;
      case 'between': if (typeof m.on === 'boolean') room.setBetween(me, m.on); break;
      case 'justTwo': if (typeof m.on === 'boolean') room.setJustTwo(me, m.on); break;
      case 'look': room.setLook(me, String(m.text ?? '')); break;
      case 'note': room.note(me, String(m.match ?? ''), String(m.text ?? '')); break;
      case 'clip': {
        const to = m.to ? String(m.to) : null;
        const ref = keepClip(r, me, m.mime, m.data, to ? 'to:' + to : 'floor');
        if (!ref) { ws.send(JSON.stringify({ t: 'error', why: 'clip refused' })); return; }
        if (!to ? room.postClip(me, ref) === false : room.danceBack(me, to, ref) === false) {
          // They are gone, blocked or invisible, or LET'S DANCE! is closed tonight. Keep nothing for nobody.
          r.clips.delete(ref);
          if (!to) room.postClip(me, null);   // the one before it went to make room: no tile for a clip that is not there
          ws.send(JSON.stringify({ t: 'error', why: 'clip refused' }));
          return;
        }
        ws.send(JSON.stringify({ t: 'sent', to }));
        break;
      }
      case 'unclip':
        // One still on its way on a line the phone has let go of comes to nothing (app/lib/net.js).
        letGo(r, me, m.but);
        // Every dance of theirs here, now: the bytes too, so an address somebody still has opens nothing.
        for (const [ref, c] of r.clips) if (c.by === me) r.clips.delete(ref);
        room.unclip(me);
        break;
      case 'leave': {
        // Carried until it is heard: the phone re-sends it until this answer comes.
        const b = bandOf(r.key, me);
        if (b) unpairBand(b);
        stopGrace(r, me);
        r.sound.delete(me);
        r.beat.delete(me);
        r.calm.delete(me);
        r.dimmer.delete(me);
        r.slow.delete(me);
        r.tells.delete(me);
        room.callOff(me);
        room.leave(me);
        r.sockets.delete(ws);
        ws.r = null;
        ws.send(JSON.stringify({ t: 'left' }));
        gcRoom(r);
        break;
      }
      default: return;
    }
    push(r);
  }

  /**
   * /clip/<venue>/<ref>.<ticket>: the clip, only for the viewer the ticket was made for, and only while their own
   * view shows it — so not once either has blocked the other, its owner is NOT NOW, or the viewer has left. A
   * browser must ask again before it plays it again, and is told the same.
   */
  function serveClip(req, res, url) {
    const [, , key, address] = url.split('?')[0].split('/');
    const [ref = '', ticket = ''] = String(address || '').split('.');
    let r = null;
    try { r = rooms.get(venueKey(decodeURIComponent(key || ''))); } catch { /* malformed */ }
    const c = r?.clips.get(ref);
    const same = (id) => {
      const want = Buffer.from(ticketFor(ref, id));
      const got = Buffer.from(ticket);
      return got.length === want.length && timingSafeEqual(got, want);
    };
    const viewer = c ? r.room.ids().find(same) : undefined;
    const view = viewer ? r.room.viewFor(viewer) : null;
    if (!view || !(view.me.clip === ref || view.floor.some((f) => f.ref === ref))) { res.writeHead(404).end(); return; }
    const etag = '"' + ref + '"';
    const head = { 'content-type': c.mime, 'cache-control': 'private, no-cache', etag, 'x-content-type-options': 'nosniff',
      'accept-ranges': 'bytes' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head).end(); return; }
    // Safari asks for bytes=0-1 before it plays a video, and plays nothing from a server that answers with the whole
    // file: an iPhone's own dance vanished from its floor (5 Oct 2026). One range is answered; anything else, the clip.
    const size = c.buf.length;
    const range = rangeOf(req.headers.range, size);
    if (range === 'none') { res.writeHead(416, { ...head, 'content-range': 'bytes */' + size }).end(); return; }
    if (range) {
      const [from, to] = range;
      res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 })
        .end(c.buf.subarray(from, to + 1));
      return;
    }
    res.writeHead(200, { ...head, 'content-length': size }).end(c.buf);
  }

  /** A file from dist/, the staff page at /staff, the poster at /poster, or the app itself for any route it owns. Never anything outside dist/. */
  function serveStatic(res, url) {
    const path = url.split('?')[0];
    let file = join(dist, /^\/staff\/?$/.test(path) ? 'staff.html' : /^\/poster(\/[^/]*)?$/.test(path) ? 'poster.html' : 'index.html');
    try {
      const want = join(dist, normalize(decodeURIComponent(url.split('?')[0])).replace(/^([/\\])+/, ''));
      const inside = relative(dist, want);
      if (inside && !inside.startsWith('..') && !isAbsolute(inside) && extname(want) && existsSync(want)) file = want;
    } catch { /* a malformed escape is just a route the app does not have */ }
    if (!existsSync(file)) { res.writeHead(503).end('build the app first: npm run build'); return; }
    const hashed = /[/\\]assets[/\\]/.test(file);
    // A page nobody may frame, each under its own full policy, chosen by the file that is served (§4).
    const page = extname(file) === '.html'
      ? { 'x-frame-options': 'DENY', 'content-security-policy': file === join(dist, 'staff.html') ? STAFF_POLICY : appPolicy }
      : {};
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] || 'application/octet-stream',
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
      ...page,
    }).end(readFileSync(file));
  }

  /** One request, answered. What it throws is caught below it, and costs that request alone. */
  function serve(req, res) {
    // On every response, a 404, a 304 and a 503 included (§4). HSTS only where the request came in over https, as
    // Fly's proxy says: the relay itself never speaks TLS.
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    if (String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https') res.setHeader('strict-transport-security', 'max-age=31536000');
    const url = req.url || '/';
    if (url === '/api/shows') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(showsNow());
    } else if (url.startsWith('/api/poster')) {
      const v = new URL(url, 'http://relay').searchParams.get('v');
      const poster = v ? posterOf(v.slice(0, 120)) : null;
      if (!poster) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(JSON.stringify(poster));
    } else if (url.startsWith('/clip/')) serveClip(req, res, url);
    else serveStatic(res, url);
  }

  // A request that throws is answered 500, or cut off if its answer had begun, and the relay goes on: one request is
  // never everyone's night. The log says what was thrown, never the address asked for (it can hold a clip's ticket).
  const server = createServer((req, res) => {
    try {
      serve(req, res);
    } catch (e) {
      console.log('http: a request threw (' + (e.code || e.name) + ')');
      try { if (res.headersSent) res.destroy(); else res.writeHead(500).end(); } catch { res.destroy(); }
    }
  });

  /**
   * Who is guessing. Behind the tunnel every socket comes from this machine and
   * cloudflared names the real address; a header from anywhere else is a claim
   * anyone can make, so there the socket's own address stands. On a host whose
   * proxy is the only way in and names each client (`clientIpHeader`, e.g.
   * Fly.io's fly-client-ip), that name is the address. An IPv6 address counts as its /64 (relay/address.js): anyone
   * on such a network holds 2^64 addresses, and would get an allowance for each.
   */
  function addressOf(req) {
    const a = req.socket.remoteAddress || '';
    const named = clientIpHeader ? req.headers[clientIpHeader] : undefined;
    if (named) return addressKey(String(named).slice(0, 64));
    const cf = req.headers['cf-connecting-ip'];
    return addressKey(cf && (a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1') ? String(cf).slice(0, 64) : a);
  }
  const recent = (list, now) => list.filter((t) => now - t < TRIES_MS);
  function tooMany(ws, now = clock()) {
    ws.fails = recent(ws.fails, now);
    return ws.fails.length >= SOCKET_TRIES || recent(tries.get(ws.addr) || [], now).length >= ADDRESS_TRIES;
  }
  function attempt(ws, now = clock()) {
    ws.fails.push(now);
    tries.set(ws.addr, [...recent(tries.get(ws.addr) || [], now), now]);
  }

  const wss = new WebSocketServer({
    server, path: WS_PATH, maxPayload: MAX_FRAME,
    // Only this site's pages, the wristband and tools that set no Origin (§5): anything else is 403 before a socket exists.
    verifyClient: ({ origin, req }, done) => (originAllowed(origin, req.headers.host) ? done(true) : done(false, 403, 'origin not allowed')),
  });
  wss.on('connection', (ws, req) => {
    ws.addr = addressOf(req);
    ws.fails = [];
    ws.alive = true;
    // Its frame budget, on the real clock: FRAMES_AT_ONCE, earned back at FRAMES_A_SECOND.
    ws.frames = FRAMES_AT_ONCE;
    ws.framesAt = Date.now();
    ws.clips = CLIPS_AT_ONCE;
    ws.clipsAt = ws.framesAt;
    ws.on('pong', () => { ws.alive = true; });
    // An oversized or broken frame ends this socket, never the process.
    ws.on('error', () => ws.terminate());
    ws.on('message', (data) => {
      const t = Date.now();
      ws.frames = Math.min(FRAMES_AT_ONCE, ws.frames + ((t - ws.framesAt) * FRAMES_A_SECOND) / 1000);
      ws.framesAt = t;
      // Far faster than any phone or wristband: closed before its frame is even read.
      if (ws.frames < 1) { ws.close(4003, 'too fast'); return; }
      ws.frames -= 1;
      // One of the socket's clips, or false and a refusal when it has none left.
      const clipPaid = () => {
        ws.clips = Math.min(CLIPS_AT_ONCE, ws.clips + (t - ws.clipsAt) / clipEveryMs);
        ws.clipsAt = t;
        if (ws.clips < 1) { ws.send(JSON.stringify({ t: 'error', why: 'clip too fast' })); return false; }
        ws.clips -= 1;
        return true;
      };
      // A big frame pays before it is parsed. A photo pays whatever its size, once it is read:
      // most are under BIG_FRAME, and a pose is paced as a clip is.
      const big = data.length >= BIG_FRAME;
      if (big && !clipPaid()) return;
      let m;
      try { m = JSON.parse(String(data)); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      // Outside the try below: typeof, never String(), which throws on {"toString":1} and would stop the relay.
      if (!big && m.t === 'clip' && typeof m.mime === 'string' && m.mime.startsWith('image/') && !clipPaid()) return;
      // A message that throws closes its own socket, as a socket that drops does, and the relay goes on.
      try {
        handle(ws, m);
      } catch (e) {
        console.log('socket: a ' + (/^[a-z]{1,16}$/.test(m.t) ? m.t : 'message') + ' threw (' + (e.code || e.name) + ')');
        ws.terminate();
      }
    });
    ws.on('close', () => safely('close', () => {
      if (ws.staff) {
        const sr = rooms.get(ws.staff.key);
        if (sr) {
          sr.staff.delete(ws);
          if (!closing) gcRoom(sr);
        }
        return;
      }
      const b = ws.band && bands.get(ws.band);
      if (b && b.ws === ws) {
        b.ws = null;
        b.goneAt = now();
        // A wristband nobody has claimed keeps its letters for a minute, so a
        // dropped connection does not change the code someone is typing. The
        // sweep forgets it after that.
        const br = b.key ? rooms.get(b.key) : null;
        if (br) {
          if (b.person && !phoneOf(br, b.person)) startGrace(br, b.person);
          push(br);
        }
      }
      const r = ws.r;
      if (!r || closing) return;
      r.sockets.delete(ws);
      if (phoneOf(r, ws.me) || bandOf(r.key, ws.me)?.ws) return;
      startGrace(r, ws.me);
    }));
  });

  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, PING_MS);

  // An hour on the floor, then gone — from the floor and from memory.
  const sweep = setInterval(() => safely('sweep', () => expire(now())), 60_000);
  // A pairing check that timed out, and every wristband's face, once a second.
  function tickBands(at = now()) {
    for (const b of [...bands.values()]) if (b.pending && at >= b.pending.until) safely('pairing', () => dropPending(b, 'timeout'));
    // A room's wristbands share its board: what they are drawn from is worked out once a tick, not once a band.
    const boards = new Map();
    for (const b of bands.values()) {
      const room = b.ws && b.key ? rooms.get(b.key)?.room : null;
      if (room && !boards.has(b.key)) boards.set(b.key, room.board());
      safely('band', () => showBand(b, at, room ? boards.get(b.key) : undefined));
    }
  }
  const lights = setInterval(() => safely('bands', () => tickBands()), lightsEveryMs);
  // Who is near whom, worked out in each room; only the views that changed are sent (push).
  function tickNear() {
    for (const r of rooms.values()) safely('clock', () => {
      const near = r.room.nearTick();
      const late = r.room.dropLate();  // one that missed its time by too much to be true
      const sent = r.room.sendDue();   // a notice staff wrote for now
      if (sent) r.room.logAdd('notice', r.room.notice()?.text);
      if (sent) r.noticeAt = now();
      const go = r.room.goDue();        // somebody's own time to leave
      const ended = r.room.endTimers();   // a card shown for a while, whose while is up
      const was = r.unheard;
      r.unheard = heardByNobody(r);
      const team = was !== r.unheard && r.room.openHelps();
      const again = r.room.helpWaiting();   // somebody asked for help, and nobody on the team has answered
      if (again) alertStaff(r.key, true);
      const loud = r.room.quietOver();
      const hush = r.room.quietDue();       // a quiet set staff planned for now
      if (hush) r.room.logAdd('quiet');
      const cards = r.room.cardsDue();      // cards staff planned to close or open now
      if (cards) r.room.logAdd(r.room.closed() ? 'closed' : 'open', (r.room.closed()?.cards ?? []).join());
      if (near || team || sent || go || ended || again || loud || hush || cards || late) push(r);
      else saidTo(r);   // a wristband gone quiet changes nothing on a phone, and staff see it here
    });
  }
  const nearly = setInterval(() => tickNear(), NEAR_TICK_MS);
  // A meeting set for later comes due with nobody doing anything: the sleeping phones are looked over by the clock too.
  const telling = setInterval(() => { for (const r of rooms.values()) if (r.tells.size) safely('call', () => callAsleep(r, r.room.board())); }, TELL_TICK_MS);
  // The relay's own load, said every loadEveryMs while anyone is on it (relay/load.js): counts and sizes, no names. The
  // meter is read when nobody is too, so the first line after a quiet spell covers its own minute, not everything since.
  const meter = loadEveryMs > 0 ? (loadMeter ?? createMeter()) : null;
  function reportLoad() {
    const sample = meter.sample();
    const venues = new Set();
    let phones = 0;
    let staff = 0;
    let live = 0;
    for (const r of rooms.values()) {
      phones += r.sockets.size;
      staff += r.staff.size;
      if (r.sockets.size || r.staff.size) venues.add(r.key);
    }
    for (const b of bands.values()) {
      if (!b.ws) continue;
      live += 1;
      if (b.key) venues.add(b.key);
    }
    if (phones || staff || live) loadSay(formatLoad({ phones, bands: live, staff, venues: venues.size, ...sample, clips: clipBytes() }));
  }
  const loading = meter ? setInterval(() => safely('load', reportLoad), loadEveryMs) : null;
  // A venue with nobody in it, nobody in its grace window, no staff signed in, no clip still loading
  // and no wristband still worn holds nothing — so it is let go, or a long-lived
  // relay would keep a room object for every venue anyone ever typed.
  function gcRoom(r) {
    if (r.sockets.size || r.left.size || r.clips.size || r.staff.size) return;
    // A venue with a staff page keeps tonight's reports for its team once everyone has gone; 06:00 clears them.
    if (staffEntries.has(r.key) && r.room.hasReports()) return;
    // And what its staff said for tonight, so times moved before doors are there when the doors open.
    if (r.room.staffSaid()) return;
    // And a venue card, so the room the people at an unlisted gig made is still listed for the next to arrive.
    if (r.room.card()) return;
    for (const b of bands.values()) if (b.key === r.key && b.ws) return;
    rooms.delete(r.key);
  }

  function expire(at) {
    const night = (t) => nightOf(t, nightTz);
    for (const b of [...bands.values()]) {
      // Nobody came for a wristband waiting after a restart: it is new to the relay again.
      if (b.waiting && (at - b.waitingAt >= bandAloneMs || night(b.waitingAt) !== night(at))) { freshLetters(b); showBand(b, at); continue; }
      if (b.ws) continue;
      const idle = at - (b.goneAt || b.claimedAt || at);
      const dead = b.person ? idle >= bandAloneMs : idle >= BAND_GRACE_MS;
      if (!dead) continue;
      if (b.person) forget(b.id, at);   // a paired wristband away for the hour, or a placeholder nobody answered
      codes.delete(b.code);
      bands.delete(b.id);
    }
    // Someone held only by their wristband leaves an hour after a phone of theirs
    // was last heard, or when the night ends at 06:00 (below), whichever is first.
    for (const r of [...rooms.values()]) {
      // A practice its phone stopped saying is over: everyone's lists show its person again.
      if (r.room.sweepPractice(at)) push(r);
      for (const me of r.room.ids()) {
        if (phoneOf(r, me) || r.left.has(me) || !bandOf(r.key, me)?.ws) continue;
        const heard = r.heard.get(me) ?? 0;
        if (at - heard >= bandAloneMs) leaveRoom(r, me);
      }
    }
    // 06:00 ends the night for everyone still in a room from it, phone open or not. A page frozen in a pocket still
    // answers the socket's pings, so an open phone would otherwise keep last night's person, their matches and their
    // wristband in tonight's room for as long as it stayed open. Their phones are told; the app goes back to choosing a
    // venue, as it does after leaving. Those who left before 06:00 are forgotten with them.
    for (const r of rooms.values()) {
      const lastNight = (t) => night(t) !== night(at);
      const over = r.room.ids().filter((me) => lastNight(r.room.joinedAt(me)));
      for (const me of over) {
        for (const s of [...r.sockets]) {
          if (s.me !== me) continue;
          r.sockets.delete(s);
          s.r = null;
          s.send(JSON.stringify({ t: 'over' }));
        }
        stopGrace(r, me);
        r.room.forgetPerson(me);
      }
      const forgotten = [...over, ...r.room.forgetLeft(lastNight)];
      if (!forgotten.length) continue;
      for (const me of forgotten) {
        r.once?.delete(me);
        for (const [ref, c] of r.clips) if (c.by === me) r.clips.delete(ref);
        for (const kept of [r.heard, r.sound, r.beat, r.calm, r.dimmer, r.slow, r.tells]) kept.delete(me);
        // Worn or away: a wristband away now comes back to its owner's phone or to letters, never to last night's person.
        const theirs = bandOf(r.key, me);
        if (theirs) unpairBand(theirs);
      }
      push(r);
    }
    // A wristband still worn when the night ends, with no phone of its person's here and none heard since, goes back to
    // four letters, as one waiting for its owner does. Otherwise it stays paired to last night's person for as long as it
    // is on, and keeps their room (matches, blocks, NOT NOWs) open in memory and in the night file: the room goes below.
    for (const b of [...bands.values()]) {
      if (!b.ws || !b.person || b.waiting) continue;
      const r = rooms.get(b.key);
      if (r && phoneOf(r, b.person)) continue;
      // With its room gone, it was away when the room went: the last known of it is when it went.
      const heard = r?.heard.get(b.person) ?? (b.goneAt || undefined);
      if (heard === undefined || night(heard) === night(at)) continue;
      unpairBand(b);
    }
    for (const [addr, list] of tries) {
      const left = recent(list, at);
      if (left.length) tries.set(addr, left); else tries.delete(addr);
    }
    for (const kept of [reportsBy, reportsFrom, helpsBy, helpsFrom]) kept.prune(at);
    for (const r of rooms.values()) {
      let changed = false;
      for (const [ref, c] of r.clips) {
        if (at - c.at < CLIP_TTL_MS) continue;
        r.clips.delete(ref);
        if (c.slot === 'floor' && r.room.has(c.by)) r.room.postClip(c.by, null);
        changed = true;
      }
      if (changed) push(r);
    }
    // 06:00: a night's reports go, and staff signed in for it are signed out; the page asks for the passcode again.
    const tonight = night(at);
    if (cardsNight !== tonight) { cardsFrom.clear(); cardsNight = tonight; }
    for (const [token, t] of tokens) if (t.night !== tonight) tokens.delete(token);
    for (const r of rooms.values()) {
      for (const ws of [...r.staff]) {
        if (ws.staff.night === tonight) continue;
        r.staff.delete(ws);
        ws.send(JSON.stringify({ t: 'staff', ok: false, why: 'expired' }));
        ws.close(4004, 'expired');
      }
      if (r.room.forgetReports((t) => night(t) !== tonight)) push(r);
      // What staff said for last night (its opener, a notice, moved times, closed cards) is not tonight's.
      if (r.room.letGo((t) => night(t) !== tonight)) push(r);
    }
    for (const r of [...rooms.values()]) gcRoom(r);
  }

  // ---------- the night across a restart (docs/superpowers/specs/2026-09-29-restart-persistence-design.md) ----------

  /** What a restart must carry (§1), as plain data: wristbands only with a person, or waiting for one. */
  function dumpNight() {
    return {
      staffKey: staffKey.toString('hex'),
      rooms: [...rooms.values()].map((r) => ({
        key: r.key, room: r.room.dump(), heard: [...r.heard].map(([me, at]) => [me, at - at % HEARD_KEPT_MS]), sound: [...r.sound], beat: [...r.beat], calm: [...r.calm], dimmer: [...r.dimmer], slow: [...r.slow], tells: [...r.tells].map(([me, { sub, hush, lang, known, waveAt }]) => [me, { sub, hush, lang, waveAt, ...(known ? { known: [...known] } : {}) }]),
        // The video is in its own file; what the night needs to serve it again is here.
        clips: [...r.clips].map(([ref, c]) => [ref, { mime: c.mime, by: c.by, slot: c.slot, at: c.at }]),
      })),
      bands: [...bands.values()].filter((b) => b.person || b.waiting).map((b) => ({
        id: b.id, old: b.old, key: b.key, person: b.person, secretHash: b.secretHash, everWs: b.everWs, live: !!b.ws,
        goneAt: b.goneAt, claimedAt: b.claimedAt, waiting: b.waiting, waitingAt: b.waitingAt, quiet: b.quiet, battery: b.battery,
        off: !b.ws && !!b.off,
      })),
      gone: [...gone],
      tokens: [...tokens],
    };
  }

  /**
   * The night file, if it holds tonight in a form this build reads (§2). Anything else is removed and the relay
   * starts empty: it never refuses to start over the file. What is logged is counts, never a name or an id.
   */
  function readNight() {
    if (!store) return null;
    let saved = null;
    let why = null;
    try {
      const text = store.read();
      if (text === null) { console.log('night: none at ' + store.path); return null; }
      saved = JSON.parse(text);
      const shaped = saved?.v === NIGHT_V && Number.isFinite(saved.at) && /^[a-f0-9]{64}$/.test(saved.staffKey)
        && [saved.rooms, saved.bands, saved.gone, saved.tokens].every(Array.isArray);
      if (!shaped) throw new TypeError('not a night file of version ' + NIGHT_V);
    } catch (e) {
      why = e.name;
    }
    if (!why && nightOf(saved.at, nightTz) !== nightOf(now(), nightTz)) why = 'another night';
    if (!why) return saved;
    unread = why !== 'another night';
    console.log(why === 'another night' ? 'night: from another night, discarded' : 'night: unreadable (' + why + '), discarded');
    try { store.remove(); } catch { /* the next write replaces it */ }
    return null;
  }

  /**
   * A sign-in from the night file, or null when it was not made under its venue's passcode entry as it is now, or
   * records none (§1). A subscription that fails §3's checks now is left behind; the sign-in stays.
   */
  function tokenFrom({ key, night, entry, push }) {
    if (typeof entry !== 'string' || entry !== printOf(key)) return null;
    const sub = push && subscriptionOf({ endpoint: push.endpoint, keys: { p256dh: push.p256dh, auth: push.auth } }, pushAllowed);
    return sub ? { key, night, entry, push: { ...sub, at: Number(push.at) || 0, ...(push.urgent === true ? { urgent: true } : {}), ...pushLang(push.lang) } } : { key, night, entry };
  }

  /**
   * Each saved room's clips whose video is on disk whole, within the hour and the caps, as a Clips for that room. A clip
   * whose file is missing, cut short or too big comes back as no clip at all; past every room's cap together, the oldest
   * stay behind. Nothing here writes: the files are already there.
   */
  function clipsBack(saved) {
    const all = saved.flatMap((e, i) => (Array.isArray(e.clips) ? e.clips : []).flatMap((pair) => {
      const [ref, c] = Array.isArray(pair) ? pair : [];
      if (!disk || typeof ref !== 'string' || !/^[a-f0-9]{24}$/.test(ref) || !c || typeof c.by !== 'string') return [];
      const photo = c.mime === 'image/jpeg';
      if (!(photo || /^video\/(webm|mp4)$/.test(c.mime)) || !(c.slot === 'floor' || /^to:./.test(c.slot))) return [];
      if (!Number.isFinite(c.at) || now() - c.at >= CLIP_TTL_MS) return [];
      let buf = null;
      try { buf = disk.read(ref); } catch { /* unreadable is as good as gone */ }
      // A photo comes back only as one: a JPEG, within its own cap.
      const fits = photo ? buf?.length <= PHOTO_MAX && buf.subarray(0, 3).equals(JPEG_MARK) : buf?.length <= CLIP_MAX;
      return buf?.length && fits ? [[i, ref, { mime: c.mime, buf, by: c.by, slot: c.slot, at: c.at }]] : [];
    }));
    const each = saved.map(() => new Clips());
    let bytes = 0;
    for (const [i, ref, c] of all.sort((a, b) => b[2].at - a[2].at)) {
      if (bytes + c.buf.length > allClipsMax) continue;
      bytes += c.buf.length;
      Map.prototype.set.call(each[i], ref, c);   // already on disk: not written again
    }
    return each;
  }

  /** At start: every file in the clips folder that no clip carried on is using, from a stop cut short or another night. */
  function clearClips() {
    if (!disk) return;
    const using = new Set([...rooms.values()].flatMap((r) => [...r.clips.keys()]));
    try {
      for (const name of disk.names()) if (!using.has(name)) disk.removeName(name);
    } catch (e) {
      console.log('clips: cannot clear the folder (' + (e.code || e.name) + ')');   // never a reason not to start
    }
  }

  /**
   * The night read at start (§2), built whole and only then taken: a file that fails half way leaves nothing
   * behind. No socket is open yet, so everyone starts the usual grace from now, and a wristband that was worn
   * counts as gone from now: it could not reach a relay that was not there.
   */
  function restoreNight(saved) {
    let built;
    let ended = 0;   // sign-ins made under another entry than their venue's now, or under none on record (§1)
    try {
      const back = clipsBack(saved.rooms);
      built = {
        rooms: saved.rooms.map((e, i) => ({
          key: String(e.key), room: createRoom({ spots: spotsFor(e.key), gapAt: () => gapAt(String(e.key)), house: houseOf(shows.find((s) => s.id === String(e.key))), quiz: quizFor(String(e.key)), clipKind: (ref) => clipKindOf(String(e.key), ref), now, restore: e.room, ledger: handles, clipKept: (ref) => back[i].has(ref) }),
          sockets: new Set(), clips: back[i], left: new Map(), heard: new Map(e.heard), sound: new Map(e.sound), beat: new Map(e.beat), calm: new Map(Array.isArray(e.calm) ? e.calm : []), dimmer: new Map(Array.isArray(e.dimmer) ? e.dimmer : []), slow: new Map(Array.isArray(e.slow) ? e.slow : []), tells: new Map((Array.isArray(e.tells) ? e.tells : []).flatMap(([me, t]) => {
            const sub = subscriptionOf({ endpoint: t?.sub?.endpoint, keys: { p256dh: t?.sub?.p256dh, auth: t?.sub?.auth } }, pushAllowed);
            // What it was told already, or a restart would take what is waiting to be said for old news.
            const told = Array.isArray(t.known) ? { known: new Set(t.known.filter((k) => typeof k === 'string')), waveAt: Number.isFinite(t.waveAt) ? t.waveAt : undefined } : {};
            return sub ? [[me, { sub, hush: t.hush === true, lang: CALL_LANGS.includes(t.lang) ? t.lang : 'en', ...told }]] : [];
          })), staff: new Set(),
        })),
        bands: saved.bands.map((e) => Object.assign(makeBand(String(e.id), null), {
          old: !!e.old, key: e.key, person: e.person, secretHash: e.secretHash, everWs: !!e.everWs,
          goneAt: e.live ? now() : e.goneAt, claimedAt: e.claimedAt, waiting: !!e.waiting, waitingAt: e.waitingAt,
          quiet: !!e.quiet, battery: e.battery, off: !!e.off,
        })),
        gone: new Map(saved.gone),
        tokens: new Map(saved.tokens.flatMap(([hash, t]) => {
          const kept = tokenFrom(t);
          if (!kept) ended += 1;
          return kept ? [[hash, kept]] : [];
        })),
      };
    } catch (e) {
      unread = true;
      console.log('night: unreadable (' + e.name + '), discarded');
      try { store.remove(); } catch { /* the next write replaces it */ }
      return;
    }
    for (const r of built.rooms) rooms.set(r.key, r);
    for (const b of built.bands) bands.set(b.id, b);
    for (const [id, at] of built.gone) gone.set(id, at);
    for (const [hash, t] of built.tokens) tokens.set(hash, t);
    for (const r of built.rooms) for (const me of r.room.ids()) startGrace(r, me);
    const people = built.rooms.reduce((n, r) => n + r.room.size(), 0);
    console.log('night: carried on from ' + store.path + ' — ' + built.rooms.length + ' rooms, ' + people + ' people, '
      + built.bands.length + ' wristbands, ' + built.tokens.size + ' staff sign-ins');
    // Counts only, as the line above: which venue's passcode changed is for whoever changed it to know.
    if (ended) console.log('night: ' + ended + " staff sign-ins ended: their venue's passcode changed");
  }

  let lastText = null;   // the night as last written, less its `at`
  let failing = null;    // why the last write failed, said once

  /**
   * The night to its file if it changed since it was last written (§2): with `at` set to now, or removed when the
   * night holds nothing. 'off' with no file; 'same' when nothing changed and the file holds the night; 'written';
   * 'removed' when the night holds nothing, so there is no file, whether it was removed now or already gone; or
   * 'failed' — said once, and tried again next time.
   */
  function save() {
    if (!store) return 'off';
    const night = dumpNight();
    const text = JSON.stringify(night);
    const empty = !night.rooms.length && !night.bands.length && !night.tokens.length;
    // An empty night has no file to be the same as, and a stop must not call it written.
    if (text === lastText) return empty ? 'removed' : 'same';
    try {
      if (empty) store.remove();
      else store.write(JSON.stringify({ v: NIGHT_V, at: now(), ...night }));
    } catch (e) {
      const why = e.code || e.name;
      if (failing !== why) console.log('night: cannot write (' + why + ')');
      failing = why;
      return 'failed';
    }
    if (failing) console.log('night: writing again');
    failing = null;
    lastText = text;
    return empty ? 'removed' : 'written';
  }

  // Every saveEveryMs, written if it changed: an idle relay writes nothing.
  const keeper = store ? setInterval(() => safely('save', () => {
    const wrote = save();
    if (wrote !== 'failed' && (keeping?.().kept ?? true)) unkeptAt = 0; else unkeptAt ||= now();
    const said = JSON.stringify(keepingOut());
    if (said === keptSaid) return;
    keptSaid = said;
    for (const r of rooms.values()) saidTo(r);
  }), saveEveryMs) : null;

  if (saved) restoreNight(saved);
  clearClips();

  return new Promise((resolve) => {
    server.listen(port, host, () => resolve({
      port: server.address().port,
      rooms,
      /** How many handles the rooms hold between them now (relay/room.js, handleLedger): a count for the tests. */
      handlesHeld: () => handles.held,
      /** The public key staff devices subscribe with (base64url): the page has it from its sign-in answer. */
      pushKey: pusher.publicKey,
      /** For tests: run the sweep — clips, wristbands, the band-alone hour, 06:00, old attempts — as if the clock read `at`. */
      expire,
      /** For tests: time out pairing checks and redraw every wristband as if the clock read `at`. */
      tickBands,
      /** For tests: work out who is near whom now, as the relay does every NEAR_TICK_MS. */
      tickNear,
      /** For tests: how many wristband records the relay is holding. */
      bandCount: () => bands.size,
      /** For tests: how many venue rooms the relay is holding. */
      roomCount: () => rooms.size,
      /** For tests: the bytes of video held in memory, every room's clips together. */
      clipBytes,
      /** For tests: the endpoints a venue's staff devices are held for, oldest first, whatever their night. */
      pushedTo: (key) => [...tokens.values()].filter((t) => t.key === key && t.push).sort((a, b) => a.push.at - b.push.at)
        .map((t) => t.push.endpoint),
      /** Writes the night now, as the relay does every saveEveryMs: 'off', 'same', 'written', 'removed' (no night, no file) or 'failed'. */
      save,
      close: () => new Promise((done) => {
        closing = true;
        clearInterval(beat);
        clearInterval(sweep);
        clearInterval(lights);
        clearInterval(nearly);
        clearInterval(telling);
        clearInterval(loading);
        meter?.stop();
        clearInterval(keeper);
        for (const w of alerts.values()) clearTimeout(w.timer);
        // Written before a socket closes, so a wristband still worn is written worn (§2).
        safely('save', () => save());
        for (const r of rooms.values()) {
          for (const t of r.left.values()) clearTimeout(t);
          clearTimeout(r.due);
          clearTimeout(r.late);
        }
        for (const ws of wss.clients) ws.terminate();
        // A clip still being written lands before the relay is called closed: the next start looks for it.
        wss.close(() => server.close(() => Promise.resolve(disk?.settled()).finally(() => done())));
      }),
    }));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  // The night's file: NIGHT_FILE, on Fly /data/night.json (fly.toml); without it, the night is in memory only.
  const nightFile = process.env.NIGHT_FILE || undefined;
  if (!nightFile) console.log('night: in memory only');
  // The keys staff devices' notifications are signed with: PUSH_KEYS_FILE, on Fly /data/push-keys.json.
  const pushKeysFile = process.env.PUSH_KEYS_FILE || undefined;
  if (!pushKeysFile) console.log('push: keys in memory only');
  // How often the relay says its load while anyone is on it: LOAD_EVERY_MS milliseconds, a minute when unset or not a
  // number a timer can count (Node would run a longer one every millisecond), and 0 for none. The first line says what
  // this machine allows; docs/show-night.md reads the rest.
  const loadEveryMs = /^\d+$/.test(process.env.LOAD_EVERY_MS ?? '') && Number(process.env.LOAD_EVERY_MS) <= 2 ** 31 - 1
    ? Number(process.env.LOAD_EVERY_MS) : 60_000;
  if (loadEveryMs) console.log(startLine());
  // The phone app's policy: APP_CSP is 'full' (also when unset or empty) or 'framing-only', the rule the live app ran under
  // before its policy was tried on an iPhone, which fly.toml keeps until it has been. Anything else stops the start.
  const appCsp = process.env.APP_CSP || 'full';
  const relay = await createRelay({
    // A number, 0 included (any free port); 8790 when unset.
    port: /^\d+$/.test(process.env.PORT ?? '') ? Number(process.env.PORT) : 8790,
    nightTz: process.env.NIGHT_TZ || undefined,
    clientIpHeader: process.env.CLIENT_IP_HEADER ? process.env.CLIENT_IP_HEADER.toLowerCase() : undefined,
    nightFile,
    pushKeysFile,
    loadEveryMs,
    appCsp,
    // How many people one room takes: a whole number of ten or more, or the usual.
    peopleMax: /^[1-9]\d{1,5}$/.test(process.env.PEOPLE_MAX ?? '') ? Number(process.env.PEOPLE_MAX) : undefined,
  });
  console.log(appCsp === 'full' ? 'app policy: full' : 'app policy: the framing rule only (APP_CSP=framing-only)');
  console.log('ON THE BEAT relay on http://localhost:' + relay.port + '/');
  // Fly stops the machine with SIGINT on a deploy or a restart, and allows 5 s: the night is written before a
  // socket closes, and the process is gone within 3 s whatever the sockets do
  // (docs/superpowers/specs/2026-09-29-restart-persistence-design.md §2).
  const stop = () => {
    const how = relay.save();
    if (how === 'written' || how === 'same') console.log('night: written on stop');
    if (how === 'removed') console.log('night: nothing to keep on stop');
    if (how === 'failed') console.log('night: not written on stop');
    setTimeout(() => process.exit(0), 3000).unref();
    relay.close().then(() => process.exit(0));
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
