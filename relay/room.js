// ON THE BEAT — one venue, one night, and what each person in it may see.
//
// This file is the product's promises, as code. Everything a phone is shown
// comes out of viewFor(), and viewFor() is where the four promises are kept:
//
//   1. Nobody sees where you are. A person carries a BAND — `in this room`,
//      `near the bar`, `by the stage`, `somewhere out the back` — and nothing
//      finer, ever. There is no position here to leak. Only a marker the
//      venue put up, heard clearly by the person's own wristband, names a
//      band other than `in this room`. What wristbands hear of each other only
//      takes people off SAY HI's list, and what they heard never leaves the room.
//   2. No name and no photo until you both say yes. Before a mutual yes a
//      person is a handle, a band and at most the track they picked. Handles
//      are per viewer: the same person has a different handle on every phone,
//      so two phones cannot compare notes about who is who.
//   3. One tap makes you invisible. An invisible person is in nobody's lists,
//      and sees nobody's either, until they turn it back on themselves.
//   4. If someone declines, you never see each other again tonight. The
//      decline here is Block: instant, silent, permanent for the night, and
//      both ways. It outlives leaving the room, so a phone that slept in a
//      pocket for ten minutes does not come back unblocked.
//
// What each kind of yes shows the other side, before it is returned:
//
//   - A wave (SAY HI) is seen by the person waved at, as a blue dot on a row
//     that is still only a band, and on their wristband as a short call and a
//     count of who waits. That is what makes waving back possible.
//   - A like (FIRST SONG?) is never shown. It was for an answer, not a face.
//   - A dance back (LET'S DANCE!) is a clip sent straight to one person, so
//     they see it — five seconds of someone dancing, with no name on it.
//
// None of them is ever reported as declined. A yes that is not returned just
// never becomes a match.
//
// A report goes to the venue's own team and to nobody in the room. staffReports() is all the team is shown: the
// person reported only as a tag the relay makes, their band then and now, and the reporter's own words — never
// a name, a contact, a handle, or who reported.
//
// It holds nothing past the night: a room is a Map in memory. dump() is how
// the relay writes it to its night file so a restart carries the night on, and
// that file never outlives the night either
// (docs/superpowers/specs/2026-09-29-restart-persistence-design.md). Pure and
// synchronous — no sockets, no clock of its own — so the promises can be
// tested without a network.

import { createHash, randomBytes, randomInt } from 'node:crypto';
import { cleanCode, meetingOpen, newCode, ON_WAY_EARLY_MS, trackKey } from './band.js';
import { INTENTS } from './cards.js';
import { kindOf, REPLY_MAX, REPORT_KINDS } from './report-kinds.js';
import { pronounOf, tonguesOf, waysOf } from './ways.js';
import { NO_HOUSE } from './house.js';
import { HANDED_MAX, HANDED_TEXT, INFO_MAX, INFO_TOPICS, WAIT_LEVELS, WAIT_PLACES, waitsNow } from './venue-info.js';
import { QUIZ_DEAL, dealOf, quizFault, quizHash, quizOf } from './quiz.js';
import { QUIZ_WRITTEN_MIN } from './quiz-size.js';

export { INTENTS };
export const BANDS = ['in this room', 'near the bar', 'by the stage', 'somewhere out the back'];
export const SPOTS = ["by the merch stand — it's the quietest corner", 'at the end of the bar, by the water', 'by the cloakroom'];

const NAME_MAX = 24;
const EARLY_MAX = 50;          // blocks said of somebody who is not here, kept a person until they are
const CONTACT_MAX = 60;
const TRACK_MAX = 60;
const REPORTS_MAX = 1000;      // the newest kept a venue, handled ones dropped first, for its staff page (relay/server.js reportsTo())
const QUOTES = 5;              // of somebody's own messages, the most a report about them can carry
const MORE_MAX = 3;            // times a report may be added to
const WHY_MAX = 200;           // a reporter's few words for the venue team
const EARLIER_KEPT = 4;        // notices before the one that stands, still to be read on a phone
export const NOTICE_MAX = 140; // a notice from the venue's staff to every phone there

export const BACK_WHERE_MAX = 60;   // where to hand a wristband in, in staff's words
export const QUIET_MINS = [30, 60, 90];   // how long a quiet set may be called for
const WANTED_MAX = 3;              // the most picked tracks, as the wall lists them
const PLAN_LATE_MS = 10 * 60_000;     // a planned notice this long past its time is dropped, not sent
const CARD_PLANS_MAX = 4;             // times tonight at which cards close or open by themselves
const LOG_MAX = 60;                  // changes the team made, remembered for the team
const BOARD_MAX = 30;                // lines on the team's own board at once
const REPLY_GAP_MS = 10_000;       // the same words to the same person again
const TEAM_NOTE_MAX = 140;         // the team's own words on a report
const HELP_AGAIN_MS = 2 * 60_000;  // an ask for help, or an urgent report, that nobody answered is said to the team again this often
const HELP_AGAIN_MAX = 3;          // and this many times
const TEAM_NAME_MAX = 16;          // what somebody on the venue's team goes by on the staff page
const SLIP_MS = 60_000;          // HANDLED, and REOPEN within this: it was a slip, and whoever was going still is
const GOING_LONG_MS = 5 * 60_000;   // on the way for this long and not handled: the team's devices are called once more (LONG_MS on the page)
const GOING_MAX = 8;           // so many of the team are listed as on the way to one ask for help
const DUO_WORDS = ['ok?', 'good', 'come', 'wait', 'going'];
const DUO_WORD_MS = 10_000;
const DUO_AT_MS = 10 * 60_000;
const DUO_CODE_MS = 10 * 60_000;   // a friend has this long to type the letters
const DUO_ASK_MS = 2 * 60_000;     // and this long to say the numbers are the same
const DUO_TRIES = 6;               // letters typed in DUO_TRIES_MS, a person
const DUO_TRIES_MS = 10 * 60_000;
export const LIST_MAX = 40;    // the rows of a list one phone is sent at a time
export const SHOW_FOR = [15, 30, 60];   // minutes a card can be shown for before it puts itself away
const LOOK_EACH = 12;          // changes to it a night
const LOOK_GAP_MS = 5000;
const WIPE_GAP_MS = 5000;      // two taps on the same button are one
const AGAIN_MAX = 2;           // times a meeting's number is brought back
const MOVE_EACH = 4;           // asks to move one meeting, a person
const MOVE_AFTER_NO_MS = 2 * 60_000;
const LOOK_MAX = 40;           // how the people you met will know you: a few words
const MOVE_AHEAD_MS = 8 * 3_600_000;   // a meeting is moved within the night
const MOVE_GAP_MS = 5000;      // between two asks by the same person
const REPORTED_KEPT = 5;       // the newest of a person's own reports their phone is told about, besides an ask for help still open
export const FEW = 5;                 // a count under this is never said to staff as a number
const GO_AHEAD_MS = 12 * 3600_000;    // a time to go is at most this far off (app/lib/goby.js)
const GO_SAID_MS = 15 * 60_000;       // and is said for this long once it has come
const WORDS_GAP_MS = 20_000;   // changed words of an open ask for help call the team at most this often,
const WORDS_MAX = 8;           // and this many times
const PASSED_MAX = 60;         // people one person may take off their own lists, a night (app/lib/passed.js)
export const PLANS_MAX = 6;    // notices waiting for their time, a venue
export const PLAN_AHEAD_MS = 12 * 3_600_000;

// A meeting of more than two: a newcomer joins only when everyone in it says yes, and the group holds GROUP_MAX.
export const GROUP_MAX = 4;
export const JOIN_MS = 10 * 60_000;   // an ask to let someone join that nobody answers runs out after this

// The show's times, in the night's order, as a shows file writes them.
export const TIME_KEYS = ['doors', 'support', 'break', 'headline', 'end'];

// A venue card: what the people at an unlisted gig say it is (docs/superpowers/specs/2026-10-13-venue-cards-design.md).
export const CARD_TEXT = { venue: 80, act: 60 };
export const CARD_FIELDS = ['venue', 'act', ...TIME_KEYS];
const WRONG_TO_CLEAR = 2;
const place = (x, lim) => (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= lim ? Math.round(x * 1000) / 1000 : null);
const cardText = (v, max) => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\p{C}/gu, '').trim();
  return t && t.length <= max ? t : null;
};

// Near (docs/superpowers/specs/2026-09-26-wrist-near-design.md §2).
/** How long a practice lasts once it was last said: a phone closed mid-practice does not hide anyone all night. */
export const PRACTICE_MS = 5 * 60_000;
export const HEARD_MS = 30_000;   // what a band heard, and that it listened at all, counts this long
export const NEAR_FIVE = 5;       // of the people wearing a band, the most a list shows
export const NEAR_KEEP = 10;      // one of the five stays while still among this many heard most strongly

// Markers (docs/superpowers/specs/2026-09-27-wrist-markers-design.md §3): the band each area names.
export const MARKS = { bar: 'near the bar', stage: 'by the stage', back: 'somewhere out the back' };
export const MARK_FLOOR = -56;    // dBm: the loudest marker names a person's band if heard this loud or louder
const MARK_QUIET_MS = 10 * 60_000;   // a marker no band has heard for this long is said to be quiet
export const MARK_HOLD = 4;       // dB: a band holds this far under the floor, and until another is this much louder

/** The middle of some readings, or null for none. */
const median = (list) => {
  const s = list.map((x) => x.rssi).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

/** A pair's key, the same whichever way round it is asked. */
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

/** A clock time as the night reads it, in minutes: before 06:00 is after midnight. Null for anything but HH:MM. */
const nightMinsOf = (hhmm) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return null;
  const t = Number(m[1]) * 60 + Number(m[2]);
  return t < 360 ? t + 1440 : t;
};

/** The five times, each HH:MM and none before the one ahead of it in the night, or null. */
/**
 * The cards a venue closed for tonight, as staff sent them: known ids, each once, in the table's order, never every
 * card. [] for none closed; null for anything else, which changes nothing.
 */
export function closedOf(list) {
  if (!Array.isArray(list) || !list.every((id) => INTENTS.includes(id))) return null;
  const ids = INTENTS.filter((id) => list.includes(id));
  return ids.length < INTENTS.length ? ids : null;
}

export function timesOf(t) {
  if (!t || typeof t !== 'object') return null;
  const out = {};
  let last = -1;
  for (const k of TIME_KEYS) {
    const n = typeof t[k] === 'string' ? nightMinsOf(t[k]) : null;
    if (n === null || n < last) return null;
    last = n;
    out[k] = t[k];
  }
  return out;
}

/**
 * How many handles (a viewer's name for one other person) a relay's rooms may hold between them. A room works each one out
 * once and keeps it, which is cheaper than hashing every pair every push, but the pairs are the square of the room: measured
 * 1 Oct 2026 at about 62 bytes each, so 500 people hold 15 MB, 1000 hold 58 MB and 1500 hold 151 MB, where the Fly machine
 * gives its process 207 MB and nothing stops a venue reaching those sizes. The ledger is the one number every room of a relay
 * spends from; a pair past it is worked out each time it is asked for, as it was before any were held, and shows the same
 * handle. 400,000 pairs is about 25 MB: a room of 630 people, or more rooms of fewer.
 */
export const HANDLES_MAX = 400_000;
export const handleLedger = (max = HANDLES_MAX) => ({ held: 0, max });

// LET'S FINISH: after a not yet, the one who asked waits this long to ask again, and asks a meeting this often at most.
export const FINISH_AGAIN_MS = 2 * 60_000;
export const FINISH_ASKS = 3;
/** Telling each other where you are, between MEET and FOUND: a few words a note, one every NOTE_GAP_MS, NOTE_EACH a
 * person in a meeting, and the last NOTES_KEPT of them. */
export const NOTE_MAX = 60;
export const NOTE_GAP_MS = 1500;
export const NOTE_EACH = 20;
const NOTES_KEPT = 20;

export function createRoom({
  now = () => Date.now(),
  salt = randomBytes(16).toString('hex'),
  // Quiet corners the venue suggests for a first hello. The first one free
  // goes to each new match, in order.
  spots = SPOTS,
  // What the venue's entry in the shows file says of it (house.js): staff's own word tonight stands over each.
  house = NO_HOUSE,
  // On a seated night, when people here can next leave their row, in ms; null when they can now, or nobody knows.
  gapAt = () => null,
  // Tonight's LET'S GUESS questions, with their answers, as relay/quiz.js keeps them; null for a show with none.
  quiz: listed = null,
  // Where someone new starts counting their revs: a random point, so two
  // people's revs are all but never equal, and a set chosen while a wristband
  // was someone else's cannot name this person's rev and land on them.
  firstRev = () => randomInt(2 ** 31) + 1,
  // A room's dump() from before a restart: the room comes back as it was
  // (docs/superpowers/specs/2026-09-29-restart-persistence-design.md §1).
  restore = null,
  // Which of the restored dump's clip refs came back with their video: the others restore as no clip, as every one did
  // before clips were kept across a restart.
  clipKept = () => false,
  // What a clip ref holds, as the relay kept it: 'photo' for a posed photo, else 'clip' (dance-or-pose spec §2).
  clipKind = () => 'clip',
  // The budget of held handles this room spends from (handleLedger): a relay gives all its rooms the one, and a room made
  // alone gets its own.
  ledger = handleLedger(),
} = {}) {
  // Handles come from the salt, so a room carried across a restart keeps the one it had.
  if (restore) salt = restore.salt;
  const people = new Map();   // id -> person
  const blocks = new Map();   // id -> Set of ids they blocked; outlives leave()
  const early = new Map();    // id -> the handles they blocked that are nobody's here yet: settled as people come in
  // 'a>b' -> its number: a waved at b (SAY HI). The number is the time it was made, and at least one past
  // the last wave b was sent, so a wristband that kept the number it last called for is called by the next.
  const waves = new Map();
  // Of those, the quiet ones ('a>b'): b is not told, on any screen or wrist, unless b waves at a too, and then it is a match.
  const quietWaves = new Set();
  const latest = new Map();   // id -> the number of the last wave they were sent; outlives leave()
  const likes = new Map();    // 'a>b' -> true: a liked b's pick (FIRST SONG?)
  const dances = new Map();   // 'a>b' -> clip ref: a danced back to b (LET'S DANCE!)
  const answers = new Map();  // id -> [option, ...] in the order of their deal (LET'S GUESS); outlives leave(), as likes do
  const lastAnswer = new Map();  // id -> when they last answered: what their band plays; a restart forgets it, on purpose
  // The questions in play: the show's own, or, where it came with none, what its staff wrote tonight ({ list, at }).
  let written = null;
  let quiz = listed;
  const deals = new Map();    // id -> their deal (relay/quiz.js dealOf), worked out once: it never changes for them
  const dealFor = (id) => {
    let d = deals.get(id);
    if (!d) deals.set(id, (d = dealOf(quiz, id)));
    return d;
  };
  const teams = new Map();    // 'a>b' -> true: a asked b to team up (LET'S GUESS)
  const matches = new Map();  // pairKey -> match
  // Asks to let someone join a meeting: id -> { id, group, who, via, intent, at, yes: [ids], state, doneAt }, state
  // 'open' until everyone in it said yes ('in') or one said no ('no'). Kept once answered, so the same person is
  // never asked about again for that group, and the newcomer is told how it went.
  const joins = new Map();
  // A meeting's notes, by group: [{ by, text, at }]; and each person's ration in it, by group + '>' + id. Kept in
  // memory only, never in the night file, and gone once nobody in the meeting has anything left to find.
  const notes = new Map();
  const wiped = new Map();    // id -> when staff last took down what they had put up
  const moves = new Map();    // group -> an ask to meet at another time or spot: { by, at, when, spot, yes }
  const moveBy = new Map();   // group + '>' + id -> how many asks somebody made in it, and when the last
  let nextMove = 1;
  const lookBy = new Map();   // id -> how often they changed how they will be known tonight, and when the last
  const taken = new Map();    // 'a>b' -> the number of a wave taken back: waving again is not a new wave
  const stayed = new Map();   // group -> the last ask somebody said no to: { by, at }, told to the one who asked
  const duoPoints = new Map(); // id -> the spot the two go to if they lose each other: the same under both ids
  const duoWords = new Map();  // id -> the last word they said to that friend: { word, at }
  const duos = new Map();      // id -> the friend they came with, both ways
  const duoCodes = new Map();  // four letters -> { id, at }
  const duoAsks = new Map();   // ask id -> { to, from, number, at }
  const duoTries = new Map();  // id -> when they typed letters
  const metName = new Map();   // id -> the name a friend goes by, for while they are out of the room
  let nextDuo = 1;
  const turns = new Map();    // id + '|' + list -> which of a long list a phone is sent: { ids, at }
  const goBy = new Map();     // id -> when they mean to leave, said by themself and told to nobody else
  const timers = new Map();   // id -> when the card they are showing puts itself away
  const looks = new Map();    // id -> how the people they met will know them
  const pronouns = new Map(); // id -> how they would like to be spoken of: for the people they matched with, said again by their phone
  const tongues = new Map();  // id -> the languages they speak or sign: the same
  const ways = new Map();     // id -> what helps them (ways.js): said by their phone at each join, and never written down
  const noteBy = new Map();
  let nextJoin = 1;
  // id -> what the room keeps of someone who left tonight: their last rev, so a
  // person made again never reuses one, and whether they were NOT NOW, so they
  // come back as they left. Outlives leave(), as blocks do.
  const tombs = new Map();
  // A match a block ended: its id -> the two in it, kept so the one blocked can still report the other (F12).
  const ended = new Map();
  const reports = [];         // oldest first: { id, at, from, about, aboutBand, fromBand, why, handledAt }
  // FIRST SONG?'s answer, as the venue's staff named it: { track, at }, or null until they do. Everyone sees it.
  let opener = null;
  // A notice the venue's staff sent every phone here: { text, at }, or null. Only the latest stands.
  let notice = null;
  let loudRead = new Set();   // who said they have read the important notice that stands
  let earlier = [];             // the ones before it tonight, oldest first
  // GOOD TO KNOW, as the venue's staff wrote it: topic -> { text, at }.
  let info = {};
  let finds = {};                 // spot -> { text, at }: how to find it, in the venue's words
  // The show's times as the venue's staff moved them: the five, and when, or null while they stand as listed.
  let times = null;
  // The venue card, for a room nobody listed: { fields, lat, lon, at, wrong: { field: [ids] }, hidden }, or null.
  let card = null;
  // The cards the venue's staff closed for tonight, and when: { cards, at }, or null while every card is open.
  let closed = null;
  // A quiet set, as staff called it: until when, or 0. Phones do not buzz, and wristbands are silent, steady and dimmer.
  let quietTill = 0;
  let quietNext = null;   // one planned for later tonight: { at, mins }
  // Where people meet, as staff keep it tonight: { shut: [spots], easy: [step-free ones], at }, or null.
  let places = null;
  // A seated night, as staff said it: when, or 0. New meetings are then for the break or the end, not the middle of a song.
  let pausedAt = 0;     // staff stopped the app for now, for something that matters more: nobody is on a list and nothing new begins
  let seatedAt = 0;
  let unseatedAt = 0;   // when staff said a show listed as seated is not, tonight
  // Staff asked for the wristbands back: { where, at }, or null.
  let bandsBack = null;
  let handed = [];   // [{ id, text, at }]: lost things that are with the team, oldest first
  let nextHanded = 1;
  let waits = [];   // [{ place, level, at }]: how long the wait is, as staff last said
  const between = new Set();   // who would rather meet between the sets than during one, kept the same way
  const justTwo = new Set();   // who would rather not have anyone join their meetings, kept the same way
  // Who asked that no guest be shown their area. In the night's file, unlike the rest: after a restart nobody may see it in
  // the seconds before their phone is back to say so again.
  const noArea = new Set();
  const helpLow = new Set();   // whose every ask for help is kept off their own screens, from the wrist too: kept as noArea is
  const watching = new Map();     // person -> the cards they asked to be told of the first person on: the same
  const passes = new Map();       // person -> the handles they would rather not see tonight (NOT FOR ME): said by their phone, never told to anyone
  const staffedFor = new Set();   // who would rather meet where the venue's staff can see: the same
  const quieterFor = new Set();   // who would rather meet somewhere quieter: the same
  const stepFree = new Set();  // who asked for step-free spots only: said by their phone each time it joins, never written down
  // Notices staff wrote for later tonight, soonest first: { id, text, at }, at the time each goes out.
  let plans = [];
  // The team's own board, for whoever is on next: { id, by, text, at }, newest last. No phone is ever sent it.
  let teamLines = [];
  let cardPlans = [];             // [{ cards, at }]: what the team closes later tonight
  let teamLog = [];               // what the team changed tonight: { id, at, kind, text? }, for its own page alone
  let nextLine = 1;
  let nextPlan = 1;
  // People the venue's staff took off the app for tonight, and when. Outlives leave(), as blocks do.
  const benched = new Map();
  // LET'S GUESS is closed where the show has no quiz: there is nothing to answer.
  const isClosed = (id) => !!closed?.cards.includes(id) || (id === 'guess' && !quiz);
  // Never every card: a list that, with LET'S GUESS closed for want of a quiz, would leave none open.
  const leavesNone = (ids) => INTENTS.every((c) => ids.includes(c) || (c === 'guess' && !quiz));
  let nextReport = 1;
  let nextMatch = 1;
  // A match's id carries this room's own mark, so it is never another night's: a phone keeps its matches by id, and a
  // relay that lost its night (no NIGHT_FILE, a lost volume) counts from 1 again. A room carried across a restart is the
  // same room, and keeps its mark; a dump from before there was one gets a new mark, and its count goes on.
  let era = randomBytes(4).toString('hex');
  // Near: what each person's wristband heard, never shown to anyone. 'a>b' -> [{ at, rssi }], a's band
  // hearing b's — each person's own band only, so a band that lies moves no list but its own person's;
  // id -> { at, ch }, when their band last reported and on which Wi-Fi
  // channel; id -> the five nearTick() last worked out for them; id -> area -> [{ at, rssi }], the
  // markers their band heard.
  const samples = new Map();
  const listening = new Map();
  const fives = new Map();
  const marked = new Map();
  // Each area's marker tonight: when any band last heard it, and when one last heard it loud enough to name its area.
  const markers = new Map();
  const markFloor = house.markFloor ?? MARK_FLOOR;

  if (restore) {
    if (!Number.isInteger(restore.nextReport) || !Number.isInteger(restore.nextMatch)) throw new TypeError('not a room dump');
    const kept = (ref) => (typeof ref === 'string' && clipKept(ref) ? ref : null);
    // A floor clip comes back only if its video did.
    const floorOf = (c) => (c && kept(c.ref) && Number.isFinite(c.at) ? { ref: c.ref, at: c.at } : null);
    for (const p of restore.people) people.set(p.id, { ...p, clip: floorOf(p.clip) });
    for (const [id, ids] of restore.blocks) blocks.set(id, new Set(ids));
    for (const [k, n] of restore.waves) waves.set(k, n);
    for (const k of Array.isArray(restore.quietWaves) ? restore.quietWaves : []) if (waves.has(k)) quietWaves.add(k);
    for (const [id, n] of restore.latest) latest.set(id, n);
    for (const k of restore.likes) likes.set(k, true);
    // A dance back comes back as the yes it was, and with its clip only if its video did. A file from before clips
    // were kept has no danceClips.
    for (const k of restore.dances) dances.set(k, null);
    for (const [k, ref] of Array.isArray(restore.danceClips) ? restore.danceClips : []) if (dances.has(k)) dances.set(k, kept(ref));
    for (const m of restore.matches) matches.set(pairKey(m.a, m.b), m);
    // A file from before groups has no asks to join.
    for (const j of Array.isArray(restore.joins) ? restore.joins : []) {
      if (j && typeof j.id === 'string' && typeof j.group === 'string' && Array.isArray(j.yes)) joins.set(j.id, { ...j, yes: [...j.yes] });
    }
    if (Number.isInteger(restore.nextJoin)) nextJoin = restore.nextJoin;
    // A file from before F12 has none.
    for (const e of Array.isArray(restore.ended) ? restore.ended : []) if (e && typeof e.id === 'string') ended.set(e.id, { a: e.a, b: e.b });
    for (const [id, tomb] of restore.tombs) tombs.set(id, tomb);
    reports.push(...restore.reports);
    nextReport = restore.nextReport;
    nextMatch = restore.nextMatch;
    if (typeof restore.era === 'string' && /^[0-9a-f]{8}$/.test(restore.era)) era = restore.era;
    // A file from before there was an opener has none.
    const o = restore.opener;
    if (o && typeof o.track === 'string' && o.track && Number.isFinite(o.at)) opener = { track: clip(o.track, TRACK_MAX), at: o.at };
    // Nor, from before there were these, a notice or moved times.
    for (const [k, x] of Object.entries(restore.finds ?? {})) if (spots.includes(k) && typeof x?.text === 'string' && Number.isFinite(x.at)) finds[k] = { text: clip(x.text, INFO_MAX), at: x.at };
    for (const [k, x] of Object.entries(restore.info ?? {})) {
      if (Object.hasOwn(INFO_TOPICS, k) && typeof x?.text === 'string' && Number.isFinite(x.at)) info[k] = { text: clip(x.text, INFO_MAX), at: x.at };
    }
    const n = restore.notice;
    if (n && typeof n.text === 'string' && n.text && Number.isFinite(n.at)) notice = { text: clip(n.text, NOTICE_MAX), ...(typeof n.zh === 'string' && n.zh ? { zh: clip(n.zh, NOTICE_MAX) } : {}), ...(n.loud === true ? { loud: true } : {}), at: n.at };
    for (const id of Array.isArray(restore.helpLow) ? restore.helpLow : []) if (typeof id === 'string') helpLow.add(id);
    for (const id of Array.isArray(restore.noArea) ? restore.noArea : []) if (typeof id === 'string') noArea.add(id);
    earlier = (Array.isArray(restore.earlier) ? restore.earlier : []).filter((x) => typeof x?.text === 'string' && x.text && Number.isFinite(x.at)).slice(-EARLIER_KEPT)
      .map((x) => ({ text: clip(x.text, NOTICE_MAX), ...(typeof x.zh === 'string' && x.zh ? { zh: clip(x.zh, NOTICE_MAX) } : {}), at: x.at }));
    const t = timesOf(restore.times);
    if (t && Number.isFinite(restore.times.at)) times = { ...t, at: restore.times.at };
    if (Number.isFinite(restore.quietTill)) quietTill = restore.quietTill;
    if (Number.isFinite(restore.quietNext?.at) && QUIET_MINS.includes(restore.quietNext.mins)) quietNext = { at: restore.quietNext.at, mins: restore.quietNext.mins };
    if (Number.isFinite(restore.pausedAt)) pausedAt = restore.pausedAt;
    if (Number.isFinite(restore.seatedAt)) seatedAt = restore.seatedAt;
    if (Number.isFinite(restore.unseatedAt)) unseatedAt = restore.unseatedAt;
    handed = (Array.isArray(restore.handed) ? restore.handed : []).filter((x) => x && typeof x.id === 'string' && typeof x.text === 'string' && Number.isFinite(x.at)).slice(-HANDED_MAX);
    nextHanded = handed.reduce((n, x) => Math.max(n, Number(x.id.slice(1)) + 1 || n), 1);
    waits = waitsNow(Array.isArray(restore.waits) ? restore.waits : [], now());
    if (typeof restore.bandsBack?.where === 'string' && Number.isFinite(restore.bandsBack.at)) bandsBack = { where: clip(restore.bandsBack.where, BACK_WHERE_MAX), at: restore.bandsBack.at };
    if (Number.isFinite(restore.places?.at)) places = placesOf(restore.places.shut, restore.places.easy, restore.places.quieter ?? house.quieter, restore.places.at, restore.places.staffed ?? house.staffed ?? []);
    // Nor closed cards. A card the file names that this build does not have is not closed here.
    const c = restore.closed;
    const shut = c && Array.isArray(c.cards) ? closedOf(c.cards.filter((id) => INTENTS.includes(id))) : null;
    if (shut?.length && !leavesNone(shut) && Number.isFinite(c.at)) closed = { cards: shut, at: c.at };
    // Nor, from before venue cards, a card.
    const v = restore.card;
    if (v && typeof v === 'object' && v.fields && typeof v.fields.venue === 'string') {
      card = { fields: { ...v.fields }, lat: v.lat ?? null, lon: v.lon ?? null, at: Number(v.at) || 0, wrong: { ...(v.wrong || {}) }, hidden: !!v.hidden };
    }
    loudRead = new Set((Array.isArray(restore.loudRead) ? restore.loudRead : []).filter((id) => typeof id === 'string'));
    // Nor, from before these, notices for later and people taken off the app.
    plans = (Array.isArray(restore.plans) ? restore.plans : []).filter((x) => x && typeof x.text === 'string' && Number.isFinite(x.at));
    cardPlans = (Array.isArray(restore.cardPlans) ? restore.cardPlans : []).filter((x) => closedOf(x?.cards) && Number.isFinite(x.at)).slice(0, CARD_PLANS_MAX);
    teamLog = (Array.isArray(restore.teamLog) ? restore.teamLog : []).filter((x) => x && Number.isInteger(x.id) && typeof x.kind === 'string' && Number.isFinite(x.at)).slice(-LOG_MAX);
    teamLines = (Array.isArray(restore.teamBoard) ? restore.teamBoard : []).filter((x) => x && typeof x.text === 'string' && Number.isFinite(x.at)).slice(-BOARD_MAX);
    nextLine = teamLines.reduce((n, x) => Math.max(n, Number(String(x.id).slice(1)) + 1 || n), 1);
    nextPlan = plans.reduce((n, x) => Math.max(n, Number(String(x.id).slice(1)) + 1 || n), 1);
    for (const [k, n] of Array.isArray(restore.taken) ? restore.taken : []) if (Number.isFinite(n)) taken.set(k, n);
    for (const [a, b] of Array.isArray(restore.duos) ? restore.duos : []) if (typeof a === 'string' && typeof b === 'string') duos.set(a, b);
    for (const [id, x] of Array.isArray(restore.duoPoints) ? restore.duoPoints : []) if (duos.has(id) && spots.includes(x)) duoPoints.set(id, x);
    for (const [id, at] of Array.isArray(restore.goBy) ? restore.goBy : []) if (Number.isFinite(at)) goBy.set(id, at);
    for (const [id, until] of Array.isArray(restore.timers) ? restore.timers : []) if (Number.isFinite(until)) timers.set(id, until);
    for (const [id, at] of Array.isArray(restore.benched) ? restore.benched : []) if (typeof id === 'string') benched.set(id, at);
    if (!listed && Number.isFinite(restore.written?.at) && !quizFault(restore.written.list)) {
      written = { list: quizOf(restore.written.list), at: restore.written.at };
      quiz = written.list;
    }
    // Answers are for the quiz they were given against: a corrected quiz starts everyone again.
    // And for the deal they were asked in: answers saved before deals, or with another size of deal, are in another order.
    if (quiz && restore.quizHash === quizHash(quiz) && restore.quizDeal === QUIZ_DEAL) {
      for (const [id, list] of Array.isArray(restore.answers) ? restore.answers : []) {
        if (typeof id === 'string' && Array.isArray(list)) answers.set(id, list.filter((c) => Number.isInteger(c) && c >= 0 && c <= 3).slice(0, dealFor(id).length));
      }
      for (const k of Array.isArray(restore.teams) ? restore.teams : []) if (typeof k === 'string') teams.set(k, true);
    }
  }

  // A handle is a function of the salt and the two ids alone, and a push asks for P*P of them (every person's view of
  // everyone), so each pair is worked out once and held: hashing them again every push was a third of what a full room cost
  // (docs/show-night.md). leave() lets go of a person's pairs, so what is held never outgrows who is here, and dump() never
  // writes any of it down: a room carried across a restart works its handles out again, the same ones. What is held is
  // counted against the ledger, and a pair that finds it spent is worked out and not kept: the handle is the same either way.
  const handles = new Map();   // viewer -> Map(target -> handle)
  const handleOf = (viewer, target) => createHash('sha256').update(salt + '|' + viewer + '|' + target).digest('hex').slice(0, 10);
  const handle = (viewer, target) => {
    let row = handles.get(viewer);
    const kept = row?.get(target);
    if (kept !== undefined) return kept;
    const h = handleOf(viewer, target);
    if (ledger.held < ledger.max) {
      if (!row) handles.set(viewer, (row = new Map()));
      row.set(target, h);
      ledger.held += 1;
    }
    return h;
  };

  /** Which person a viewer means by a handle they were shown, or null. */
  function resolve(viewer, h) {
    for (const id of people.keys()) if (id !== viewer && handle(viewer, id) === h) return id;
    return null;
  }

  /**
   * The same for a block or a report, which hold for the night: also somebody who has left since, or whose phone went to
   * sleep, so neither is lost because they went first.
   */
  function resolveTonight(viewer, h) {
    const here = resolve(viewer, h);
    if (here) return here;
    for (const id of tombs.keys()) if (id !== viewer && !people.has(id) && handleOf(viewer, id) === h) return id;
    return null;
  }

  const blocked = (a, b) => !!(blocks.get(a)?.has(b) || blocks.get(b)?.has(a));
  /** May a see b at all? Present, not the same, and no block either way. */
  const canSee = (a, b) => a !== b && people.has(a) && people.has(b) && !blocked(a, b);
  // Practising (the wristband guide): until when, by person. Never in dump(): a restart ends it, and a phone still on
  // its practice screen says it again when it joins.
  const practising = new Map();
  const practises = (id) => (practising.get(id) ?? 0) > now();
  /** Is b showing anything to a right now? Not while invisible, nor while practising. */
  const shows = (a, b) => canSee(a, b) && !people.get(b).invisible && !practises(b);

  // ---------- LET'S GUESS: answers ----------
  // An answer is kept as the option's place in the quiz, in the order of the person's own deal.
  const doneOf = (id) => !!quiz && (answers.get(id)?.length ?? 0) >= dealFor(id).length;
  const scoreOf = (id) => {
    if (!quiz) return { right: 0, of: 0 };
    const deal = dealFor(id);
    return { right: (answers.get(id) ?? []).filter((c, i) => c === quiz[deal[i].q].answer).length, of: deal.length };
  };

  /** LET'S GUESS: a person's answer to the first question they have not answered, as the place they tapped. Final once given; true when taken. */
  function answer(id, q, choice) {
    if (!quiz || isClosed('guess') || !people.has(id)) return false;
    const list = answers.get(id) ?? [];
    const deal = dealFor(id);
    if (q !== list.length || q >= deal.length || !Number.isInteger(choice) || choice < 0 || choice > 3) return false;
    answers.set(id, [...list, deal[q].order[choice]]);
    lastAnswer.set(id, now());
    return true;
  }

  /**
   * In the room. A person made here starts invisible if they left invisible
   * tonight, or if their phone joined holding NOT NOW (`quiet`); for someone
   * already here, `quiet` is ignored, so an old NOT NOW cannot undo a newer
   * change from the wrist.
   */
  function join(id, { quiet = false } = {}) {
    if (!people.has(id)) {
      // In this room until a marker says otherwise (nearTick()).
      people.set(id, {
        id, name: '', contact: '', band: BANDS[0],
        armed: null, invisible: !!quiet || !!tombs.get(id)?.invisible || benched.has(id), pick: null, clip: null, joinedAt: now(),
        rev: tombs.has(id) ? tombs.get(id).rev + 1 : firstRev(), seq: 0, by: 'relay',
      });
      for (const [viewer, said] of early) if (viewer !== id && said.has(handleOf(viewer, id)) && said.delete(handleOf(viewer, id))) block(viewer, handleOf(viewer, id));
      // Back in a meeting someone asked to join while they were out: if all of them already said yes, it is done.
      for (const j of joins.values()) if (joinOpen(j) && inGroup(j.group).has(id)) settle(j);
    }
    return people.get(id);
  }

  /** Leaving the room ends broadcasting. Matches, yeses, blocks and NOT NOW stay for the night. */
  function leave(id) {
    const p = people.get(id);
    if (p) tombs.set(id, { rev: p.rev, invisible: p.invisible, joinedAt: p.joinedAt });
    // Somebody who asked for help and whose phone went dark: the team still has the last place it was.
    const asked = p && openHelp(id);
    if (asked) asked.lastBand = p.band;
    people.delete(id);
    practising.delete(id);
    // How they would rather meet is said again by their phone if they come back, so it is not kept while they are away.
    stepFree.delete(id);
    quieterFor.delete(id);
    staffedFor.delete(id);
    passes.delete(id);
    watching.delete(id);
    tongues.delete(id);
    pronouns.delete(id);
    justTwo.delete(id);
    between.delete(id);
    ways.delete(id);
    // Their handles go with them: the ones they were shown, and everyone else's of them.
    ledger.held -= handles.get(id)?.size ?? 0;
    handles.delete(id);
    for (const row of handles.values()) if (row.delete(id)) ledger.held -= 1;
  }

  /**
   * Their night is over: they leave, and everything the room kept of them goes with it — matches, yeses either way,
   * blocks either way, waves, and how they left. A person forgotten and joined again starts with nothing.
   */
  function forgetPerson(id) {
    leave(id);
    noArea.delete(id);
    helpLow.delete(id);
    tombs.delete(id);
    latest.delete(id);
    answers.delete(id);
    deals.delete(id);
    lastAnswer.delete(id);
    benched.delete(id);
    looks.delete(id);
    wiped.delete(id);
    timers.delete(id);
    goBy.delete(id);
    duoEnd(id);
    duoTries.delete(id);
    metName.delete(id);
    for (const [c, x] of [...duoCodes]) if (x.id === id) duoCodes.delete(c);
    for (const [k, a] of [...duoAsks]) if (a.to === id || a.from === id) duoAsks.delete(k);
    for (const k of [...turns.keys()]) if (k.startsWith(id + '|')) turns.delete(k);
    blocks.delete(id);
    for (const ids of blocks.values()) ids.delete(id);
    const theirs = (k) => k.split('>').includes(id);
    lookBy.delete(id);
    for (const map of [waves, quietWaves, taken, likes, dances, teams]) for (const k of [...map.keys()]) if (theirs(k)) map.delete(k);
    for (const [k, m] of [...matches]) if (m.a === id || m.b === id) matches.delete(k);
    for (const [k, e] of [...ended]) if (e.a === id || e.b === id) ended.delete(k);
    for (const [k, j] of [...joins]) if (j.who === id || j.via === id || j.yes.includes(id)) joins.delete(k);
    loudRead.delete(id);
    sweepNotes();   // what was written in a meeting that is gone now
  }

  /**
   * Everyone who has left and last joined at a time `isOver` says belongs to a night that has ended, forgotten as
   * forgetPerson forgets: their ids. A tomb from before tombs kept the time is kept, as every tomb was.
   */
  function forgetLeft(isOver) {
    const over = [...tombs].filter(([, t]) => Number.isFinite(t.joinedAt) && isOver(t.joinedAt)).map(([id]) => id);
    for (const id of over) forgetPerson(id);
    return over;
  }

  /**
   * Every change to armed or invisible, from anywhere, moves rev; `by` says who.
   * Each person counts only their own changes, so a rev says nothing about
   * anyone else in the room.
   */
  function changed(p, armed, invisible, by) {
    if (armed === p.armed && invisible === p.invisible) return;
    p.armed = armed;
    p.invisible = invisible;
    p.rev += 1;
    p.by = by;
    // Off the card they asked on, a newcomer is looking no more: their asks on it end.
    endAsks((j) => j.who === p.id && j.intent !== armed);
  }

  function setProfile(id, { name, contact } = {}) {
    const p = people.get(id);
    if (!p) return;
    if (name !== undefined) p.name = clip(name, NAME_MAX);
    if (p.name) metName.set(id, p.name);
    if (contact !== undefined) {
      p.contact = clip(contact, CONTACT_MAX);
      for (const m of matches.values()) if (m.keep[id]) m.contacts[id] = p.contact;
    }
  }

  /** Arming one intent disarms the others: a card that arms is a switch, not a checkbox. */
  function arm(id, intent, by = 'phone') {
    const p = people.get(id);
    if (!p) return;
    const armed = INTENTS.includes(intent) ? intent : null;
    if (armed && (pausedAt || isClosed(armed) || benched.has(id))) return;   // refused where it came from (fromPhone, the relay's set)
    if (armed !== p.armed) timers.delete(id);   // a time to show for is for the card it was set on
    p.was = null;   // a card chosen, or OFF, is what they come back on now (N3)
    changed(p, armed, armed ? false : p.invisible, by);
  }

  /** Shows the card they have on for `mins` more, then puts it away by itself; 0 takes the time back. */
  function showFor(id, mins) {
    const p = people.get(id);
    if (!p || !p.armed || p.invisible) return false;
    if (mins === 0) return timers.delete(id);
    if (!SHOW_FOR.includes(mins)) return false;
    timers.set(id, now() + mins * 60_000);
    return true;
  }

  /** How somebody would like to be spoken of, or null to say nothing. Only the people they matched with are told. */
  function setPronoun(id, k) {
    const next = pronounOf(k);
    if (!people.has(id) || (pronouns.get(id) ?? null) === next) return false;
    if (next) pronouns.set(id, next); else pronouns.delete(id);
    return true;
  }

  /** TIME TO GO: when somebody means to leave, or null for not any more. */
  function setGoBy(id, at) {
    if (!people.has(id) || (goBy.get(id) ?? null) === at) return false;
    if (at === null) return goBy.delete(id);
    if (!Number.isFinite(at) || at < now() - GO_SAID_MS || at > now() + GO_AHEAD_MS) return false;
    goBy.set(id, at);
    return true;
  }

  /** The ones that have come since this was last asked, and those long said are let go. True when a view has something new. */
  let goneTo = now();
  function goDue() {
    const from = goneTo;
    goneTo = now();
    let due = false;
    for (const [id, at] of [...goBy]) {
      if (at > from && at <= goneTo) due = true;
      if (goneTo - at > GO_SAID_MS) { goBy.delete(id); due = true; }
    }
    return due;
  }

  /** Puts away the cards whose time is up. True when one went, so the relay pushes views. */
  function endTimers() {
    let ended = false;
    for (const [id, until] of [...timers]) {
      if (until > now()) continue;
      timers.delete(id);
      const p = people.get(id);
      if (!p?.armed) continue;
      p.was = null;
      changed(p, null, p.invisible, 'timer');
      ended = true;
    }
    return ended;
  }

  /** Practice on (again, for PRACTICE_MS) or off. Only for someone here. */
  function setPractice(id, on) {
    if (!people.has(id)) return;
    if (on) practising.set(id, now() + PRACTICE_MS);
    else practising.delete(id);
  }

  /** Lets go of practices past their time. True when one ended, so the relay pushes views. */
  function sweepPractice(at = now()) {
    let ended = false;
    for (const [id, until] of practising) if (until <= at || !people.has(id)) { practising.delete(id); ended = true; }
    return ended;
  }

  /**
   * NOT NOW. Disarms everything and stays off until the person turns it back on, which puts back the card they had
   * (N3), unless they chose another meanwhile or the venue closed it.
   */
  function setInvisible(id, on, by = 'phone') {
    const p = people.get(id);
    if (!p) return;
    if (on) {
      if (!p.invisible) p.was = p.armed;
      timers.delete(id);
      changed(p, null, true, by);
      // Hidden, they are let into no meeting and let nobody into theirs: their open asks end.
      endAsks((j) => j.who === id || inGroup(j.group).has(id));
      return;
    }
    if (benched.has(id)) return;   // off the app tonight: only staff let them back
    const back = p.invisible ? comeBackTo(p) : p.armed;
    p.was = null;
    changed(p, back, false, by);
  }

  /** The card NOT NOW will come back to: the one they had, while it is still open tonight; else none. */
  const comeBackTo = (p) => (p.was && !isClosed(p.was) ? p.was : null);

  /**
   * An arm or an invisible from a phone. Its seq is noted whether or not it is
   * applied (rule 4). A copy said `again` after a reconnect is applied only if
   * the relay never saw it and it hides the person (rule 3). A change that
   * shows the person and names the rev it was chosen from is refused if that
   * rev has moved (rule 5). Returns 'changed' for that refusal, else null.
   */
  function fromPhone(id, m) {
    const p = people.get(id);
    if (!p) return null;
    const seq = Number.isFinite(m.seq) ? m.seq : 0;
    const news = seq > p.seq;
    p.seq = Math.max(p.seq, seq);
    const hides = m.t === 'invisible' ? !!m.on : !INTENTS.includes(m.intent);
    if (m.again) {
      if (!news || !hides) return null;
    } else if (!hides && (pausedAt || isClosed(m.intent) || benched.has(id) || (Number.isInteger(m.basis) && m.basis !== p.rev))) {
      return 'changed';   // the rev moved, or the venue closed that card tonight
    }
    if (m.t === 'invisible') setInvisible(id, m.on, 'phone');
    else arm(id, m.intent, 'phone');
    return null;
  }

  /** The venue's staff name the opener, or take it back with an empty one. True when that changed it. */
  function setOpener(track) {
    const t = clip(track, TRACK_MAX);
    if ((opener?.track || '') === t) return false;
    // The same song spelled better keeps its moment, so no phone or band is told it twice.
    const same = opener && t && trackKey(opener.track) === trackKey(t);
    opener = t ? { track: t, at: same ? opener.at : now() } : null;
    return true;
  }

  /** Fill a venue card, first in wins (spec §1). Making one needs `venue`; its place comes only then. */
  function fillCard(viewer, fields) {
    if (!people.has(viewer) || !fields || typeof fields !== 'object') return 'bad';
    const set = {};
    for (const k of CARD_FIELDS) {
      if (!(k in fields)) continue;
      const v = k in CARD_TEXT ? cardText(fields[k], CARD_TEXT[k]) : (typeof fields[k] === 'string' && nightMinsOf(fields[k]) !== null ? fields[k] : null);
      if (v === null) return 'bad';
      set[k] = v;
    }
    const placed = 'lat' in fields || 'lon' in fields;
    if (!card) {
      if (!set.venue) return 'bad';
      const lat = placed ? place(fields.lat, 90) : null;
      const lon = placed ? place(fields.lon, 180) : null;
      if (placed && (lat === null || lon === null)) return 'bad';
      card = { fields: set, lat, lon, at: now(), wrong: {}, hidden: false };
      return 'ok';
    }
    if (placed || !Object.keys(set).length) return 'bad';
    if (Object.keys(set).some((k) => k in card.fields)) return 'taken';
    Object.assign(card.fields, set);
    return 'ok';
  }

  /** "Something's wrong here": two different people on one field clear it; on `venue`, the card leaves every list. */
  function wrongCard(viewer, field) {
    if (!card || !people.has(viewer) || !CARD_FIELDS.includes(field) || !(field in card.fields)) return false;
    const who = card.wrong[field] || (card.wrong[field] = []);
    if (who.includes(viewer)) return false;
    who.push(viewer);
    if (who.length < WRONG_TO_CLEAR) return false;
    delete card.wrong[field];
    if (field === 'venue') card.hidden = true;
    else delete card.fields[field];
    return true;
  }

  const cardOut = () => (card ? { ...card.fields, ...(card.lat !== null ? { lat: card.lat, lon: card.lon } : {}), made: true } : null);

  /** The venue's staff send every phone here a notice, or take it down with an empty one. True when that changed it. */
  function setNotice(text, zh, loud = false) {
    const t = lineOf(text);
    const also = t ? lineOf(zh) : '';
    if ((notice?.text || '') === t && (notice?.zh || '') === also && !!notice?.loud === (loud === true)) return false;
    // One that another takes the place of can still be read by whoever missed it. One taken down is gone.
    if (notice && t) earlier = [...earlier, notice].slice(-EARLIER_KEPT);
    // `loud` is an important one: the whole screen of every phone, whatever is quiet.
    notice = t ? { text: t, ...(also ? { zh: also } : {}), ...(loud === true ? { loud: true } : {}), at: now() } : null;
    loudRead = new Set();
    return true;
  }
  /** Somebody put the important notice away: they have read it. True when that is news. */
  function readLoud(id, at) {
    if (!people.has(id) || !notice?.loud || notice.at !== at || loudRead.has(id)) return false;
    loudRead.add(id);
    return true;
  }
  /** How many of the people here have read it, for staff: numbers alone, and a small one only as small. Null with none standing. */
  function loudReadOut() {
    if (!notice?.loud) return null;
    const count = (n) => (n > 0 && n < FEW ? { few: true } : { n });
    return { read: count([...loudRead].filter((id) => people.has(id)).length), here: count(people.size) };
  }
  /** A notice's words, on one line. The same notice in Chinese may stand beside it, for phones that read Chinese. */
  const lineOf = (text) => clip(typeof text === 'string' ? text.replace(/\s+/g, ' ') : '', NOTICE_MAX);

  /** The venue's staff write a GOOD TO KNOW line, or clear one with an empty text. True when that changed it. */
  function setInfo(topic, text) {
    if (typeof topic !== 'string' || !Object.hasOwn(INFO_TOPICS, topic)) return false;
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), INFO_MAX);
    if ((info[topic]?.text ?? house.info[topic] ?? '') === t) return false;
    info = { ...info };
    // Cleared where the venue's own list has one: an empty line stands over it.
    if (t || house.info[topic]) info[topic] = { text: t, at: now() }; else delete info[topic];
    return true;
  }
  /** How to find a meeting spot, for the people sent there: written by staff tonight, or cleared with an empty text. */
  function setFind(spot, text) {
    if (!spots.includes(spot)) return false;
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), INFO_MAX);
    if (findOf(spot) === t) return false;
    finds = { ...finds };
    if (t || house.find[spot]) finds[spot] = { text: t, at: now() }; else delete finds[spot];
    return true;
  }
  const findOf = (spot) => finds[spot]?.text ?? house.find[spot] ?? '';

  /** The lines written, in the topics' order: [{ topic, text }]. */
  const infoOut = () => Object.keys(INFO_TOPICS).map((k) => ({ topic: k, text: info[k]?.text ?? house.info[k] ?? '' })).filter((x) => x.text);

  /** A notice for later tonight: PLANS_MAX at most, each between now and PLAN_AHEAD_MS from now. True when kept. */
  function planNotice(text, at, zh) {
    const t = lineOf(text);
    const also = lineOf(zh);
    if (!t || !Number.isFinite(at) || at <= now() || at > now() + PLAN_AHEAD_MS || plans.length >= PLANS_MAX) return false;
    plans = [...plans, { id: 'n' + nextPlan++, text: t, ...(also ? { zh: also } : {}), at }].sort((a, b) => a.at - b.at);
    return true;
  }

  function dropPlan(id) {
    const had = plans.length;
    plans = plans.filter((x) => x.id !== id);
    return plans.length < had;
  }

  /**
   * Drops the planned notices that could not go out within PLAN_LATE_MS of their time, because an important one was up or
   * the relay was away: "last drinks in fifteen minutes" is wrong by then. The team's log says so. True when one went.
   */
  function dropLate() {
    const late = plans.filter((x) => now() - x.at > PLAN_LATE_MS);
    if (!late.length) return false;
    plans = plans.filter((x) => !late.includes(x));
    for (const x of late) logAdd('late', x.text);
    return true;
  }

  /** Sends the notices whose time has come; of several, the last stands. They wait while an important one is up. True when one went. */
  function sendDue() {
    if (notice?.loud) return false;
    const due = plans.filter((x) => x.at <= now());
    if (!due.length) return false;
    plans = plans.filter((x) => x.at > now());
    return due.map((x) => setNotice(x.text, x.zh)).some(Boolean);
  }

  /**
   * The venue's staff move the show's times, or put them back as listed with null. Five times in the night's order, or
   * nothing changes. True when that changed them.
   */
  function setTimes(next) {
    if (next === null) {
      if (!times) return false;
      times = null;
      return true;
    }
    const t = timesOf(next);
    if (!t || (times && TIME_KEYS.every((k) => times[k] === t[k]))) return false;
    times = { ...t, at: now() };
    return true;
  }

  /**
   * The venue's staff close cards for tonight, or open them all again with []. Anyone showing a card that closes goes
   * off, said by staff. False when the list is not one (closedOf) or changes nothing.
   */
  function setClosed(list) {
    const ids = closedOf(list);
    if (ids && leavesNone(ids)) return false;
    if (!ids || ids.join() === (closed?.cards ?? []).join()) return false;
    closed = ids.length ? { cards: ids, at: now() } : null;
    for (const p of people.values()) if (isClosed(p.armed)) changed(p, null, p.invisible, 'staff');
    endAsks((j) => isClosed(j.intent));
    return true;
  }

  /**
   * The venue's staff write tonight's questions, or take them off with []: only where the show came with none, and never
   * so that no card is left open. Everybody starts again, since a deal is drawn from the whole quiz. True when it changed.
   */
  function setWritten(list) {
    if (listed || !Array.isArray(list)) return false;
    let next = null;
    if (list.length) {
      const said = list.map((x) => ({ q: plain(x?.q), options: Array.isArray(x?.options) ? x.options.map(plain) : [], answer: x?.answer, fact: plain(x?.fact) }));
      if (said.length < QUIZ_WRITTEN_MIN || quizFault(said)) return false;
      next = quizOf(said);
    } else if (INTENTS.every((c) => c === 'guess' || closed?.cards.includes(c))) return false;
    if (JSON.stringify(next) === JSON.stringify(written?.list ?? null)) return false;
    written = next ? { list: next, at: now() } : null;
    quiz = next;
    for (const kept of [deals, answers, lastAnswer, teams]) kept.clear();
    for (const p of people.values()) if (isClosed(p.armed)) changed(p, null, p.invisible, 'staff');
    endAsks((j) => isClosed(j.intent));
    return true;
  }

  /** Staff's word on the spots, kept to spots there are: { shut, easy, at }, or null when it says nothing or shuts them all. */
  function placesOf(shut, easy, quieter, at, staffed = []) {
    const known = (list) => spots.filter((s) => Array.isArray(list) && list.includes(s));
    const [no, step, low, seen] = [known(shut), known(easy), known(quieter), known(staffed)];
    const any = no.length || step.length || low.length || seen.length || house.easy.length || house.quieter.length || house.staffed?.length;
    return any && no.length < spots.length ? { shut: no, easy: step, quieter: low, staffed: seen, at } : null;
  }
  const openSpots = () => spots.filter((s) => !places?.shut.includes(s));
  const easyNow = () => places?.easy ?? house.easy;
  const quieterNow = () => places?.quieter ?? house.quieter;
  const staffedNow = () => places?.staffed ?? house.staffed ?? [];
  const staffedSpots = () => openSpots().filter((s) => staffedNow().includes(s));
  const quieterSpots = () => openSpots().filter((s) => quieterNow().includes(s));
  const easySpots = () => openSpots().filter((s) => easyNow().includes(s));

  /**
   * Staff shut a spot for tonight, or mark which are step-free, quieter, or within sight of staff. A meeting still looking for each other at a spot that
   * shuts is moved to an open one, and told. One spot stays open. True when that changed something.
   */
  function setPlaces(shut, easy, quieter = quieterNow(), staffed = staffedNow()) {
    if (![shut, easy, quieter, staffed].every(Array.isArray) || spots.every((s) => shut.includes(s))) return false;
    const next = placesOf(shut, easy, quieter, now(), staffed);
    const said = (x) => JSON.stringify([x?.shut ?? [], x?.easy ?? spots.filter((s) => house.easy.includes(s)), x?.quieter ?? spots.filter((s) => house.quieter.includes(s)), x?.staffed ?? spots.filter((s) => house.staffed?.includes(s))]);
    if (said(next) === said(places)) return false;
    places = next;
    const gone = (s) => !!places?.shut.includes(s);
    for (const [g, ask] of [...moves]) if (gone(ask.spot)) moves.delete(g);
    for (const [id, s] of [...duoPoints]) if (gone(s)) duoPoints.delete(id);   // their phones say so, and ask for another
    const to = new Map();   // one new spot for everybody in a meeting
    for (const m of matches.values()) {
      const g = groupOf(m);
      if (!gone(m.spot) || !looking(g) || m.finishedAt) continue;
      if (!to.has(g)) to.set(g, spotFor([...inGroup(g)]));
      Object.assign(m, { spot: to.get(g), movedAt: now(), movedBy: 'venue' });
    }
    return true;
  }

  /** A spot for these people: step-free when one of them asked for that and there is one, then one within sight of staff, then quieter, in the same way, and one nobody else has if it can be. */
  function spotFor(ids) {
    const easy = ids.some((id) => stepFree.has(id)) ? easySpots() : [];
    const open = easy.length ? easy : openSpots();
    const seen = ids.some((id) => staffedFor.has(id)) ? open.filter((s) => staffedNow().includes(s)) : [];
    const may = seen.length ? seen : open;
    const low = ids.some((id) => quieterFor.has(id)) ? may.filter((s) => quieterNow().includes(s)) : [];
    const from = low.length ? low : may;
    const used = new Set([...matches.values()].map((m) => m.spot));
    return from.find((s) => !used.has(s)) ?? from[(nextMatch - 1) % from.length];
  }

  /** The same for spots where the venue's staff can see them. Nobody else is told, the one they meet included. */
  function setStaffed(id, on) {
    if (!people.has(id) || typeof on !== 'boolean' || staffedFor.has(id) === on) return false;
    if (on) staffedFor.add(id); else staffedFor.delete(id);
    return true;
  }

  /** The same for quieter spots, where there are some: a wish, which step-free goes before. Nobody else is told. */
  function setQuieter(id, on) {
    if (!people.has(id) || quieterFor.has(id) === on) return false;
    if (on) quieterFor.add(id); else quieterFor.delete(id);
    return true;
  }

  /** Someone asks for step-free spots only, or takes that back. Nobody else is told, not even who they meet. */
  function setStepFree(id, on) {
    if (!people.has(id) || stepFree.has(id) === on) return false;
    if (on) stepFree.add(id); else stepFree.delete(id);
    return true;
  }

  /**
   * Staff pause the app, or let it go on. Nobody is changed by it: who was on a card is on it again afterwards, unless they
   * have hidden meanwhile. Hiding, blocking, reports, asks for help and the friend they came with work all through it.
   */
  function setPaused(on) {
    if (typeof on !== 'boolean' || !!pausedAt === on) return false;
    pausedAt = on ? now() : 0;
    if (on) endAsks(() => true);   // no question is left standing whose yes would start a meeting now
    return true;
  }

  const seated = () => !!seatedAt || (house.seated && !unseatedAt);

  /** Staff say tonight is seated, or that it is not. Meetings already made keep their time. */
  function setSeated(on) {
    if (typeof on !== 'boolean' || seated() === on) return false;
    seatedAt = on && !house.seated ? now() : 0;
    unseatedAt = !on && house.seated ? now() : 0;
    return true;
  }

  /** Something lost is with the team: its words, or false for none, the same again, or a list that is full. */
  function handIn(text) {
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), HANDED_TEXT);
    if (!t || handed.length >= HANDED_MAX || (handed.at(-1)?.text === t && now() - handed.at(-1).at < 5000)) return false;
    handed = [...handed, { id: 'h' + nextHanded++, text: t, at: now() }];
    return true;
  }
  /** Its owner has it back, or it was written by mistake. */
  function handBack(id) {
    const had = handed.length;
    handed = handed.filter((x) => x.id !== id);
    return handed.length < had;
  }

  /** How long the wait is at one of WAIT_PLACES, or nothing said of it with an empty level. True when that changed it. */
  function setWait(place, level) {
    if (typeof place !== 'string' || !Object.hasOwn(WAIT_PLACES, place) || (level && !Object.hasOwn(WAIT_LEVELS, String(level)))) return false;
    const had = waitsNow(waits, now()).find((x) => x.place === place);
    if (!had && !level) return false;
    if (had && had.level === level && now() - had.at < 5000) return false;   // two taps are one; said again later, it is good for longer
    waits = [...waits.filter((x) => x.place !== place), ...(level ? [{ place, level: String(level), at: now() }] : [])];
    return true;
  }

  /** Staff ask for the wristbands back, with where to hand them in if they say, or take the ask down with null. */
  function askBack(where) {
    if (where === null) {
      if (!bandsBack) return false;
      bandsBack = null;
      return true;
    }
    if (typeof where !== 'string') return false;
    const t = clip(plain(where.replace(/\s+/g, ' ')), BACK_WHERE_MAX);
    if (bandsBack && bandsBack.where === t) return false;
    bandsBack = { where: t, at: now() };
    return true;
  }

  /** What helps someone when they meet: for the people they matched with, until that meeting is finished. */
  function setWays(id, list) {
    if (!people.has(id)) return false;
    const next = waysOf(list);
    if (next.join() === (ways.get(id) ?? []).join()) return false;
    if (next.length) ways.set(id, next); else ways.delete(id);
    return true;
  }

  /** Which languages someone speaks or signs, for the people they matched with. */
  function setTongues(id, list) {
    if (!people.has(id)) return false;
    const next = tonguesOf(list);
    if (next.length) tongues.set(id, next); else tongues.delete(id);
    return true;
  }

  /** Someone would rather no guest is shown which area they are in, or takes that back. The team they ask for help still is. */
  function setNoArea(id, on) {
    if (!people.has(id) || noArea.has(id) === on) return false;
    if (on) noArea.add(id); else noArea.delete(id);
    return true;
  }
  /** The area other guests are shown for someone: theirs, or only this room. */
  /** Someone wants every ask for help kept off their own screens, or no longer does. */
  function setHelpLow(id, on) {
    if (!people.has(id) || typeof on !== 'boolean' || helpLow.has(id) === on) return false;
    if (on) helpLow.add(id); else helpLow.delete(id);
    return true;
  }
  const seenBand = (id) => (people.has(id) ? (noArea.has(id) ? BANDS[0] : people.get(id).band) : null);

  /** TELL ME WHEN: someone wants to know when the first person is on these cards, whose lists were empty. Told to nobody. */
  function setWatch(id, cards) {
    if (!people.has(id) || !Array.isArray(cards)) return false;
    const list = INTENTS.filter((c) => cards.includes(c));
    if (list.length) watching.set(id, list); else watching.delete(id);
    return true;
  }

  /**
   * NOT FOR ME: the people someone took off their own lists, by the handles their phone knows them under. It takes them off
   * that person's lists, counts and wristband, and changes nothing for the others: they still see them, and are not told.
   */
  function setPassed(id, list) {
    if (!people.has(id) || !Array.isArray(list)) return false;
    const of = new Set(list.filter((h) => typeof h === 'string' && h.length <= 16).slice(-PASSED_MAX));
    if (of.size) passes.set(id, of); else passes.delete(id);
    return true;
  }

  /** Someone would rather meet between the sets, or takes that back: from their next match on. */
  function setBetween(id, on) {
    if (!people.has(id) || between.has(id) === on) return false;
    if (on) between.add(id); else between.delete(id);
    return true;
  }

  /** Someone wants meetings of two, or takes that back. From then on, and told to nobody. */
  function setJustTwo(id, on) {
    if (!people.has(id) || justTwo.has(id) === on) return false;
    if (on) justTwo.add(id); else justTwo.delete(id);
    return true;
  }

  /** Staff call a quiet set for one of QUIET_MINS, or end it with 0. True when that changed something. */
  function setQuiet(mins) {
    if (mins !== 0 && !QUIET_MINS.includes(mins)) return false;
    if (!mins && !quietTill) return false;
    quietTill = mins ? now() + mins * 60_000 : 0;
    return true;
  }
  /** Cards to close at a time later tonight, or [] to open them all then; one plan a time, CARD_PLANS_MAX at once. */
  function planCards(list, at) {
    const ids = closedOf(list);
    if (!ids || leavesNone(ids) || !Number.isFinite(at) || at <= now() || at > now() + PLAN_AHEAD_MS) return false;
    const rest = cardPlans.filter((x) => x.at !== at);
    if (rest.length >= CARD_PLANS_MAX) return false;
    cardPlans = [...rest, { cards: ids, at }].sort((a, b) => a.at - b.at);
    return true;
  }
  function dropCardPlan(at) {
    const had = cardPlans.length;
    cardPlans = cardPlans.filter((x) => x.at !== at);
    return cardPlans.length < had;
  }
  /** Closes and opens what was planned for now; of several, the last stands. True when that changed something. */
  function cardsDue() {
    const due = cardPlans.filter((x) => x.at <= now());
    if (!due.length) return false;
    cardPlans = cardPlans.filter((x) => x.at > now());
    return setClosed(due.at(-1).cards);
  }

  /** Staff plan a quiet set for later tonight, one at a time, or drop it with 0. True when that changed something. */
  function planQuiet(mins, at) {
    if (mins === 0) { const had = !!quietNext; quietNext = null; return had; }
    if (!QUIET_MINS.includes(mins) || !Number.isFinite(at) || at <= now() || at > now() + PLAN_AHEAD_MS) return false;
    quietNext = { at, mins };
    return true;
  }
  /** Starts the planned one at its time: for what is left of it, if the relay was away as it came. True when it began. */
  function quietDue() {
    if (!quietNext || quietNext.at > now()) return false;
    const till = quietNext.at + quietNext.mins * 60_000;
    quietNext = null;
    if (till <= now()) return true;
    quietTill = Math.max(quietTill, till);
    return true;
  }
  const quietSet = () => (quietTill > now() ? quietTill : null);
  /** True once, when a quiet set has run out: everyone is pushed what is theirs again. */
  function quietOver() {
    if (!quietTill || quietTill > now()) return false;
    quietTill = 0;
    return true;
  }

  /** The night ends: what staff said for it (the opener, a notice, moved times, closed cards) goes if `isOld(when it was said)`. */
  function letGo(isOld) {
    let gone = false;
    if (opener && isOld(opener.at)) { opener = null; gone = true; }
    if (notice && isOld(notice.at)) { notice = null; loudRead = new Set(); gone = true; }
    if (earlier.some((x) => isOld(x.at))) { earlier = earlier.filter((x) => !isOld(x.at)); gone = true; }
    if (times && isOld(times.at)) { times = null; gone = true; }
    for (const [k, x] of Object.entries(finds)) if (isOld(x.at)) { finds = { ...finds }; delete finds[k]; gone = true; }
    for (const [k, x] of Object.entries(info)) if (isOld(x.at)) { info = { ...info }; delete info[k]; gone = true; }
    if (plans.some((x) => isOld(x.at))) { plans = plans.filter((x) => !isOld(x.at)); gone = true; }
    for (const [id, at] of [...benched]) if (isOld(at)) { benched.delete(id); gone = true; }
    if (closed && isOld(closed.at)) { closed = null; gone = true; }
    if (written && isOld(written.at)) {
      written = null;
      quiz = listed;
      for (const kept of [deals, answers, lastAnswer, teams]) kept.clear();
      for (const p of people.values()) if (isClosed(p.armed)) changed(p, null, p.invisible, 'staff');
      gone = true;
    }
    if (places && isOld(places.at)) { places = null; gone = true; }
    if (quietNext && isOld(quietNext.at)) { quietNext = null; gone = true; }
    if (cardPlans.some((x) => isOld(x.at))) { cardPlans = cardPlans.filter((x) => !isOld(x.at)); gone = true; }
    if (teamLog.some((x) => isOld(x.at))) { teamLog = teamLog.filter((x) => !isOld(x.at)); gone = true; }
    if (teamLines.some((x) => isOld(x.at))) { teamLines = teamLines.filter((x) => !isOld(x.at)); gone = true; }
    if (pausedAt && isOld(pausedAt)) { pausedAt = 0; gone = true; }
    if (seatedAt && isOld(seatedAt)) { seatedAt = 0; gone = true; }
    if (unseatedAt && isOld(unseatedAt)) { unseatedAt = 0; gone = true; }
    if (bandsBack && isOld(bandsBack.at)) { bandsBack = null; gone = true; }
    if (handed.some((x) => isOld(x.at))) { handed = handed.filter((x) => !isOld(x.at)); gone = true; }
    if (waits.some((x) => isOld(x.at))) { waits = waits.filter((x) => !isOld(x.at)); gone = true; }
    if (card && isOld(card.at)) { card = null; gone = true; }
    return gone;
  }

  function pick(id, track) {
    const p = people.get(id);
    if (!p) return;
    const t = clip(track, TRACK_MAX);
    if ((p.pick || '') === t) return;
    p.pick = t || null;
    // A match made with no pick takes the first one made after it: PICK ONE on a match asks for exactly that (F1).
    // A match made over a pick keeps the track it was made over.
    for (const m of matches.values()) if ((m.a === id || m.b === id) && !m.picks[id]) m.picks[id] = p.pick;
    // A like was for an answer. A changed answer takes its likes with it.
    for (const k of [...likes.keys()]) if (k.endsWith('>' + id)) likes.delete(k);
  }

  /** A clip for the floor, seen by everyone in the room. */
  function postClip(id, ref) {
    const p = people.get(id);
    if (!p) return false;
    if (ref && (pausedAt || isClosed('dance') || benched.has(id))) return false;   // nobody's floor tonight, or not theirs
    p.clip = ref ? { ref: String(ref), at: now() } : null;
    return true;
  }

  /**
   * Somebody takes back every dance of theirs: off the floor, and from whoever they sent one straight to, where the yes
   * that came with it goes too, with any ask to join a meeting it made. A match it already made stays. True when there was anything to take back.
   */
  function unclip(id) {
    const p = people.get(id);
    if (!p) return false;
    let any = !!p.clip;
    p.clip = null;
    for (const k of [...dances.keys()]) {
      if (!k.startsWith(id + '>')) continue;
      const t = k.slice(id.length + 1);
      dances.delete(k);
      any = true;
      // As a like taken back does (unlike()): nobody is let into a meeting on a yes no longer given.
      endAsks((j) => j.intent === 'dance' && [j.who, j.via].includes(id) && [j.who, j.via].includes(t));
    }
    return any;
  }

  // ---------- meetings, of two and of more ----------
  //
  // A meeting is pairs: a group is the pairs that share its id (a pair's own id, for the first two), one number and
  // one spot. Keeping, found and the wristband stay between two people; a group is who else is there.
  const groupOf = (m) => m.group ?? m.id;
  /**
   * Everyone still in a group: in one of its pairs not finished, in the room right now or not. Someone who stepped
   * out is still in the meeting, and is still asked before anyone joins it.
   */
  const inGroup = (g, among = matches.values()) => {
    const ids = new Set();
    for (const m of among) {
      if (groupOf(m) !== g || m.finishedAt) continue;
      ids.add(m.a);
      ids.add(m.b);
    }
    return ids;
  };
  /** The newest group on this card a person is still in, or null. */
  const openGroup = (id, intent) => {
    let best = null;
    for (const m of matches.values()) {
      if (m.finishedAt || m.intent !== intent || (m.a !== id && m.b !== id)) continue;
      if (!best || m.at > best.at) best = m;
    }
    return best ? groupOf(best) : null;
  };
  const joinOpen = (j) => j.state === 'open' && now() - j.at <= JOIN_MS;
  /** How an ask ended, for the newcomer: 'in', 'no' (a no, or nobody answered in time), or 'open'. */
  const joinState = (j) => (j.state === 'open' && !joinOpen(j) ? 'no' : j.state);
  const joinEnd = (j) => j.doneAt ?? j.at + JOIN_MS;
  /** Ends every open ask `test` picks out, as a no. */
  const endAsks = (test) => { for (const j of joins.values()) if (j.state === 'open' && test(j)) { j.state = 'no'; j.doneAt = now(); } };
  /** The name someone met under in meeting `group`, and in no other. */
  const metAs = (id, group) => { for (const m of matches.values()) if (groupOf(m) === group && m.names?.[id]) return m.names[id]; return ''; };
  /** What someone in meeting `group` is called: the name they give now, or, out of the room just now, the one they met under in it. */
  const nameIn = (id, group) => (people.has(id) ? people.get(id).name : metAs(id, group));

  function makePair(a, b, intent, { group = null, number = null, spot = null } = {}) {
    let n = number;
    if (n === null) {
      // Two digits, so it reads from across a room on a wristband, and not shared
      // with another match while there is a free one. Past ninety at once, two
      // pairs share a number — they are also in different bands of the room.
      const taken = new Set([...matches.values()].map((m) => m.number));
      const first = 10 + (parseInt(handle(a < b ? a : b, a < b ? b : a).slice(0, 6), 16) % 90);
      n = first;
      for (let i = 0; i < 90 && taken.has(n); i += 1) n = n === 99 ? 10 : n + 1;
      if (taken.has(n)) n = first;
    }
    const where = spot ?? spotFor([a, b]);
    const m = {
      id: 'm' + nextMatch++ + '-' + era, a, b, intent, at: now(), spot: where, number: n,
      ...(group ? { group } : {}),
      // Back in the room, a phone says its name only after it joins: until then, the name met under in this meeting.
      names: { [a]: people.get(a).name || metAs(a, group), [b]: people.get(b).name || metAs(b, group) },
      bands: { [a]: seenBand(a), [b]: seenBand(b) },
      picks: { [a]: people.get(a).pick, [b]: people.get(b).pick },
      // Only a team-up shows scores: a match over another card never tells either one how the other did.
      scores: intent === 'guess' ? { [a]: scoreOf(a), [b]: scoreOf(b) } : { [a]: null, [b]: null },
      keep: { [a]: false, [b]: false },
      contacts: { [a]: '', [b]: '' },
      found: { [a]: 0, [b]: 0 },   // when each said they found the other; 0 not yet
    };
    // One of a meeting under way takes that meeting's time (admit); a new one, on a seated night, the next gap.
    // So does one for somebody who asked not to miss a song.
    const waits = seated() ? 'seated' : between.has(a) || between.has(b) ? 'between' : null;
    const gap = waits && !group ? gapAt() : null;
    if (gap) Object.assign(m, { meetAt: gap, movedAt: now(), movedBy: waits });
    matches.set(pairKey(a, b), m);
    return m;
  }

  /**
   * A yes each way. Between two people in no meeting on this card, a pair, as always. When one of them is already in
   * one and the other is in none, the newcomer is asked about to everyone else in it instead, and joins once they all
   * say yes (admit); never twice for the same group, and never past GROUP_MAX. Anything else is a pair of its own.
   */
  function matchIfMutual(has, a, b, intent) {
    if (!has(a + '>' + b) || !has(b + '>' + a)) return null;
    const key = pairKey(a, b);
    if (matches.has(key)) return matches.get(key);
    const ga = openGroup(a, intent);
    const gb = openGroup(b, intent);
    if (!ga !== !gb) {
      const group = ga ?? gb;
      const who = ga ? b : a;
      const via = ga ? a : b;
      const members = inGroup(group);
      const waiting = [...joins.values()].filter((j) => j.group === group && joinOpen(j)).length;
      // Someone who would rather meet one person at a time is never asked about a third: the two meet on their own.
      if (members.size + waiting < GROUP_MAX && ![...members, who].some((id) => justTwo.has(id))) {
        if ([...joins.values()].some((j) => j.group === group && j.who === who)) return null;
        if ([...members].some((id) => blocked(id, who))) return null;
        const j = { id: 'j' + nextJoin++ + '-' + era, group, who, via, intent, at: now(), yes: [via], state: 'open', doneAt: null };
        joins.set(j.id, j);
        return null;
      }
    }
    return withFriends(makePair(a, b, intent));
  }

  // ---------- two who came together ----------
  //
  // Two friends can say they are here as two: one shows four letters, the other types them, and both phones then show
  // the same number, which the first says yes to, so letters guessed by a stranger link nobody. Linked, each one's row
  // says there are two of them, and a match with either is a meeting with both: nobody has to go over alone, and nobody
  // is surprised by a second person. It lasts the night, or until either one ends it.

  /** Your friend, while you are linked and they are in the room and showing; else null. */
  const friendOf = (id) => {
    const f = duos.get(id);
    const p = f ? people.get(f) : null;
    return p && !p.invisible && !practises(f) && !benched.has(f) ? f : null;
  };

  /** A pair joining a meeting under way meets when that meeting does, for the reason it does. */
  function sameTime(from, to) {
    for (const k of ['meetAt', 'movedAt', 'movedBy', 'againBy', 'again']) if (from[k]) to[k] = from[k];
  }

  /** A new meeting of two, and whoever they came with: each friend meets the other side under the same number. */
  function withFriends(m) {
    const sides = [[m.a], [m.b]];
    const inIt = new Set([m.a, m.b]);
    sides.forEach((side, i) => {
      const f = friendOf(side[0]);
      const across = sides[1 - i];
      if (!f || inIt.has(f) || inIt.size >= GROUP_MAX || openGroup(f, m.intent)) return;
      if (m.intent === 'guess' && !doneOf(f)) return;   // a team-up is between people who finished the quiz
      if (across.some((x) => blocked(x, f) || matches.has(pairKey(x, f)))) return;
      for (const x of across) sameTime(m, makePair(f, x, m.intent, { group: groupOf(m), number: m.number, spot: m.spot }));
      side.push(f);
      inIt.add(f);
    });
    return m;
  }

  /** Four letters for a friend to type: new ones each time, good for DUO_CODE_MS. */
  function duoCode(id) {
    if (!people.has(id) || duos.has(id) || benched.has(id)) return false;
    for (const [c, x] of [...duoCodes]) if (x.id === id || now() - x.at > DUO_CODE_MS) duoCodes.delete(c);
    duoCodes.set(newCode(duoCodes), { id, at: now() });
    return true;
  }

  /** A friend's letters typed: both phones show one number, for the one whose letters they are to say yes to. */
  function duoType(id, code) {
    if (!people.has(id) || duos.has(id) || benched.has(id)) return false;
    const mine = (duoTries.get(id) ?? []).filter((t) => now() - t < DUO_TRIES_MS);
    if (mine.length >= DUO_TRIES) return false;
    duoTries.set(id, [...mine, now()]);
    const said = duoCodes.get(cleanCode(code));
    if (!said || said.id === id || now() - said.at > DUO_CODE_MS || !people.has(said.id) || duos.has(said.id) || blocked(said.id, id)) return false;
    duoCodes.delete(cleanCode(code));
    for (const [k, a] of [...duoAsks]) if ([a.to, a.from].some((x) => x === id || x === said.id)) duoAsks.delete(k);
    const number = randomInt(10, 100);
    duoAsks.set('d' + nextDuo++, { to: said.id, from: id, number, at: now() });
    return true;
  }

  const duoAskOf = (id) => [...duoAsks].find(([, a]) => (a.to === id || a.from === id) && now() - a.at <= DUO_ASK_MS) ?? null;

  /** The one whose letters were typed says whether it is their friend; either one may call it off. */
  function duoSay(id, askId, yes) {
    const a = duoAsks.get(askId);
    if (!a || now() - a.at > DUO_ASK_MS || (a.to !== id && a.from !== id)) return false;
    if (yes && a.to !== id) return false;
    duoAsks.delete(askId);
    if (!yes) return true;
    if (!people.has(a.from) || duos.has(a.from) || duos.has(a.to) || blocked(a.from, a.to)) return false;
    duos.set(a.to, a.from);
    duos.set(a.from, a.to);
    return true;
  }

  /** Not together any more, said by either one. Meetings already made stay as they are. */
  function duoEnd(id) {
    const f = duos.get(id);
    if (!f) return false;
    duos.delete(id);
    duos.delete(f);
    duoWords.delete(id);
    duoWords.delete(f);
    duoPoints.delete(id);
    duoPoints.delete(f);
    return true;
  }

  /**
   * A word between two who came together: are you ok, all good, come and find me, wait for me, or I'm heading off. Only the latest from each is kept,
   * for the night, and nobody else is told. One every DUO_WORD_MS from each. True when it was said.
   */
  function duoWord(id, word) {
    const f = duos.get(id);
    if (!f || !people.has(f) || !DUO_WORDS.includes(word) || benched.has(id)) return false;
    if (now() - (duoWords.get(id)?.at ?? -Infinity) < DUO_WORD_MS) return false;
    duoWords.set(id, { word, at: now() });
    return true;
  }

  /** Where the two go if they lose each other, picked by either and seen by both; an empty one takes it back. */
  function duoPoint(id, spot) {
    const f = duos.get(id);
    if (!f || benched.has(id) || (spot && !openSpots().includes(spot)) || (duoPoints.get(id) ?? '') === spot) return false;
    for (const x of [id, f]) if (spot) duoPoints.set(x, spot); else duoPoints.delete(x);
    return true;
  }

  /** What a phone knows of its own two: the friend's name and whether they are here, the letters, or the number to check. */
  function duoFor(id) {
    const f = duos.get(id);
    if (f) return { with: people.get(f)?.name || metName.get(f) || '', here: people.has(f),
      // The last word from them, and from you: 'ok?', 'good' or 'come'. With 'come', the area they are in, as they asked,
      // for DUO_AT_MS: long enough to walk over, and never for the rest of the night.
      ...(duoWords.has(f) ? { word: { ...duoWords.get(f), ...(duoWords.get(f).word === 'come' && now() - duoWords.get(f).at < DUO_AT_MS ? { band: people.get(f)?.band ?? null } : {}) } } : {}),
      ...(duoWords.has(id) ? { said: duoWords.get(id) } : {}),
      ...(duoPoints.has(id) ? { point: duoPoints.get(id), ...(findOf(duoPoints.get(id)) ? { find: findOf(duoPoints.get(id)) } : {}) } : {}) };
    const ask = duoAskOf(id);
    if (ask) return { ask: ask[0], number: ask[1].number, mine: ask[1].to === id };
    const code = [...duoCodes].find(([, x]) => x.id === id && now() - x.at <= DUO_CODE_MS);
    return code ? { code: code[0], until: code[1].at + DUO_CODE_MS } : null;
  }

  /**
   * Someone in a meeting answers an ask to let a newcomer join: 'yes' or 'no'. One no keeps them out; once everyone
   * still in it said yes, the newcomer meets each of them under the group's number, at its spot. False for an ask
   * that is not theirs to answer, already answered, or run out.
   */
  function admit(viewer, joinId, word) {
    const j = joins.get(joinId);
    if (!j || !joinOpen(j) || viewer === j.who || !['yes', 'no'].includes(word)) return false;
    const members = inGroup(j.group);
    if (!members.has(viewer) || j.yes.includes(viewer)) return false;
    if (word === 'no') {
      j.state = 'no';
      j.doneAt = now();
      return true;
    }
    j.yes.push(viewer);
    settle(j);
    return true;
  }

  function settle(j) {
    const members = [...inGroup(j.group)];
    // Everyone said yes; someone out of the room just now is met when they are back (or the ask runs out).
    if (!members.every((id) => j.yes.includes(id)) || !members.every((id) => people.has(id))) return;
    j.doneAt = now();
    // What made the ask fair must still hold now that everyone answered: the newcomer is here and showing, in no
    // meeting on this card already, blocked by nobody in this one, and there is room for them.
    const p = people.get(j.who);
    const fits = members.length > 0 && members.length < GROUP_MAX && p && !p.invisible && !practises(j.who) && p.armed === j.intent
      && !openGroup(j.who, j.intent) && members.every((id) => !blocked(id, j.who))
      && members.includes(j.via) && !pausedAt && !isClosed(j.intent)
      && members.every((id) => !people.get(id).invisible && !practises(id));
    if (!fits) { j.state = 'no'; return; }
    j.state = 'in';
    // In one meeting on a card, never two: the newcomer's other asks end.
    for (const o of joins.values()) if (o !== j && o.who === j.who && o.state === 'open') { o.state = 'no'; o.doneAt = now(); }
    const first = [...matches.values()].find((m) => groupOf(m) === j.group);
    for (const id of members) {
      const m = makePair(j.who, id, j.intent, { group: j.group, number: first.number, spot: first.spot });
      sameTime(first, m);
      // Whoever is on their way or at the spot already says so to the newcomer as well.
      for (const x of matches.values()) {
        if (x === m || groupOf(x) !== j.group || x.finishedAt || (x.a !== id && x.b !== id)) continue;
        if (onWayAt(x, id)) m.onWay = { [id]: m.at };
        if (thereAt(x, id)) m.there = { [id]: m.at };
      }
    }
    moves.delete(j.group);   // an ask from before they came in was not put to them
    // A meeting of more than two finishes one person at a time: an ask from before is gone.
    for (const m of matches.values()) if (groupOf(m) === j.group) { m.finishAsk = null; m.finishNo = null; }
  }

  /** The person a viewer means, if they may act on them right now. */
  function target(viewer, h) {
    const t = resolve(viewer, h);
    // Hidden, by NOT NOW or by practice, a person acts on nobody: a handle kept from before reaches no one.
    if (!t || !shows(viewer, t) || people.get(viewer).invisible || practises(viewer)) return null;
    return t;
  }

  // ---------- each card's yes ----------
  //
  // What someone may send a card's wearer once it is armed: who may be sent one (may), what is kept of it (yeses,
  // 'a>b' -> what it carries, set by take), and the list a phone sees of the people it is for (list, made by rows).
  // A yes each way is a match. Every card in relay/cards.js has its play here; tests/cards.test.js holds the two
  // together, so a card added there without one fails.
  const plays = {
    // SAY HI: a wave, to someone showing blue.
    hi: {
      yeses: waves,
      may: (viewer, t) => people.get(t).armed === 'hi',
      take: (viewer, t, quietly) => {
        const k = viewer + '>' + t;
        // A second wave keeps the first one's number: it is not newer. One that was quiet and is not now is new to them.
        if (waves.has(k) && (quietly === true || !quietWaves.has(k))) return;
        if (quietly === true) quietWaves.add(k); else quietWaves.delete(k);
        // Nor is one taken back and waved again: it keeps its number, so nobody's wrist is called twice by one person.
        const n = taken.get(k) ?? Math.max(now(), (latest.get(t) ?? 0) + 1);
        latest.set(t, Math.max(latest.get(t) ?? 0, n));
        waves.set(k, n);
      },
      // Who is showing blue, as a band and at most a pick — and whether they waved at you.
      list: 'near',
      rows: (id, sees, row, b, some) => {
        const mine = b.waved.from.get(id);
        const yours = b.waved.to.get(id);
        return some(blueOf(id, sees(b.hi)), (p) => mine?.has(p.id) || yours?.has(p.id)).map((p) => ({ ...row(p), pick: p.pick, waved: !!mine?.has(p.id), ...(quietWaves.has(id + '>' + p.id) ? { quietly: true } : {}), wavedAtYou: !!yours?.has(p.id),
          // Waved both ways and met by it: takeBack would refuse. Not while a meeting is still asked to let one of them in.
          ...(mine?.has(p.id) && yours?.has(p.id) && matches.has(pairKey(id, p.id)) ? { met: true } : {}) }));
      },
    },
    // FIRST SONG?: a like, for an answer.
    song: {
      yeses: likes,
      may: (viewer, t) => !!people.get(t).pick,
      take: (viewer, t) => { likes.set(viewer + '>' + t, true); },
      // Everyone's answer, liked as an answer, never as a face.
      list: 'wall',
      rows: (id, sees, row, b, some) => {
        const mine = b.liked.from.get(id);
        return some(sees(b.picked), (p) => mine?.has(p.id)).map((p) => ({ ...row(p), pick: p.pick, liked: !!mine?.has(p.id) }));
      },
    },
    // LET'S DANCE!: a dance back, your own five seconds or a pose, straight to someone who danced where you could see.
    dance: {
      yeses: dances,
      may: (viewer, t, ref) => !!ref && !!(people.get(t).clip || dances.has(t + '>' + viewer)),
      take: (viewer, t, ref) => { dances.set(viewer + '>' + t, String(ref)); },
      // Five seconds each. One sent straight to you comes first, and says so.
      list: 'floor',
      rows: (id, sees, row, b, some) => {
        const mine = b.danced.from.get(id);
        const yours = b.danced.to.get(id);
        // Nobody danced straight to them: the floor is only who has a clip on it.
        const theirs = sees(yours ? b.showing : b.dancing).filter((p) => p.clip || yours?.has(p.id));
        return some(theirs, (p) => mine?.has(p.id) || yours?.has(p.id)).flatMap((p) => {
          const toYou = yours?.has(p.id) ? dances.get(p.id + '>' + id) : null;
          if (!toYou && !p.clip) return [];
          const ref = toYou ?? p.clip.ref;
          return [{ ...row(p), ref, kind: clipKind(ref), toYou: !!toYou, dancedBack: !!mine?.has(p.id) }];
        }).sort((x, y) => y.toYou - x.toYou);
      },
    },
    // LET'S GUESS: a team-up, between two people who both finished tonight's quiz.
    guess: {
      yeses: teams,
      may: (viewer, t) => doneOf(viewer) && doneOf(t) && people.get(t).armed === 'guess',
      take: (viewer, t) => { teams.set(viewer + '>' + t, true); },
      // Everyone who finished and is looking for a teammate, with their score and never their answers.
      // Nobody until you finish yourself.
      list: 'teams',
      rows: (id, sees, row, b, some) => {
        const mine = b.asked.from.get(id);
        return doneOf(id) ? some(sees(b.teaming), (p) => mine?.has(p.id)).map((p) => ({ ...row(p), ...(friendOf(p.id) && !doneOf(friendOf(p.id)) ? { two: false } : {}), score: scoreOf(p.id), asked: !!mine?.has(p.id),
          // As a wave: asked both ways and met by it, there is nothing left to take back.
          ...(mine?.has(p.id) && b.asked.to.get(id)?.has(p.id) && matches.has(pairKey(id, p.id)) ? { met: true } : {}) })) : [];
      },
    },
  };

  // A yes answers false when it was refused, null when it was taken and is not returned yet, and the match when it
  // just made one.
  function yes(card, viewer, h, what) {
    const play = plays[card];
    const t = target(viewer, h);
    if (!t || duos.get(viewer) === t || pausedAt || isClosed(card) || !play.may(viewer, t, what)) return false;
    play.take(viewer, t, what);
    return matchIfMutual((k) => play.yeses.has(k), viewer, t, card);
  }

  const wave = (viewer, h, quietly = false) => yes('hi', viewer, h, quietly === true);

  /** A wave, or an ask to team up, taken back before it was returned. Once both said it and it is a match, it is one; two who matched on another card can still take back what they said on this. */
  function takeBack(viewer, h, card) {
    const yeses = { hi: waves, guess: teams }[card];
    const t = resolve(viewer, h);
    if (!yeses || !t || !yeses.has(viewer + '>' + t) || (matches.has(pairKey(viewer, t)) && yeses.has(t + '>' + viewer))) return false;
    // A quiet one taken back was never seen, so it leaves no number behind.
    if (card === 'hi' && !quietWaves.delete(viewer + '>' + t)) taken.set(viewer + '>' + t, waves.get(viewer + '>' + t));
    yeses.delete(viewer + '>' + t);
    for (const j of joins.values()) {
      if (j.state === 'open' && j.intent === card && [j.who, j.via].includes(viewer) && [j.who, j.via].includes(t)) {
        j.state = 'no';
        j.doneAt = now();
      }
    }
    return true;
  }

  /** Has the person behind this handle waved at the viewer? */
  function wavedAtYou(viewer, h) {
    const t = resolve(viewer, h);
    return !!t && waves.has(t + '>' + viewer) && !quietWaves.has(t + '>' + viewer);
  }

  const like = (viewer, h) => yes('song', viewer, h);

  function unlike(viewer, h) {
    const t = resolve(viewer, h);
    if (!t) return;
    likes.delete(viewer + '>' + t);
    // A yes taken back ends an ask it made: nobody is let into a meeting on a yes they no longer give.
    for (const j of joins.values()) {
      if (j.state === 'open' && j.intent === 'song' && [j.who, j.via].includes(viewer) && [j.who, j.via].includes(t)) {
        j.state = 'no';
        j.doneAt = now();
      }
    }
  }

  const danceBack = (viewer, h, ref) => yes('dance', viewer, h, ref);
  const team = (viewer, h) => yes('guess', viewer, h);

  /** Instant, silent, and permanent for tonight. Also ends any match between them. */
  function block(viewer, h) {
    const t = resolveTonight(viewer, h) ?? matchOther(viewer, h);
    if (!t) {
      // Nobody here goes by that handle, or not yet: after a night that was lost their phone may be the slower one back.
      if (typeof h !== 'string' || h.length > 16) return false;
      if (!early.has(viewer)) early.set(viewer, new Set());
      if (early.get(viewer).size < EARLY_MAX) early.get(viewer).add(h);
      return false;
    }
    if (blocks.get(viewer)?.has(t)) return true;   // said again by a phone opened anew: done once, and what it left stays as it is
    if (!blocks.has(viewer)) blocks.set(viewer, new Set());
    blocks.get(viewer).add(t);
    if (duos.get(viewer) === t) duoEnd(viewer);   // not together any more, so neither is told where the other is
    const m = matches.get(pairKey(viewer, t));
    if (m) ended.set(m.id, { a: m.a, b: m.b });
    // Still looking for each other, and only the two of them: to the one blocked it reads as any other CAN'T MAKE IT, so
    // they do not stand waiting, and nothing says it was a block. It is gone from the blocker's own list.
    if (m && !m.finishedAt && !(m.found[m.a] && m.found[m.b]) && inGroup(groupOf(m)).size <= 2) {
      if (people.get(viewer)?.name) m.names = { ...m.names, [viewer]: people.get(viewer).name };
      Object.assign(m, { finishedAt: now(), left: viewer, cant: true, finishAsk: null, hid: viewer, keep: { ...m.keep, [viewer]: false } });
    } else matches.delete(pairKey(viewer, t));
    // An ask to let one of them into a meeting the other is in ends.
    for (const j of joins.values()) {
      if (j.state !== 'open') continue;
      if ((j.who === t && inGroup(j.group).has(viewer)) || (j.who === viewer && inGroup(j.group).has(t))) { j.state = 'no'; j.doneAt = now(); }
    }
    // In a meeting of more than two, the one who blocked leaves it: never at one spot, under one number, with them.
    if (m) {
      for (const x of matches.values()) {
        if (groupOf(x) !== groupOf(m) || x.finishedAt || (x.a !== viewer && x.b !== viewer)) continue;
        x.finishedAt = now();
        x.left = viewer;
        x.finishAsk = null;
      }
      endAsks((j) => j.group === groupOf(m) && j.via === viewer);
    }
    for (const k of [viewer + '>' + t, t + '>' + viewer]) for (const play of Object.values(plays)) play.yeses.delete(k);
    sweepNotes();   // what they wrote each other goes now, not at the next sweep
    return true;
  }

  /** A block taken back by the one who made it: only theirs, so a block the other way still stands. What it ended stays ended. */
  function unblock(viewer, h) {
    early.get(viewer)?.delete(h);
    const mine = blocks.get(viewer);
    if (!mine) return false;
    const e = matchOther(viewer, h) ?? endedOther(viewer, h);
    const t = e && mine.has(e) ? e : [...mine].find((id) => handles.get(viewer)?.get(id) === h || handleOf(viewer, id) === h);
    if (!t) return false;
    // The meeting it called off goes, so that the two can meet after all.
    if (matches.get(pairKey(viewer, t))?.hid === viewer) matches.delete(pairKey(viewer, t));
    return mine.delete(t);
  }

  /**
   * To the venue team: about someone, or about something. It keeps when, each side's band then, and the
   * reporter's own words — a string, or none. `help` asks the team to come: one at a time, and asking again while the
   * first is open only changes its words.
   */
  function report(viewer, h, why = '', { help = false, kind = null, quote = false, low = false, name = null } = {}) {
    if (!people.has(viewer)) return false;
    const t = h ? (resolveTonight(viewer, h) ?? matchOther(viewer, h) ?? endedOther(viewer, h)) : null;
    if (h && !t) return false;
    const open = help ? openHelp(viewer) : null;
    if (open) {
      const was = JSON.stringify([open.why, open.kind ?? null, !!open.low]);
      if (typeof why === 'string' && why.trim()) open.why = clip(why, WHY_MAX);   // asked again with no words, the ones they gave stand
      open.kind = kindOf(kind) ?? open.kind ?? null;
      open.fromBand = people.get(viewer).band;
      open.low = !!low;
      askedAgain(viewer, name);
      // The team hears of what changed as of a new ask, though not for every letter somebody goes on correcting.
      if (was === JSON.stringify([open.why, open.kind ?? null, open.low]) || (open.words ?? 0) >= WORDS_MAX) return true;
      if (now() - (open.wordsAt ?? -Infinity) < WORDS_GAP_MS) { open.wordsDue = true; return true; }   // helpWaiting() says it, once the gap is over
      open.words = (open.words ?? 0) + 1;
      open.wordsAt = now();
      return 'words';
    }
    // What they wrote to the reporter in a meeting, when the reporter chose to show it: only theirs, only what the reporter
    // was shown, and it goes with the report.
    const wrote = quote && t ? wroteTo(viewer, t) : [];
    reports.push({
      ...(help ? { help: true, comingAt: 0, ...(low ? { low: true } : {}) } : {}),   // low: their phone does not show that they asked
      ...(wrote.length ? { wrote } : {}),
      id: 'r' + nextReport++, at: now(), from: viewer, about: t,
      aboutBand: t ? (people.get(t)?.band ?? null) : null, fromBand: people.get(viewer).band,
      why: typeof why === 'string' ? clip(why, WHY_MAX) : '', handledAt: 0, kind: kindOf(kind),
      ...(help && name ? { name } : {}),
    });
    // Full: a report the team has handled goes first, the oldest of those, then the oldest of the rest, and an ask for help last.
    while (reports.length > REPORTS_MAX) {
      const over = [(x) => x.handledAt, (x) => !x.help].map((f) => reports.findIndex(f)).find((i) => i >= 0) ?? 0;
      reports.splice(over, 1);
    }
    return true;
  }

  /** Whether somebody stands behind a handle or a meeting's id tonight, for a report about them. */
  const knows = (viewer, h) => !!(resolveTonight(viewer, h) ?? matchOther(viewer, h) ?? endedOther(viewer, h));

  /**
   * The reports that cannot wait and that the team has not taken on or dealt with: an ask for help, one of the urgent kinds,
   * or one about somebody whom more than one person has reported tonight, while they are still on the app
   * (app/staff/list.js isUrgent).
   */
  function pressing() {
    const by = new Map();
    for (const r of reports) if (r.about) by.set(r.about, (by.get(r.about) ?? new Set()).add(r.from));
    return reports.filter((r) => !r.handledAt && !r.takenBy && (r.help || REPORT_KINDS[r.kind]?.urgent || (by.get(r.about)?.size > 1 && !benched.has(r.about))));
  }
  const urgentWaits = () => pressing().some((r) => !r.comingAt || r.unsure === r.comingAt);   // somebody is on the way to that one already

  /** Whether anybody's ask for help is open. */
  const openHelps = () => reports.some((r) => r.help && !r.handledAt);
  /** A person's ask for help that the team has not dealt with, or null. */
  const openHelp = (id) => reports.find((r) => r.help && r.from === id && !r.handledAt) ?? null;

  /**
   * Reports that cannot wait and that nobody on the team has answered, asks for help first of all, each HELP_AGAIN_MS since it was made or last said again, and
   * HELP_AGAIN_MAX times at most. True when there is one to say again now: the relay calls the team's devices once more.
   */
  function helpWaiting() {
    let again = false;
    for (const r of reports) {
      if (!r.wordsDue || now() - r.wordsAt < WORDS_GAP_MS) continue;
      r.wordsDue = false;
      if (r.handledAt) continue;
      r.words += 1;
      r.wordsAt = now();
      again = true;
    }
    // Somebody said that they were on the way, and it is still open: did they get there? Asked once.
    for (const r of reports) {
      if (!r.help || r.handledAt || !r.comingAt || r.unsure === r.comingAt || now() - r.comingAt < GOING_LONG_MS) continue;
      r.unsure = r.comingAt;
      r.again = (r.again ?? 0) + 1;
      again = true;
    }
    for (const r of pressing()) {
      if (r.comingAt || (r.reply && !(Math.max(r.offAt || 0, r.newAt || 0) > r.reply.at)) || (r.again ?? 0) >= HELP_AGAIN_MAX) continue;
      if (now() - (r.againAt ?? r.since ?? r.at) < HELP_AGAIN_MS) continue;
      r.again = (r.again ?? 0) + 1;
      r.againAt = now();
      again = true;
    }
    return again;
  }

  /** Something the team changed, for its log: what kind, and the words or names it was about. */
  function logAdd(kind, text = '') {
    teamLog = [...teamLog, { id: (teamLog.at(-1)?.id ?? 0) + 1, at: now(), kind, ...(text ? { text: clip(plain(text), NOTICE_MAX) } : {}) }].slice(-LOG_MAX);
  }

  /** A line on the team's board, or one taken off it. The oldest makes room for the newest. True when that changed it. */
  function boardAdd(text, by) {
    const line = (v, max) => clip(plain(String(v ?? '').replace(/\s+/g, ' ')), max);
    const t = line(text, TEAM_NOTE_MAX);
    if (!t || (teamLines.at(-1)?.text === t && now() - teamLines.at(-1).at < REPLY_GAP_MS)) return false;
    const who = line(by, TEAM_NAME_MAX);
    teamLines = [...teamLines, { id: 'l' + nextLine++, text: t, ...(who ? { by: who } : {}), at: now() }].slice(-BOARD_MAX);
    return true;
  }
  function boardDrop(id) {
    const had = teamLines.length;
    teamLines = teamLines.filter((x) => x.id !== id);
    return teamLines.length < had;
  }

  /**
   * More about a report already made, by whoever made it: MORE_MAX times. One the team had dealt with is open again, since
   * something is still wrong. Staff see the words with it, and still not from whom.
   */
  function reportMore(viewer, reportId, text) {
    const r = reports.find((x) => x.id === reportId && x.from === viewer && !x.help);
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), WHY_MAX);
    if (!r || !t || (r.more?.length ?? 0) >= MORE_MAX) return false;
    r.more = [...(r.more ?? []), { text: t, at: now() }];
    r.handledAt = 0;
    return true;
  }

  /** The team's words to someone who asked for help or made a report, on that person's phone alone: the last one stands until it is dealt with. */
  function replyTo(reportId, text) {
    const r = reports.find((x) => x.id === reportId && !x.handledAt);
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), REPLY_MAX);
    if (!r || !t || (r.reply?.text === t && now() - r.reply.at < REPLY_GAP_MS)) return false;
    r.reply = { text: t, at: now() };
    answered(r);
    return true;
  }

  /** The team's own words on a report, for whoever has the page next: kept with it, and seen by staff only. */
  function noteOn(reportId, text) {
    const r = reports.find((x) => x.id === reportId);
    const t = clip(plain(String(text ?? '').replace(/\s+/g, ' ')), TEAM_NOTE_MAX);
    if (!r || (r.note || '') === t) return false;
    r.note = t;
    return true;
  }

  /**
   * Asked for once more while the ask is open: the same ask, and not a new wait. `name` is the one the phone sent it under
   * (`once`, relay/server.js), and none from the wrist. A cancel said before this, and here only now, is not for it.
   */
  function askedAgain(viewer, name = null) {
    const r = openHelp(viewer);
    if (!r) return false;
    r.since ??= r.at;
    r.at = Math.max(now(), r.at + 1);
    r.name = name;
    return true;
  }

  /**
   * I'M OK NOW: the one who asked closes it themselves, and the team sees that they did. It may have waited long for a signal,
   * so it says which ask it is for: `at` as the phone last saw it, or `but`, the names of those it sent. One asked for since,
   * from the wrist for example, stays open. With neither it is a page from before this, and closes what is open. `again`: said
   * once more by a page that was loaded again, so it does not close one that the team has opened again.
   */
  function helpOver(viewer, { at, but, again } = {}) {
    const r = openHelp(viewer);
    if (!r) return false;
    if ((at !== undefined || but !== undefined) && at !== r.at && !(r.name && Array.isArray(but) && but.includes(r.name))) return false;
    if (again === true && r.reopened) return false;
    r.handledAt = now();
    r.okAt = now();
    return true;
  }

  /** Somebody on the team takes a report on, by the name they go by there, or lets it go with none. For staff only. */
  function takeOn(reportId, by, was) {
    const r = reports.find((x) => x.id === reportId);
    const name = clip(plain(by), TEAM_NAME_MAX);
    if (!r || (r.takenBy || '') === name) return false;
    // `was`: who had it on the page that was tapped. Two who tap in the same second would each think that it is theirs.
    if (typeof was === 'string' && was !== (r.takenBy || '')) return false;
    r.takenBy = name;
    if (name) answered(r);
    return true;
  }

  /** The first the team did about an ask for help, by whichever way: how long people wait is worked out from it. */
  const answered = (r) => { if (r.help && !r.okAt) r.answeredAt ??= now(); };

  /** Staff say someone is on the way to an ask for help, or take that back. The one who asked is told. */
  /**
   * Each of the team says it for themselves: `who` is their page's own name for itself, `by` theirs on the team. Whoever asked
   * is told that somebody is coming while anybody is. `all`: nobody is going, said for everyone. A page from before this gives
   * no `who`, and takes back the lot.
   */
  function markComing(reportId, on, { who, by = '', all = false } = {}) {
    const r = reports.find((x) => x.id === reportId && x.help);
    if (!r || r.handledAt) return false;
    const me = typeof who === 'string' ? who.slice(0, 16) : '', was = r.going ?? [];
    if (on) {
      const name = clip(plain(by), TEAM_NAME_MAX), mine = was.find((g) => g.who === me);
      if (mine) mine.by = name || mine.by;   // said again, now with a name to it
      else r.going = [...was, { who: me, by: name, at: now() }].slice(-GOING_MAX);
    } else {
      const left = all || !me ? [] : was.filter((g) => g.who !== me);
      if (me && !all && left.length === was.length) return false;   // not theirs to take back
      r.going = left;
      if (left.length) return true;
    }
    // Taken back: the one who asked is told, and the ask waits for an answer again as if nobody had seen it.
    if (!on && r.comingAt) Object.assign(r, { offAt: now(), again: 0, againAt: now() });
    r.comingAt = on ? (r.comingAt || now()) : 0;
    if (on) answered(r);
    return true;
  }

  /**
   * Staff take down what the person a report is about has put up: their pick, clip, dances sent, words on how to spot them
   * and notes. They stay in the room, are told the venue did it and not who reported, and may put up something else.
   */
  function wipe(reportId) {
    const r = reports.find((x) => x.id === reportId);
    const id = r?.about;
    if (!id || (r.wipedAt && now() - r.wipedAt < WIPE_GAP_MS)) return false;
    if (people.has(id)) pick(id, '');
    postClip(id, null);
    looks.delete(id);
    for (const k of [...dances.keys()]) if (k.startsWith(id + '>')) dances.delete(k);
    for (const m of matches.values()) if (m.a === id || m.b === id) m.picks[id] = null;
    for (const [g, list] of notes) notes.set(g, list.filter((n) => n.by !== id));
    r.wipedAt = now();
    wiped.set(id, r.wipedAt);
    return true;
  }

  /**
   * Staff take the person a report is about off the app for tonight, or let them back on: hidden from everyone, able to
   * show no card and send nothing, and out of the meetings they were in. Told so on their own phone, and nobody else is.
   */
  function bench(reportId, on) {
    const id = reports.find((x) => x.id === reportId)?.about;
    if (!id || benched.has(id) === !!on) return false;
    if (!on) {
      benched.delete(id);
      return true;
    }
    if (people.has(id)) setInvisible(id, true, 'staff');
    benched.set(id, now());
    postClip(id, null);
    for (const m of matches.values()) {
      if (m.finishedAt || (m.a !== id && m.b !== id)) continue;
      Object.assign(m, { finishedAt: now(), left: id, finishAsk: null, ...(m.found[m.a] && m.found[m.b] ? {} : { cant: true }) });
    }
    endAsks((j) => j.who === id || j.via === id);
    sweepNotes();
    return true;
  }

  /**
   * How the room is doing, for its staff: how many are here, showing each card, and how many have met. Counts only, and
   * one under FEW is said as "under FEW" (`few`), so a quiet room never points at a person.
   */
  function pulse() {
    const asks = reports.filter((r) => r.help);
    const waits = asks.filter((r) => r.answeredAt).map((r) => r.answeredAt - (r.since ?? r.at)).sort((a, b) => a - b);
    const count = (n) => (n > 0 && n < FEW ? { few: true } : { n });
    const here = [...people.values()];
    const live = [...matches.values()];
    return {
      here: count(here.length),
      cards: Object.fromEntries(INTENTS.map((c) => [c, count(here.filter((p) => p.armed === c && !p.invisible).length)])),
      matched: count(new Set(live.flatMap((m) => [m.a, m.b])).size),
      found: count(new Set(live.filter((m) => m.found[m.a] && m.found[m.b]).flatMap((m) => [m.a, m.b])).size),
      // Asks for help, which staff see one by one anyway: how many, how many were answered, and the middle wait in seconds.
      help: { asked: asks.length, answered: waits.length, ...(waits.length ? { wait: Math.round(waits[Math.floor((waits.length - 1) / 2)] / 1000) } : {}) },
    };
  }

  /**
   * What the venue's staff may see, newest first: when; the person as `tagOf(id)`, with how many reports
   * tonight are about them and from how many people; their band then and now, or `left`; the reporter's band
   * then; the words; and when it was handled, or 0. Nothing names who reported.
   */
  function staffReports(tagOf) {
    const about = new Map();   // id -> { times, from: Set of reporters }
    for (const r of reports) {
      if (!r.about) continue;
      if (!about.has(r.about)) about.set(r.about, { times: 0, from: new Set() });
      about.get(r.about).times += 1;
      about.get(r.about).from.add(r.from);
    }
    return reports.map((r) => ({
      id: r.id, at: r.at, about: r.about ? tagOf(r.about) : null,
      times: r.about ? about.get(r.about).times : 0,
      people: r.about ? about.get(r.about).from.size : 0,
      bandNow: r.about ? (people.get(r.about)?.band ?? 'left') : null,
      bandThen: r.aboutBand, fromThen: r.fromBand, why: r.why, handledAt: r.handledAt,
      ...(r.kind ? { kind: r.kind } : {}), ...(r.takenBy ? { takenBy: r.takenBy } : {}),
      ...(r.about && benched.has(r.about) ? { benched: true } : {}),
      ...(r.note ? { note: r.note } : {}), ...(r.wipedAt ? { wipedAt: r.wipedAt } : {}), ...(r.again ? { again: r.again } : {}),
      // An ask for help says where the one asking is now, since somebody is walking to them: their area, never more.
      ...(r.help ? { help: true, ...(r.low ? { low: true } : {}), comingAt: r.comingAt || 0, going: (r.going ?? []).map((g) => ({ ...g })), okAt: r.okAt || 0, ...(r.words ? { words: r.words, wordsAt: r.wordsAt } : {}), fromNow: people.get(r.from)?.band ?? 'left', ...(!people.has(r.from) && r.lastBand ? { fromLast: r.lastBand } : {}) } : {}),
      ...(r.reply ? { reply: { ...r.reply } } : {}), ...(r.more ? { more: r.more.map((x) => ({ ...x })) } : {}), ...(r.wrote ? { wrote: r.wrote.map((x) => ({ ...x })) } : {}),
    })).reverse();
  }

  /** Staff mark a report handled, or open it again. Marking it twice keeps the first time. False if it is not here. */
  function markHandled(reportId, on) {
    const r = reports.find((x) => x.id === reportId);
    if (!r) return false;
    // Opened again, it waits for an answer from now, and neither an old ON THE WAY taken back nor an I'M OK is still said of it.
    if (!on && r.handledAt) {
      // Whoever went the first time is not on the way now, unless HANDLED was only a slip of the finger.
      if (now() - r.handledAt > SLIP_MS) Object.assign(r, { takenBy: '', going: [], newAt: now() }, r.help ? { comingAt: 0 } : {});
      Object.assign(r, { okAt: 0, offAt: 0, again: 0, againAt: now(), reopened: true });
    }
    r.handledAt = on ? (r.handledAt || now()) : 0;
    if (on) answered(r);
    return true;
  }

  /** At 06:00: the reports `old(at)` says are a night that is over. Kept in order, so the oldest go until one is not. */
  function forgetReports(old) {
    let n = 0;
    while (n < reports.length && old(reports[n].at)) n += 1;
    reports.splice(0, n);
    return n > 0;
  }

  /** A match is addressed by its id once it exists; this finds the other side of one. */
  /** The other one in a match a block ended, for the two in it only: what lets the one blocked still report (F12). */
  function endedOther(viewer, id) {
    const e = ended.get(id);
    return e && (e.a === viewer || e.b === viewer) ? (e.a === viewer ? e.b : e.a) : null;
  }

  function matchOther(viewer, id) {
    for (const m of matches.values()) {
      if (m.id === id && (m.a === viewer || m.b === viewer)) return m.a === viewer ? m.b : m.a;
    }
    return null;
  }

  /**
   * Keep anyone? Only if you both do. Nothing is shared otherwise. The contact
   * is taken when you keep, so it still reaches them if your phone has since
   * left the room.
   */
  function keep(viewer, matchId, on) {
    for (const m of matches.values()) {
      if (m.id !== matchId || (m.a !== viewer && m.b !== viewer)) continue;
      // Called off before they found each other: nobody was met, so nobody is kept. The same words and the same answer
      // whether it was called off or ended by a block (`hid`), so that neither can be told from the other.
      if (on && m.cant && !(m.found[m.a] && m.found[m.b])) continue;
      m.keep[viewer] = !!on;
      m.contacts[viewer] = on ? (people.get(viewer)?.contact ?? m.contacts[viewer] ?? '') : '';
    }
  }

  /**
   * We found each other: like keeping, it counts only once both say so, and
   * one side's is never shown to the other. The first time each said it is
   * kept. False for a match that is not theirs, or is gone.
   */
  /** Code points a note keeps: printable, and no marks that turn the text around. */
  const plain = (s) => [...String(s ?? '')].filter((c) => {
    const k = c.codePointAt(0);
    return k >= 32 && k !== 127 && !(k >= 0x202a && k <= 0x202e) && !(k >= 0x2066 && k <= 0x2069);
  }).join('').trim();
  /** Is anyone in this meeting still looking for someone: a pair in it not finished and not found by both. */
  const looking = (g, among = [...matches.values()]) => among.some((x) => groupOf(x) === g && !x.finishedAt && !(x.found[x.a] && x.found[x.b]));
  /** May `id` read and write meeting `g`'s notes: still in it, and someone in it still looking. */
  const talkOpen = (g, id, among = [...matches.values()]) => looking(g, among)
    && among.some((x) => groupOf(x) === g && !x.finishedAt && (x.a === id || x.b === id));

  /**
   * After MEET and before everyone said FOUND: a few words to everyone in the meeting about where you are. False for
   * a meeting that is not theirs, closed, an empty note, or one past the ration.
   */
  /** ON MY WAY: told to everyone in the meeting, once, while they are still looking for each other. True when it was new. */
  function onWay(viewer, matchId) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    if (!m || benched.has(viewer) || !looking(groupOf(m)) || (m.meetAt ?? 0) > now() + ON_WAY_EARLY_MS) return false;
    let told = false;
    for (const x of matches.values()) {
      if (groupOf(x) !== groupOf(m) || x.finishedAt || (x.a !== viewer && x.b !== viewer) || onWayAt(x, viewer)) continue;
      x.onWay = { ...(x.onWay ?? {}), [viewer]: now() };
      told = true;
    }
    return told;
  }
  /** I'M HERE: at the spot, and waiting. Told the same way, and it says ON MY WAY too, had that not been said. */
  function there(viewer, matchId) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    if (!m || benched.has(viewer) || !looking(groupOf(m)) || (m.meetAt ?? 0) > now() + ON_WAY_EARLY_MS) return false;
    let told = false;
    for (const x of matches.values()) {
      if (groupOf(x) !== groupOf(m) || x.finishedAt || (x.a !== viewer && x.b !== viewer) || thereAt(x, viewer)) continue;
      if (!onWayAt(x, viewer)) x.onWay = { ...(x.onWay ?? {}), [viewer]: now() };
      x.there = { ...(x.there ?? {}), [viewer]: now() };
      told = true;
    }
    return told;
  }
  const thereAt = (m, id) => ((m.there?.[id] ?? 0) >= (m.movedAt ?? m.at) ? m.there?.[id] ?? null : null);
  /** When someone said it, for the time and place as they are now: moved since, or its number brought back, it is off. */
  const onWayAt = (m, id) => ((m.onWay?.[id] ?? 0) >= (m.movedAt ?? m.at) ? m.onWay?.[id] ?? null : null);

  function note(viewer, matchId, text) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    if (!m) return false;
    const group = groupOf(m);
    if (!talkOpen(group, viewer) || benched.has(viewer)) return false;
    const said = [...plain(text)].slice(0, NOTE_MAX).join('');
    if (!said) return false;
    const key = group + '>' + viewer;
    const mine = noteBy.get(key) ?? { n: 0, at: -Infinity };
    if (mine.n >= NOTE_EACH || now() - mine.at < NOTE_GAP_MS) return false;
    noteBy.set(key, { n: mine.n + 1, at: now() });
    notes.set(group, [...(notes.get(group) ?? []), { by: viewer, text: said, at: now() }].slice(-NOTES_KEPT));
    sweepNotes();
    return true;
  }

  // ---------- when and where, and spotting each other ----------
  //
  // A meeting starts now, at the spot it was given. Anyone in it may ask for another time or spot; it moves once everyone
  // else in it says yes, and one no leaves it as it was. Asks and the lines people are spotted by are kept in memory only
  // (as notes are), and go when nobody in the meeting is looking any more.

  /** Asks the others in a meeting to move it: `at` a time later tonight, or 0 for now; `spot` one of the venue's. */
  function askMove(viewer, matchId, at, spot) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    const g = m && groupOf(m);
    if (!m || !talkOpen(g, viewer) || benched.has(viewer)) return false;
    const later = at === 0 ? 0 : Number.isFinite(at) && at > now() && at <= now() + MOVE_AHEAD_MS ? at : null;
    if (later === null || !openSpots().includes(spot)) return false;
    if (spot === m.spot && later === (m.meetAt ?? 0)) return false;   // as it is already
    // One ask at a time: somebody else's is answered first, so nobody says yes to one and gets another.
    const open = openMove(g);
    if (open && open.by !== viewer) return false;
    // A ration of its own, that taking an ask back or a no does not give back; and after a no, a wait.
    const k = g + '>' + viewer;
    const mine = moveBy.get(k) ?? { n: 0, at: -Infinity };
    const said = stayed.get(g);
    if (mine.n >= MOVE_EACH || now() - mine.at < MOVE_GAP_MS || (said?.by === viewer && now() - said.at < MOVE_AFTER_NO_MS)) return false;
    moveBy.set(k, { n: mine.n + 1, at: now() });
    moves.set(g, { id: 'q' + nextMove++, by: viewer, at: now(), when: later, spot, yes: [viewer] });
    return true;
  }

  /** The ask open in a meeting, or null: one whose person has left it, or is off the app, is nobody's to answer. */
  function openMove(g) {
    const ask = moves.get(g);
    if (!ask) return null;
    if (inGroup(g).has(ask.by) && !benched.has(ask.by)) return ask;
    moves.delete(g);
    return null;
  }

  /**
   * Answers an ask to move a meeting: once everyone still in it said yes it moves, and one no ends the ask. The answer
   * names the ask it was given to, so a yes to one time and place is never a yes to another.
   */
  function answerMove(viewer, matchId, askId, yes) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    const g = m && groupOf(m);
    const ask = g && openMove(g);
    if (!ask || ask.id !== askId || !talkOpen(g, viewer) || benched.has(viewer)) return false;
    if (!yes) {
      moves.delete(g);
      if (ask.by !== viewer) stayed.set(g, { by: ask.by, at: now() });
      return true;
    }
    if (ask.yes.includes(viewer)) return false;
    ask.yes.push(viewer);
    if (![...inGroup(g)].every((id) => ask.yes.includes(id))) return true;
    moves.delete(g);
    for (const x of matches.values()) {
      if (groupOf(x) !== g || x.finishedAt) continue;
      x.spot = ask.spot;
      // Now means from this yes: the number shows for its fifteen minutes again.
      x.meetAt = ask.when || now();
      x.movedAt = now();
      delete x.movedBy;
    }
    return true;
  }

  /**
   * STILL LOOKING: the number has gone out and they have not found each other. Either may bring it back for everyone in the
   * meeting, at the same spot, for its fifteen minutes; AGAIN_MAX times a meeting, since it calls on the other's wrist too.
   */
  function lookAgain(viewer, matchId) {
    const m = [...matches.values()].find((x) => x.id === matchId && (x.a === viewer || x.b === viewer));
    const g = m && groupOf(m);
    if (!m || m.finishedAt || !talkOpen(g, viewer) || benched.has(viewer)) return false;
    if (meetingOpen(m, now()) || (m.meetAt ?? 0) > now() || (m.again ?? 0) >= AGAIN_MAX) return false;
    const n = (m.again ?? 0) + 1;
    for (const x of matches.values()) {
      if (groupOf(x) !== g || x.finishedAt) continue;
      Object.assign(x, { meetAt: now(), movedAt: now(), movedBy: 'again', againBy: viewer, again: n });
    }
    return true;
  }

  /** How the people you met will know you: a few words, for them alone. Empty takes it back. */
  function setLook(id, text) {
    if (!people.has(id)) return false;
    const t = [...plain(text)].slice(0, LOOK_MAX).join('');
    if (t === (looks.get(id) ?? '')) return true;       // said again after a reconnect
    if (!t) return looks.delete(id);                    // taking it back never waits
    // Rationed as notes are: it is words of one person's on another's screen.
    const mine = lookBy.get(id) ?? { n: 0, at: -Infinity };
    if (benched.has(id) || mine.n >= LOOK_EACH || now() - mine.at < LOOK_GAP_MS) return false;
    lookBy.set(id, { n: mine.n + 1, at: now() });
    looks.set(id, t);
    return true;
  }

  /** What a match says about its meeting's time and place, for one of its two people. */
  function moveFor(m, id) {
    if (m.finishedAt) return null;
    const ask = openMove(groupOf(m));
    if (!ask) return null;
    return { id: ask.id, at: ask.at, mine: ask.by === id, by: ask.by === id ? '' : nameIn(ask.by, groupOf(m)), when: ask.when, spot: ask.spot, answered: ask.yes.includes(id) };
  }

  /** The last QUOTES notes `from` wrote in meetings `to` is in, as `to` was shown them. */
  function wroteTo(to, from) {
    const out = [];
    for (const [g, list] of notes) if (inGroup(g).has(to)) for (const n of list) if (n.by === from && n.at >= cameInto(g, to)) out.push({ text: n.text, at: n.at });
    return out.sort((a, b) => a.at - b.at).slice(-QUOTES);
  }

  /** A meeting nobody is looking in any more keeps no notes: found by everyone, or ended. */
  function sweepNotes() {
    for (const map of [moves, stayed]) for (const g of [...map.keys()]) if (!looking(g)) map.delete(g);
    for (const k of [...moveBy.keys()]) if (!looking(k.slice(0, k.lastIndexOf('>')))) moveBy.delete(k);
    for (const g of notes.keys()) {
      if (looking(g)) continue;
      notes.delete(g);
      for (const k of noteBy.keys()) if (k.startsWith(g + '>')) noteBy.delete(k);
    }
  }
  /** When `id` came into meeting `g`: their first pair in it still going. */
  const cameInto = (g, id, among = [...matches.values()]) => Math.min(...among
    .filter((x) => groupOf(x) === g && !x.finishedAt && (x.a === id || x.b === id)).map((x) => x.at));

  function found(viewer, matchId) {
    for (const m of matches.values()) {
      if (m.id !== matchId || (m.a !== viewer && m.b !== viewer)) continue;
      if (m.cant) return false;   // called off: there is nobody to find
      // In a meeting of more than two, one FOUND counts for every pair the viewer is in: one number, one spot.
      for (const x of matches.values()) {
        if (groupOf(x) !== groupOf(m) || x.finishedAt || (x.a !== viewer && x.b !== viewer)) continue;
        if (!x.found[viewer]) x.found[viewer] = now();
      }
      if (!m.found[viewer]) m.found[viewer] = now();
      sweepNotes();
      return true;
    }
    return false;
  }

  /** Leaving the venue: whoever is still on the way to meet them is told they can't make it, and does not wait. */
  function callOff(id) {
    for (const m of [...matches.values()]) if (m.a === id || m.b === id) finish(id, m.id, 'cant');
  }

  /**
   * LET'S FINISH: one side asks to end the meeting kindly ('ask'); the other says yes ('yes', and it is finished for
   * both) or not yet ('no', and the ask is gone). A finished meeting stays finished. False for a match that is not
   * theirs, one already finished, or a word that does not fit where it is.
   */
  function finish(viewer, matchId, word) {
    for (const m of matches.values()) {
      if (m.id !== matchId || (m.a !== viewer && m.b !== viewer)) continue;
      if (m.finishedAt) return false;
      const group = groupOf(m);
      if (word === 'cant') {
        // CAN'T MAKE IT: before they have found each other, either may call it off alone. The other is told, kindly and
        // at once, so nobody is left standing at the bar. From a meeting of three or four it takes only you out.
        if (m.found[m.a] && m.found[m.b]) return false;
        for (const x of matches.values()) {
          if (groupOf(x) !== group || x.finishedAt || (x.a !== viewer && x.b !== viewer)) continue;
          x.finishedAt = now();
          x.left = viewer;
          x.cant = true;
          x.finishAsk = null;
        }
        endAsks((j) => j.group === group && j.via === viewer);
        if (people.get(viewer)?.armed === m.intent) arm(viewer, null, 'finish');
        sweepNotes();
        return true;
      }
      if (word === 'ask' && inGroup(group).size > 2) {
        // In a meeting of three or four, LET'S FINISH takes only you out, at once: the others go on.
        for (const x of matches.values()) {
          if (groupOf(x) !== group || x.finishedAt || (x.a !== viewer && x.b !== viewer)) continue;
          x.finishedAt = now();
          x.left = viewer;
          x.finishAsk = null;
        }
        endAsks((j) => j.group === group && j.via === viewer);
        if (people.get(viewer)?.armed === m.intent) arm(viewer, null, 'finish');
        return true;
      }
      if (word === 'ask') {
        // The ask takes the other's screen, so it is rationed: not again for FINISH_AGAIN_MS after a not yet, and
        // FINISH_ASKS a meeting at most from each side.
        if (m.finishAsk) return m.finishAsk.by === viewer;
        if (m.finishNo && m.finishNo.by !== viewer && now() - m.finishNo.at < FINISH_AGAIN_MS) return false;
        m.finishAsks = { ...(m.finishAsks || {}) };
        if ((m.finishAsks[viewer] || 0) >= FINISH_ASKS) return false;
        m.finishAsks[viewer] = (m.finishAsks[viewer] || 0) + 1;
        m.finishAsk = { by: viewer, at: now() };
        m.finishNo = null;
        return true;
      }
      if (!m.finishAsk || m.finishAsk.by === viewer) return false;
      if (word === 'yes') {
        m.finishedAt = now();
        m.finishAsk = null;
        // Finished, they are done with the card they met on: whoever is still on it is back to READY. A card chosen
        // since stays.
        for (const id of [m.a, m.b]) if (people.get(id)?.armed === m.intent) arm(id, null, 'finish');
        return true;
      }
      if (word === 'no') {
        m.finishNo = { by: viewer, at: now() };
        m.finishAsk = null;
        return true;
      }
      return false;
    }
    return false;
  }

  /** The other person in one of this person's matches, or null. Only the relay asks: no view carries it. */
  function partnerIn(viewer, matchId) {
    for (const m of matches.values()) {
      if (m.id !== matchId || (m.a !== viewer && m.b !== viewer)) continue;
      return m.a === viewer ? m.b : m.a;
    }
    return null;
  }

  /** The yeses of a card both ways round: to -> who gave them one, and from -> who they gave one. */
  const bothWays = (yeses, untold = null) => {
    const to = new Map();
    const from = new Map();
    for (const k of yeses.keys()) {
      const at = k.indexOf('>');
      const a = k.slice(0, at);
      const b = k.slice(at + 1);
      if (!to.has(b)) to.set(b, new Set());
      if (!from.has(a)) from.set(a, new Set());
      if (!untold?.has(k)) to.get(b).add(a);
      from.get(a).add(b);
    }
    return { to, from };
  };

  /**
   * The tracks most picked by the people showing, WANTED_MAX at most: { track, n }, as the first of them wrote it. Only
   * from FEW people up, as every count here: under that, the wall itself says all there is, and a count could give away
   * somebody a viewer is not shown.
   */
  function mostWanted(picked) {
    const by = new Map();
    for (const p of picked) {
      const k = trackKey(p.pick);
      if (!k) continue;
      if (by.has(k)) by.get(k).n += 1; else by.set(k, { track: p.pick, n: 1 });
    }
    return [...by.values()].filter((x) => x.n >= FEW).sort((a, b) => b.n - a.n).slice(0, WANTED_MAX);
  }

  /**
   * What every view of one push is made from, worked out once for all of them: who is showing, who is on each card, each
   * card's yeses by person, and the matches by person and by meeting. A view used to look all of it up again by walking the
   * whole room, and a push is as many views as there are people. Good only until something changes: a push makes its own.
   */
  function board() {
    const showing = [...people.values()].filter((p) => !p.invisible && !practises(p.id));
    const met = new Map();
    const groups = new Map();
    const add = (map, k, m) => { if (map.has(k)) map.get(k).push(m); else map.set(k, [m]); };
    for (const m of matches.values()) {
      if (m.hid !== m.a) add(met, m.a, m);
      if (m.hid !== m.b) add(met, m.b, m);
      add(groups, groupOf(m), m);
    }
    const on = (c) => { const n = showing.filter((p) => p.armed === c).length; return n >= FEW ? n : 0; };
    return {
      showing, met, groups, busy: Object.fromEntries(INTENTS.map((c) => [c, on(c)])),
      hi: showing.filter((p) => p.armed === 'hi'),
      picked: showing.filter((p) => p.pick),
      wanted: mostWanted(showing.filter((p) => p.pick)),
      dancing: showing.filter((p) => p.clip),
      teaming: quiz ? showing.filter((p) => p.armed === 'guess' && doneOf(p.id)) : [],
      waved: bothWays(waves, quietWaves), liked: bothWays(likes), danced: bothWays(dances), asked: bothWays(teams),
      asks: [...joins.values()].filter(joinOpen),
    };
  }

  /** A list of people showing (from a board), less whoever this person may not see: themselves, and a block either way. */
  const seesFrom = (id) => {
    if (!people.has(id) || people.get(id).invisible || practises(id)) return () => [];
    const mine = blocks.get(id);
    const friend = duos.get(id);   // they know where their own friend is
    const passed = passes.get(id);
    return (list) => list.filter((p) => p.id !== id && !passed?.has(handle(id, p.id)) && p.id !== friend && !mine?.has(p.id) && !blocks.get(p.id)?.has(id));
  };

  // ---------- a full room ----------
  //
  // A phone is sent LIST_MAX of a list, not all of it: nobody reads two hundred rows, and sending them to two hundred
  // phones is what a full room costs the relay most. Which ones is each viewer's own turn through the list, so everyone
  // is shown to somebody, and they stay while they are here; others() turns to the next. Whoever a yes went to or came
  // from is always among them.

  function someOf(id, list, all, must) {
    if (all.length <= LIST_MAX) return all;
    const k = id + '|' + list;
    if (!turns.has(k)) turns.set(k, { ids: new Set(), at: parseInt(handle(id, id).slice(0, 6), 16) });
    const turn = turns.get(k);
    const here = new Set(all.map((p) => p.id));
    for (const x of turn.ids) if (!here.has(x)) turn.ids.delete(x);
    for (let i = 0; i < all.length && turn.ids.size < LIST_MAX; i += 1) {
      turn.at = (turn.at + 1) % all.length;
      turn.ids.add(all[turn.at].id);
    }
    return all.filter((p) => turn.ids.has(p.id) || must(p));
  }

  /** The next LIST_MAX of a list ('near', 'wall', 'floor' or 'teams'), for one viewer. */
  function others(id, list) {
    const turn = turns.get(id + '|' + list);
    if (!turn) return false;
    turn.ids.clear();
    return true;
  }

  /** Everyone a person may see right now: nobody while they are NOT NOW. */
  const seen = (id) => (people.get(id)?.invisible || practises(id) ? [] : [...people.values()].filter((p) => shows(id, p.id)));
  /**
   * SAY HI's list: who is showing blue to this person, less anyone near hides
   * (below). The phone's list and wavesAt() both come from here.
   */
  const blueOf = (id, others) => others.filter((p) => p.armed === 'hi' && !hidden(id, p.id));


  // ---------- near ----------

  /** Has this person's band reported in the last HEARD_MS? */
  const listens = (id) => listening.has(id) && now() - listening.get(id).at <= HEARD_MS;
  /** Listed for `a` whatever the bands say: a wave either way that `a` knows of, or a match tonight. */
  const bound = (a, b) => waves.has(a + '>' + b) || (waves.has(b + '>' + a) && !quietWaves.has(b + '>' + a)) || matches.has(pairKey(a, b));

  /**
   * Hidden from a viewer only on evidence: both bands listening, on one
   * channel, the viewer's five worked out, and the other not in it nor bound
   * to them. A band just on, gone quiet or on another channel hides nobody.
   */
  function hidden(viewer, t) {
    if (!fives.has(viewer) || !listens(viewer) || !listens(t) || bound(viewer, t)) return false;
    return listening.get(viewer).ch === listening.get(t).ch && !fives.get(viewer).has(t);
  }

  /**
   * What one person's band heard: `near` is [{ id, rssi }] of other people in
   * the room, `marks` [{ area, rssi }] of the markers, each area a key of MARKS.
   */
  function heard(id, { ch, near = [], marks = [] } = {}) {
    if (!people.has(id)) return;
    const at = now();
    listening.set(id, { at, ch });
    for (const { id: other, rssi } of near) {
      if (other === id || !people.has(other)) continue;
      const k = id + '>' + other;
      if (!samples.has(k)) samples.set(k, []);
      samples.get(k).push({ at, rssi });
    }
    for (const { area, rssi } of marks) {
      if (!Object.hasOwn(MARKS, area)) continue;
      const was = markers.get(area) ?? { at: 0, clearAt: 0 };
      markers.set(area, { at, clearAt: rssi >= markFloor ? at : was.clearAt });
      if (!marked.has(id)) marked.set(id, new Map());
      const m = marked.get(id);
      if (!m.has(area)) m.set(area, []);
      m.get(area).push({ at, rssi });
    }
  }

  /**
   * The markers heard tonight, for the venue's staff: [{ area, state, at? }]. `ok` was heard loud enough to name its area in
   * the last MARK_QUIET_MS, `faint` was only heard, and `quiet` was not, since `at`. Never by how many, or by whom.
   */
  function markersOut() {
    const lately = (t) => now() - t <= MARK_QUIET_MS;
    return Object.keys(MARKS).filter((area) => markers.has(area)).map((area) => {
      const { at, clearAt } = markers.get(area);
      return lately(clearAt) ? { area, state: 'ok' } : lately(at) ? { area, state: 'faint' } : { area, state: 'quiet', at };
    });
  }

  /** How near b is to a: the median of what a's own band heard of b's, or null. nearTick() drops the old first. */
  const score = (a, b) => median(samples.get(a + '>' + b) ?? []);

  /**
   * A person's band, from the markers their band heard in HEARD_MS: the one
   * they are in while it is markFloor - MARK_HOLD or louder and no other is
   * MARK_HOLD louder; else the loudest, if markFloor or louder; else in this room.
   */
  function areaOf(p) {
    // Its readings go with its last report: a band gone quiet HEARD_MS has none.
    const loud = [...(marked.get(p.id) ?? [])]
      .map(([area, list]) => ({ band: MARKS[area], s: median(list) }))
      .sort((x, y) => y.s - x.s);
    const here = loud.find((x) => x.band === p.band);
    if (here && here.s >= markFloor - MARK_HOLD && loud[0].s < here.s + MARK_HOLD) return p.band;
    return loud.length && loud[0].s >= markFloor ? loud[0].band : BANDS[0];
  }

  /**
   * Works out each listening person's five: of the people on SAY HI whose
   * bands have a score with theirs, last time's five stay while among the
   * NEAR_KEEP strongest, and the free places go to the strongest others.
   * People bound to them take no place. Then each person's band, from the
   * markers (areaOf()). True if anyone's five or band changed.
   */
  function nearTick() {
    const fresh = (list) => list.filter((x) => now() - x.at <= HEARD_MS);
    for (const [k, list] of samples) {
      const kept = fresh(list);
      if (kept.length) samples.set(k, kept);
      else samples.delete(k);
    }
    for (const [id, m] of marked) {
      for (const [area, list] of m) {
        const kept = fresh(list);
        if (kept.length) m.set(area, kept);
        else m.delete(area);
      }
      if (!m.size) marked.delete(id);
    }
    for (const id of [...listening.keys()]) if (!people.has(id) || !listens(id)) listening.delete(id);
    let changed = false;
    for (const id of [...fives.keys()]) {
      if (!listening.has(id)) {
        fives.delete(id);
        changed = true;
      }
    }
    for (const id of listening.keys()) {
      const ranked = seen(id)
        .filter((p) => p.armed === 'hi' && listening.has(p.id) && !bound(id, p.id))
        .map((p) => ({ id: p.id, s: score(id, p.id) }))
        .filter((x) => x.s !== null)
        .sort((x, y) => y.s - x.s);
      const strongest = new Set(ranked.slice(0, NEAR_KEEP).map((x) => x.id));
      const last = fives.get(id) ?? new Set();
      const five = [...last].filter((x) => strongest.has(x));
      for (const x of ranked) if (five.length < NEAR_FIVE && !five.includes(x.id)) five.push(x.id);
      if (!fives.has(id) || five.length !== last.size || five.some((x) => !last.has(x))) changed = true;
      fives.set(id, new Set(five));
    }
    for (const p of people.values()) {
      const band = areaOf(p);
      if (band !== p.band) {
        p.band = band;
        changed = true;
      }
    }
    return changed;
  }

  /**
   * The waves a person's phone lists as waved at them and not yet waved back,
   * newest first, each with its number: what their wristband is told.
   */
  function wavesAt(id, b = board()) {
    const from = b.waved.to.get(id);
    if (!from) return [];
    return blueOf(id, seesFrom(id)(b.hi.filter((p) => from.has(p.id))))
      .filter((p) => !waves.has(id + '>' + p.id))
      .map((p) => ({ handle: handle(id, p.id), n: waves.get(p.id + '>' + id) }))
      .sort((a, b) => b.n - a.n);
  }

  /**
   * Everything one phone may know, and nothing else. `b` is the board of the push it is for. A wristband shows none of the
   * cards' lists, so its view is made without them (`lists` false).
   */
  function viewFor(id, b = board(), { lists = true } = {}) {
    const me = people.get(id);
    if (!me) return null;
    const sees = seesFrom(id);
    const met = b.met.get(id) ?? [];
    const row = (p) => ({ handle: handle(id, p.id), band: seenBand(p.id), ...(friendOf(p.id) ? { two: true } : {}) });
    const counts = {};
    // Whether anyone is on a card this person asked about: what its list would show them, and no more.
    const anyOn = (card) => { let n = 0; if (!pausedAt && !isClosed(card)) plays[card].rows(id, sees, row, b, (all) => { n = all.length; return []; }); return n > 0; };
    return {
      me: {
        armed: me.armed, invisible: me.invisible, was: me.invisible ? comeBackTo(me) : null, practice: practises(id), pick: me.pick, band: seenBand(id), name: me.name, clip: me.clip?.ref ?? null, ...(b.danced.from.get(id)?.size ? { backs: b.danced.from.get(id).size } : {}), clipKind: me.clip ? clipKind(me.clip.ref) : null,
        look: looks.get(id) ?? '',
        until: timers.get(id) ?? null,
        ...(goBy.has(id) ? { goBy: goBy.get(id), ...(goBy.get(id) <= now() ? { goNow: true } : {}) } : {}),
        duo: duoFor(id),
        rev: me.rev, seq: me.seq, by: me.by, fresh: me.by === 'relay', benched: benched.has(id),
        ...(wiped.has(id) ? { wiped: wiped.get(id) } : {}),
        ...(watching.has(id) ? { watch: watching.get(id).map((card) => ({ card, on: anyOn(card) })) } : {}),
      },
      // Each card's list: near, wall and floor (plays, above).
      // A card the venue closed tonight lists nobody.
      ...Object.fromEntries((lists ? Object.entries(plays) : []).map(([card, play]) => [play.list, pausedAt || isClosed(card) ? [] : play.rows(id, sees, row, b, (all, must) => {
        counts[play.list] = all.length;
        return someOf(id, play.list, all, must);
      })])),
      // How long each list is, when a phone is sent only some of it; and how many others called the opener.
      counts,
      calledToo: opener ? sees(b.picked).filter((p) => trackKey(p.pick) === trackKey(opener.track)).length : 0,
      // What became of this person's own reports: whether the team is on the way, or has dealt with it. Nobody else's.
      reported: reports.filter((r) => r.from === id).filter((r, i, mine) => i >= mine.length - REPORTED_KEPT || (r.help && !mine.slice(i + 1).some((x) => x.help)))
        .map((r) => ({ id: r.id, at: r.at, since: r.since ?? r.at, help: !!r.help, ...(r.name ? { name: r.name } : {}), ...(r.low ? { low: true } : {}), comingAt: r.comingAt || 0, handledAt: r.handledAt, okAt: r.okAt || 0, ...(r.offAt && !r.comingAt && !r.handledAt ? { offAt: r.offAt } : {}),
          ...(r.why ? { why: r.why } : {}), ...(r.kind ? { kind: r.kind } : {}), ...(r.about ? { person: true } : {}), ...(r.takenBy ? { taken: true } : {}),
          ...(r.more ? { more: r.more.map((x) => ({ ...x })) } : {}), ...(r.wrote ? { quoted: true } : {}), ...(!r.help && (r.more?.length ?? 0) < MORE_MAX ? { canAdd: true } : {}),
          ...(r.reply ? { reply: { ...r.reply } } : {}) })),
      // How many people each card has on it, for someone deciding: never under FEW, so it points at nobody.
      busy: b.busy,
      wanted: b.wanted,
      // The cards open here tonight, in their order: the ones a phone lays out and a person may arm.
      cards: INTENTS.filter((c) => !isClosed(c)),
      // Shown greyed beside them, never armed: LET'S GUESS where there are no questions. A card the staff closed is not.
      resting: !quiz && !closed?.cards.includes('guess') ? ['guess'] : [],
      // LET'S GUESS: the questions, and for each one this person answered, how it went. Never anyone else's.
      quiz: quiz && !isClosed('guess') ? {
        questions: dealFor(id).map(({ q, order }) => ({ q: quiz[q].q, options: order.map((o) => quiz[q].options[o]) })),
        answered: (answers.get(id) ?? []).map((c, i) => {
          const { q, order } = dealFor(id)[i];
          return { choice: order.indexOf(c), right: c === quiz[q].answer, answer: order.indexOf(quiz[q].answer), fact: quiz[q].fact };
        }),
        done: doneOf(id),
        score: scoreOf(id),
        lastAt: lastAnswer.get(id) ?? null,
      } : null,
      // And, once the venue's staff name FIRST SONG?'s answer: the same for everyone.
      opener: opener ? { ...opener } : null,
      // What the venue's staff told everyone here, and the show's times if they moved them: the same for everyone.
      ...(pausedAt ? { paused: { at: pausedAt } } : {}),
      quietSet: quietSet(),
      info: infoOut(),
      waits: waitsNow(waits, now()),
      handed: handed.map((x) => ({ ...x })),
      notice: notice ? { ...notice } : null,
      ...(earlier.length ? { earlier: earlier.map(({ loud: _loud, ...x }) => x) } : {}),
      times: times ? { ...times } : null,
      // What the people here said this venue is, when nobody listed it.
      card: cardOut(),
      spots: openSpots(),
      easySpots: easySpots(), quieterSpots: quieterSpots(), ...(staffedSpots().length ? { staffedSpots: staffedSpots() } : {}),
      matches: met.map((m) => {
        const other = m.a === id ? m.b : m.a;
        const apart = !m.finishedAt && !(m.found[m.a] && m.found[m.b]);   // still looking for each other
        const both = m.keep[m.a] && m.keep[m.b];
        const rest = m.finishedAt ? [] : [...inGroup(groupOf(m), b.groups.get(groupOf(m)))].filter((x) => x !== id && x !== other);
        return {
          id: m.id, intent: m.intent, at: m.at, spot: m.spot, number: m.number,
          // When its people agreed to meet, if not at once; an ask to move it; and when yours was turned down.
          meetAt: m.meetAt ?? null, movedAt: m.movedAt ?? null, ...(m.movedBy ? { movedBy: m.movedBy === 'again' && m.againBy === id ? 'you' : m.movedBy } : {}),
          ...((m.again ?? 0) >= AGAIN_MAX ? { noMore: true } : {}), move: moveFor(m, id),
          stayedAt: stayed.get(groupOf(m))?.by === id ? stayed.get(groupOf(m)).at : null,
          // How to spot them: only while you are looking for each other.
          ...(!m.finishedAt && ways.has(other) ? { ways: ways.get(other) } : {}),
          ...(apart && findOf(m.spot) ? { find: findOf(m.spot) } : {}),
          ...(pronouns.has(other) ? { pronoun: pronouns.get(other) } : {}),
          ...(!m.finishedAt && tongues.has(other) ? { tongues: tongues.get(other) } : {}),
          look: !m.finishedAt && !(m.found[m.a] && m.found[m.b]) ? looks.get(other) ?? '' : '',
          // The meeting it is part of, and who else is still in it, by the names they gave.
          group: groupOf(m), with: rest.map((x) => nameIn(x, groupOf(m))).sort(),
          // Out of a meeting of more than two: 'you' left it, or 'them'.
          left: m.left ? (m.left === id ? 'you' : 'them') : null,
          // ON MY WAY, said by them and by you.
          ...(apart && onWayAt(m, other) ? { onWay: onWayAt(m, other) } : {}), ...(onWayAt(m, id) ? { iAmOnWay: true } : {}),
          ...(apart && thereAt(m, other) ? { there: thereAt(m, other) } : {}), ...(thereAt(m, id) ? { iAmThere: thereAt(m, id) } : {}),
          // Their phone has gone quiet for good (asleep, flat, or out of signal) while the two are still looking.
          ...(apart && !people.has(other) ? { away: true } : {}),
          // Called off before they found each other, by whoever left.
          ...(m.cant ? { cant: true } : {}),
          name: (m.hid ? '' : people.get(other)?.name) || m.names[other] || '', band: m.bands[other],
          pick: m.picks[other], yourPick: m.picks[id],
          score: m.scores?.[other] ?? null, yourScore: m.scores?.[id] ?? null,
          kept: m.keep[id], keptByBoth: both,
          contact: both ? m.contacts[other] : '',
          // Your own found; the time only once both said it, the later of the two.
          found: !!m.found[id],
          foundAt: m.found[m.a] && m.found[m.b] ? Math.max(m.found[m.a], m.found[m.b]) : null,
          // LET'S FINISH: who asked to end it ('you' or 'them'), when it ended, and, to the one who asked, when the
          // other said not yet.
          finishAsked: m.finishAsk ? (m.finishAsk.by === id ? 'you' : 'them') : null,
          finishedAt: m.finishedAt ?? null,
          notYetAt: m.finishNo && m.finishNo.by !== id ? m.finishNo.at : null,
        };
      }),
      // Each meeting you are in where someone is still looking: what its people said about where they are, by group.
      // Only what was said since you came into it. (A block takes the blocker out of the meeting, so nobody here is
      // someone they blocked.)
      talk: Object.fromEntries([...new Set(met.filter((m) => !m.finishedAt).map(groupOf))]
        .filter((g) => talkOpen(g, id, b.groups.get(g)))
        .map((g) => [g, { group: g, notes: (notes.get(g) ?? []).filter((n) => n.at >= cameInto(g, id, b.groups.get(g))).map((n) => ({ name: n.by === id ? '' : nameIn(n.by, g), text: n.text, at: n.at, mine: n.by === id })) }])),
      // Asks to let someone join a meeting you are in, yours to answer: the newcomer as a band and a pick, never a
      // name before the yes, and who they came by.
      joinAsks: b.asks.filter((j) => j.who !== id && !j.yes.includes(id) && inGroup(j.group, b.groups.get(j.group) ?? []).has(id))
        .map((j) => ({ id: j.id, intent: j.intent, at: j.at, band: seenBand(j.who), pick: people.get(j.who)?.pick ?? null,
          via: people.get(j.via)?.name || '' })),
      // Your own asks to join: how many yes are still to come, or when it did not happen. Never who said what.
      joining: [...joins.values()].filter((j) => j.who === id && joinState(j) !== 'in' && (joinState(j) === 'open' || now() - joinEnd(j) < JOIN_MS))
        .map((j) => ({ id: j.id, intent: j.intent, at: j.at,
          waiting: [...inGroup(j.group)].filter((x) => !j.yes.includes(x)).length,
          refusedAt: joinState(j) === 'no' ? joinEnd(j) : null })),
    };
  }

  /**
   * What a restart must carry (docs/superpowers/specs/2026-09-29-restart-persistence-design.md §1), as plain data:
   * no clip ref, and nothing a band heard.
   */
  function dump() {
    return {
      salt,
      people: [...people.values()].map((p) => ({ ...p })),
      blocks: [...blocks].map(([id, ids]) => [id, [...ids]]),
      waves: [...waves],
      quietWaves: [...quietWaves],
      latest: [...latest],
      likes: [...likes.keys()],
      dances: [...dances.keys()],
      // Kept apart from `dances`, so a build from before clips were kept reads this dump as it always did.
      danceClips: [...dances].filter(([, ref]) => ref),
      matches: [...matches.values()],
      joins: [...joins.values()],
      nextJoin,
      tombs: [...tombs],
      ended: [...ended].map(([id, e]) => ({ id, ...e })),
      reports: reports.slice(),
      nextReport,
      nextMatch,
      era,
      opener,
      notice, loudRead: [...loudRead], earlier, noArea: [...noArea], helpLow: [...helpLow],
      times,
      closed,
      quietTill,
      quietNext,
      places,
      bandsBack,
      waits,
      handed,
      pausedAt,
      seatedAt,
      unseatedAt,
      plans: plans.map((x) => ({ ...x })),
      teamBoard: teamLines.map((x) => ({ ...x })),
      teamLog: teamLog.map((x) => ({ ...x })),
      cardPlans,
      info,
      finds,
      benched: [...benched],
      timers: [...timers], goBy: [...goBy],
      duos: [...duos], duoPoints: [...duoPoints],
      taken: [...taken],
      card: card ? { fields: { ...card.fields }, lat: card.lat, lon: card.lon, at: card.at, wrong: { ...card.wrong }, hidden: card.hidden } : null,
      answers: [...answers],
      teams: [...teams.keys()],
      written,
      quizHash: quiz ? quizHash(quiz) : null,
      quizDeal: quiz ? QUIZ_DEAL : null,
    };
  }

  return {
    showFor, endTimers, takeBack, others, duoCode, duoType, duoSay, duoEnd,
    finish, admit, note, askMove, answerMove, setLook,
    join, leave, forgetPerson, forgetLeft, setProfile, arm, setInvisible, setPractice, unblock, knows, urgentWaits, sweepPractice, fromPhone, pick, postClip, setOpener, setNotice, setTimes, letGo,
    /** The opener as staff named it ({ track, at }), or null. */
    opener: () => (opener ? { ...opener } : null),
    /** The notice standing ({ text, at }), or null. */
    notice: () => (notice ? { ...notice } : null),
    /** The times as staff moved them (the five, and at), or null. */
    times: () => (times ? { ...times } : null),
    /** The cards staff closed tonight ({ cards, at }), or null while every card is open. */
    closed: () => (closed ? { cards: [...closed.cards], at: closed.at } : null),
    setInfo, info: infoOut,
    setQuiet, planQuiet, quietDue, quietNext: () => (quietNext ? { ...quietNext } : null), quietSet, quietOver, duoWord, duoPoint, setPlaces, wipe, lookAgain, setStepFree, setQuieter, setWatch, setTongues, setNoArea, setBetween, setWritten, setFind, setJustTwo, setWays, askBack, setSeated,
    /** Whether staff have said anything for tonight that an empty room must go on holding. */
    staffSaid: () => !!(opener || notice || times || closed || places || written || pausedAt || seatedAt || unseatedAt || bandsBack || waits.length || handed.length || plans.length || teamLines.length || teamLog.length || cardPlans.length || benched.size || quietSet() || quietNext || Object.keys(info).length || Object.keys(finds).length),
    seated,
    /** The ask for the wristbands ({ where, at }), or null. */
    handIn, handBack, handed: () => handed.map((x) => ({ ...x })),
    setPronoun, setGoBy, goDue, unclip, setPassed, setStaffed,
    setHelpLow, asksLow: (id) => helpLow.has(id),
    readLoud, loudRead: loudReadOut,
    setPaused, paused: () => (pausedAt ? { at: pausedAt } : null),
    setWait, waits: () => waitsNow(waits, now()),
    bandsBack: () => (bandsBack ? { ...bandsBack } : null),
    /** The spots as staff see them: every one, which are shut tonight, and which are step-free. */
    places: () => ({ all: [...spots], shut: places?.shut ?? [], easy: spots.filter((s) => easyNow().includes(s)), quieter: spots.filter((s) => quieterNow().includes(s)), staffed: spots.filter((s) => staffedNow().includes(s)), find: Object.fromEntries(spots.map((s) => [s, findOf(s)]).filter(([, t]) => t)) }),
    setClosed, planCards, dropCardPlan, cardsDue, cardPlans: () => cardPlans.map((x) => ({ ...x })), planNotice, dropPlan, dropLate, sendDue,
    /** The notices for later tonight, soonest first. */
    plans: () => plans.map((x) => ({ ...x })),
    /** The team's own board, oldest first, for staff alone. */
    teamBoard: () => teamLines.map((x) => ({ ...x })),
    logAdd, teamLog: () => teamLog.map((x) => ({ ...x })),
    boardAdd, boardDrop,
    helpOver, askedAgain, helpWaiting, openHelps, noteOn, replyTo, reportMore, onWay, there, callOff, markersOut, markComing, takeOn, bench, pulse,
    isBenched: (id) => benched.has(id),
    hasHelp: (id) => !!openHelp(id),
    /** Is this card closed here tonight: by staff, or LET'S GUESS for want of a quiz. */
    isClosed,
    /** Whether tonight's show brought LET'S GUESS its questions. */
    hasQuiz: () => !!quiz,
    /** What staff wrote, with the answers, for them alone; null where the show has its own questions. */
    written: () => (listed ? null : written?.list ?? []),
    fillCard, wrongCard,
    /** The venue card as the people here made it, `hidden` once two said its venue is wrong; null for none. */
    card: () => (card ? { ...cardOut(), hidden: card.hidden } : null),
    wave,wavedAtYou, wavesAt, like, unlike, danceBack, block, answer, team,
    /** The cards that have a yes here, in their order (tests/cards.test.js holds them to relay/cards.js). */
    played: () => Object.keys(plays),
    report, keep, found, partnerIn, heard, nearTick, board, viewFor, dump,
    /** How many handles the room holds now (a count for the tests, so the ones of people who left are seen to go). */
    handlesHeld: () => { let n = 0; for (const row of handles.values()) n += row.size; return n; },
    /** For the relay: who is here, so it knows whose view to push. */
    ids: () => [...people.keys()],
    has: (id) => people.has(id),
    /** When someone here was made in this room, or null for someone not here. */
    joinedAt: (id) => people.get(id)?.joinedAt ?? null,
    /** The rev a wristband's `set` must name (rule 1), or null for someone not here. */
    revOf: (id) => people.get(id)?.rev ?? null,
    /** What a wristband's wave back needs its person to show: SAY HI. */
    armedOf: (id) => people.get(id)?.armed ?? null,
    reports: () => reports.slice(),
    staffReports, markHandled, forgetReports,
    /** For the relay: does this venue hold any reports tonight? */
    hasReports: () => reports.length > 0,
    size: () => people.size,
    /** Whether this person was in the room earlier tonight. */
    wasHere: (id) => tombs.has(id),
  };
}
