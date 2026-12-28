// ON THE BEAT — what a wristband shows.
//
// The wristband is a light first and words second: from across a dark room it
// is a colour, and only up close two short lines. It shows nothing about
// anyone else except the meeting number, once both of you said yes, and while
// you show SAY HI, that someone waved at you and how many wait. Never who: no
// names, no photos, no picks but your own.
//
// Pure: everything it needs is passed in, so every state can be tested
// without a socket or a clock.

import { friendGood, friendQuiet, movedOn } from './calls.js';
import { INTENTS, cardOf } from './cards.js';

/** Pairing codes: letters only, none that look like another (no I, L or O). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const MEET_MS = 15 * 60_000;   // the number shows while the two of you find each other
const MEET_EARLY_MS = 2 * 60_000;     // a meeting set for later: the number is back this long before its time

/** Is a meeting's number showing: fifteen minutes from the yes, or from the time its people agreed on for later. */
export function meetingOpen(m, now) {
  if (m.foundAt || m.finishedAt) return false;
  return m.meetAt ? now >= m.meetAt - MEET_EARLY_MS && now < m.meetAt + MEET_MS : now - m.at < MEET_MS;
}
export const FOUND_SHOW_MS = 60_000;  // found by both: a band still plays it this long, if it was out of reach
export const CALLED_SHOW_MS = 60_000; // the opener named: a band whose person called it still plays it this long
export const GUESSED_SHOW_MS = 20_000; // LET'S GUESS: an answer, right or wrong, still plays this long after it was given
export const ON_WAY_EARLY_MS = 20 * 60_000;   // how long before a meeting set for later someone may say they are on their way
// LET'S FINISH: a meeting finished, or a not yet said to the one who asked, plays once on the band within this long.
export const FINISHED_SHOW_MS = 20_000;
export const SCORE_SHOW_MS = 8_000;    // and after the last one, LET'S GUESS on the band shows the score this long
export const LOW_AT = 20;             // a wristband at this battery or under may not last the night: its person and the team are told
export const DIM_AT = 15;             // percent; at or below it the light drops to half

/** A track as the words that make it the song, as the phone matches it (app/lib/opener.js trackKey()). */
export const trackKey = (t) => String(t ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const short = (s, n) => {
  const t = String(s || '').trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
};

/**
 * @param {object} p
 * @param {object|null} p.view    the paired person's viewFor(), or null when they are not in a room
 * @param {number|null} p.battery the wristband's own battery, percent
 * @param {string|null} p.code    set while the wristband is unpaired: the four letters to show
 * @param {number|null} p.check   set while a pairing waits for YES: the number the phone asks about
 * @param {boolean} p.waiting     after a relay restart, until its owner's phone claims it
 * @param {number} p.testUntil    TEST THE LIGHT runs until this time
 * @param {boolean|null} p.sound  the person's sound switch, once their phone has said it; null before
 * @param {boolean} p.dimmer      the person asked for a dimmer band, whatever its battery
 * @param {boolean} p.team        the venue has a team that may be asked to come: HELP joins the chooser
 * @param {boolean|null} p.beat   the person's beat switch, the same way
 * @param {boolean|null} p.calm   their calm switch: a call is one steady colour, and nothing blinks
 * @param {boolean|null} p.slow   their more-time switch: the face and a choice wait twice as long
 * @param {Array} p.waves         room.wavesAt(): who waved at the person and waits, newest first, as { handle, n }
 * @param {number} p.now
 *
 * A show made from the person's view carries `armed` (null for none) and the
 * view's `rev`; that is how the wrist tells a show about its person from one
 * that is not, and names the state a choice was made from. The others —
 * pairing, the check, the test light, waiting, and not in a room — carry
 * neither.
 *
 * Once the relay has heard the person's sound switch, every show to their band
 * carries it: their own, the test light (the white face that ends a pairing,
 * and TEST THE LIGHT) and not in a room. Letters, the check and waiting carry
 * none: those bands are nobody's yet, or not known to be whose. A show made
 * without a known switch is exactly the show made before there was one. The
 * beat switch rides beside it, on the same shows, the same way
 * (docs/superpowers/specs/2026-09-26-wrist-beat-design.md §3).
 *
 * A show about a person on SAY HI, a meeting's included, carries the waves
 * waiting for them as one small object: the newest one's handle (as the
 * person's own phone knows it), how many wait, and the newest one's number.
 * It is the same size however many wait, so it never outgrows the band's
 * buffer. Every other show carries none, which the wrist reads as nobody.
 *
 * A meeting its person said found keeps its number up, `FOUND: WAITING`, until
 * the other says it too (docs/superpowers/specs/2026-09-26-wrist-found-design.md).
 * Found by both, it is gone, and for FOUND_SHOW_MS every show about its person
 * but NOT NOW names it (`found`), so the band plays it once, even one that was
 * out of reach at the moment.
 *
 * Once the venue's staff name the opener (FIRST SONG?'s answer), for CALLED_SHOW_MS every show about a person whose
 * pick it was, but NOT NOW, says so (`calledIt`, with when it was named), so their band plays it once. A person who did
 * not call it is shown nothing: the band never says what anyone else picked, nor that they missed.
 *
 * LET'S GUESS: for GUESSED_SHOW_MS after an answer, every show about its person but NOT NOW says how many they have
 * answered and whether the last was right (`guessed`), so their band plays it once. For SCORE_SHOW_MS after the last,
 * the card's face shows the score ("4 / 5", "RIGHT") instead of its own words.
 */
export function bandShow({ view = null, battery = null, code = null, check = null, waiting = false, testUntil = 0, sound = null, beat = null, calm = null, slow = null, dimmer = false, waves = [], next = '', news = 0, team = false, now = Date.now() }) {
  if (check) return { kind: 'check', big: String(check) };
  if (code) return { kind: 'pairing', code };
  if (waiting) return { kind: 'waiting' };
  const said = { ...(sound === null ? {} : { sound }), ...(beat === null ? {} : { beat }), ...(calm === null ? {} : { calm }), ...(slow === null ? {} : { slow }) };
  if (testUntil > now) return { kind: 'test', ...said };
  const dim = dimmer || (battery !== null && battery <= DIM_AT);
  if (!view) return { kind: 'off', battery, away: true, ...said };
  // The cards the venue closed tonight, so SIDE steps over them: said only when there are some.
  const closed = view.cards ? INTENTS.filter((id) => !view.cards.includes(id)) : [];
  // LET'S FINISH from the wrist: the newest meeting not finished, unless its ask is already theirs and waiting.
  const open = view.matches.filter((m) => !m.finishedAt).sort((a, b) => b.at - a.at)[0];
  const fin = open && open.finishAsked !== 'you' ? { finish: String(open.number) } : {};
  // COMING from the wrist: the same meeting, while they are still to find each other; and once that was said, HERE.
  const way = open && !open.foundAt && !open.iAmThere && (open.meetAt ?? 0) <= now + ON_WAY_EARLY_MS ? { way: String(open.number), ...(open.iAmOnWay ? { here: true } : {}) } : {};
  const about = { armed: view.me.armed ?? null, rev: view.me.rev ?? 0, ...(next ? { next } : {}), ...(news ? { news: { n: news } } : {}), ...(closed.length ? { closed: closed.join(',') } : {}), ...way, ...fin, ...(team ? { help: true } : {}), ...said };
  // NOT NOW is black, completely. Nothing broadcasting, and nothing to read. It does say which card one SIDE hold
  // comes back to (N3), when there is one.
  if (view.me.invisible) {
    const { finish: _, way: __, here: ___, ...quiet } = about;
    return { kind: 'off', battery, quiet: true, ...quiet, ...(view.me.was ? { was: view.me.was } : {}) };
  }
  // The venue's team paused the app: no card, no number, nothing to answer. Help still can be asked for.
  if (view.paused) {
    const { finish: _, way: __, here: ___, ...still } = about;
    return { kind: 'off', battery, ...still };
  }
  const waved = view.me.armed === 'hi' && waves.length ? { waves: { ref: waves[0].handle, n: waves.length, seq: waves[0].n } } : {};
  // In a meeting of more than two, found plays once every pair in it is found, not at the first.
  const whole = (m) => view.matches.every((x) => (x.group ?? x.id) !== (m.group ?? m.id) || x.finishedAt || x.foundAt);
  const done = view.matches
    .filter((m) => m.foundAt && now - m.foundAt < FOUND_SHOW_MS && whole(m))
    .sort((a, b) => b.foundAt - a.foundAt)[0];
  // What the band plays once, whatever it shows: found by both, and the opener its person called.
  const plays = done ? { found: { n: done.number, intent: done.intent } } : {};
  const op = view.opener;
  const mine = trackKey(view.me.pick);
  if (op?.track && now - op.at < CALLED_SHOW_MS && mine && mine === trackKey(op.track)) plays.calledIt = { n: op.at };
  const quiz = view.quiz;
  const answered = quiz?.answered?.length ?? 0;
  const lately = (ms) => answered > 0 && Number.isFinite(quiz.lastAt) && now - quiz.lastAt < ms;
  if (lately(GUESSED_SHOW_MS)) plays.guessed = { n: answered, right: !!quiz.answered[answered - 1].right };
  // LET'S FINISH: finished, on both bands; not yet, on the asker's (only the asker's view carries it).
  // Someone else leaving a meeting of three or four is not yours finishing: theirs only.
  const ended = view.matches.filter((m) => m.finishedAt && m.left !== 'them' && now - m.finishedAt < FINISHED_SHOW_MS).sort((a, b) => b.finishedAt - a.finishedAt)[0];
  if (ended) plays.finished = { n: ended.finishedAt };
  const notYet = view.matches.filter((m) => m.notYetAt && now - m.notYetAt < FINISHED_SHOW_MS).sort((a, b) => b.notYetAt - a.notYetAt)[0];
  if (notYet) plays.notYet = { n: notYet.notYetAt };
  // The friend they came with asks if they are ok: the same yes-or-no face, first of all, for ASK_OK_MS or until it is
  // answered here or on the phone. SIDE says all good, FACE says come and find me. OK_NUMBER is no meeting's number.
  if (friendAsks(view, now)) return { kind: 'finish', big: 'YOU OK?', small: 'SIDE: YES FACE: NO', number: OK_NUMBER, dim, ...about, ...plays };
  // Asked by the other to finish: FINISH? takes the face until it is answered, here or on the phone.
  const asked = view.matches.filter((m) => m.finishAsked === 'them' && !m.finishedAt).sort((a, b) => b.at - a.at)[0];
  if (asked) return { kind: 'finish', big: 'FINISH?', small: 'SIDE: YES FACE: NO', number: String(asked.number), dim, ...about, ...plays };
  const meet = view.matches
    .filter((m) => meetingOpen(m, now))
    .sort((a, b) => (b.meetAt ?? b.at) - (a.meetAt ?? a.at))[0];
  // What was said just now stands on the number's small line for its half a minute: a band shows `next` on no meeting.
  if (meet) return { kind: 'meet', intent: meet.intent, big: String(meet.number), small: news && next ? next : meet.found ? 'FOUND: WAITING' : meet.there && now - meet.there < THERE_SHOW_MS ? "THEY'RE HERE" : meet.onWay && now - meet.onWay < ON_WAY_SHOW_MS ? "THEY'RE COMING" : 'MEET', dim, ...about, ...waved, ...plays };
  const card = cardOf(view.me.armed);
  if (!card) return { kind: 'off', battery, ...about, ...plays };
  if (card.id === 'guess' && quiz?.done && lately(SCORE_SHOW_MS)) {
    return { kind: card.id, intent: card.id, big: `${quiz.score.right} / ${quiz.score.of}`, small: 'RIGHT', dim, ...about, ...waved, ...plays };
  }
  const small = SMALL[card.id]?.(view) ?? '';
  return { kind: card.id, intent: card.id, big: card.band, small, dim, ...about, ...waved, ...plays };
}

/** A card's second line on the band, where it has one: SAY HI's meaning, and your own pick. */
const SMALL = {
  hi: () => 'blue means hello',
  song: (view) => short(view.me.pick, 16),
};

const THERE_SHOW_MS = 10 * 60_000;   // `THEY'RE HERE` stands longer: they are at the spot, waiting
const ON_WAY_SHOW_MS = 60_000;   // `THEY'RE COMING` stands under the number this long, and then it is MEET again
export const OK_NUMBER = '00';
const ASK_OK_MS = 2 * 60_000;
/** Whether the friend this person came with has asked `ok?` lately and has not been answered since. */
const friendAsks = (view, now) => {
  const { word, said } = view.me.duo ?? {};
  return word?.word === 'ok?' && now - word.at < ASK_OK_MS && !(said?.at > word.at);
};

/** What a friend's word says on the wrist, for half a minute. `ok?` has a face of its own, and all good says nothing. */
const DUO_LINES = { come: 'FRIEND: COME', wait: 'FRIEND: WAIT', going: 'FRIEND: LEAVING' };
const NEWS_SHOW_MS = 30_000;
const NEXT_NAMES = [['doors', 'DOORS'], ['support', 'SUPPORT'], ['break', 'BREAK'], ['headline', 'HEADLINE'], ['end', 'END']];

/**
 * What a woken band says under its card, and when the venue last spoke to its person: help on the way or a notice for
 * half a minute, else the meeting set for later, else the next thing in the show. `times` are the show's, those it was
 * given; `clockOf` gives a moment as the venue's own "20:45".
 */
export function bandNext({ view, times, clockOf, now, back = null, battery = null }) {
  // An ask kept off the screen (`low`) is kept off the wrist as well.
  const mine = (view.reported ?? []).filter((r) => !r.low && !r.handledAt);
  const asked = mine.filter((r) => r.help);
  const coming = asked.filter((r) => r.comingAt).at(-1)?.comingAt ?? 0;
  // The team's words about anything this person told them, not only an ask for help.
  const reply = mine.reduce((at, r) => Math.max(at, r.reply?.at ?? 0), 0);
  // Nobody is coming after all, or the ask was closed: never left standing as HELP IS COMING.
  const undone = (view.reported ?? []).reduce((at, r) => Math.max(at, r.help && !r.low ? Math.max(r.offAt ?? 0, r.handledAt && !r.okAt ? r.handledAt : 0) : 0), 0);
  const notice = view.notice?.at ?? 0;
  // About a meeting: not in NOT NOW, which a sleeping phone keeps to as well (calls.js ALWAYS).
  const meets = view.me.invisible ? [] : view.matches;
  const off = meets.filter((m) => m.cant && m.left === 'them').reduce((at, m) => Math.max(at, m.finishedAt), 0);
  const word = view.me.duo?.word;
  // `ok?` has a face of its own, except in NOT NOW, which shows none.
  const friend = word && (DUO_LINES[word.word] || (word.word === 'ok?' && view.me.invisible)) ? word.at : 0;
  const good = friendGood(view.me.duo) ? word.at : 0;       // the answer to a YOU OK? of theirs
  const silent = friendQuiet(view.me.duo, now);             // or none, for too long
  const go = view.me.goNow ? view.me.goBy : 0;
  // Still looking for each other: they are at the spot, or wrote where they are.
  const here = meets.reduce((at, m) => Math.max(at, !m.finishedAt && !m.foundAt && m.there ? m.there : 0), 0);
  const wrote = Object.values(view.me.invisible ? {} : view.talk ?? {}).reduce((at, t) => Math.max(at, ...t.notes.filter((n) => !n.mine).map((n) => n.at)), 0);
  // And what needs an answer, or has changed, about where they meet: the phone has it.
  const moved = meets.reduce((at, m) => Math.max(at, movedOn(m) ? m.movedAt : 0), 0);
  const ask = meets.reduce((at, m) => Math.max(at, !m.finishedAt && m.move && !m.move.mine && !m.move.answered ? m.move.at ?? 0 : 0), 0);
  const join = (view.me.invisible ? [] : view.joinAsks ?? []).reduce((at, j) => Math.max(at, j.at), 0);
  const news = Math.max(coming, undone, reply, go, notice, off, friend, good, silent, here, wrote, moved, ask, join, back?.at ?? 0, view.paused?.at ?? 0);
  if (news && now - news < NEWS_SHOW_MS) return { news, next: news === coming ? 'HELP IS COMING' : news === view.paused?.at ? 'PAUSED' : news === reply || news === undone ? 'TEAM: SEE PHONE' : news === go ? 'TIME TO GO' : news === good ? 'FRIEND: ALL GOOD' : news === silent ? 'FRIEND: NO ANSWER' : news === here ? "THEY'RE HERE" : news === wrote ? 'THEY WROTE' : news === moved ? 'MOVED: SEE PHONE' : news === ask ? 'NEW PLAN? PHONE' : news === join ? 'JOIN? SEE PHONE' : news === back?.at ? 'HAND ME BACK' : news === friend ? (DUO_LINES[word.word] ?? 'FRIEND: YOU OK?') : news === off ? "THEY CAN'T COME" : view.notice?.loud ? 'VENUE: SEE PHONE' : 'NOTICE: SEE PHONE' };
  if (asked.length) return { news: 0, next: coming ? 'HELP IS COMING' : view.teamAway ? 'FIND STAFF' : 'TEAM TOLD' };   // until the team is done
  if (view.paused) return { news: 0, next: 'PAUSED' };
  if (go) return { news: 0, next: 'TIME TO GO' };   // for as long as the relay says it
  const later = view.matches.filter((m) => m.meetAt && m.meetAt > now && !m.foundAt && !m.finishedAt).sort((a, b) => a.meetAt - b.meetAt)[0];
  if (later) return { news: 0, next: 'MEET ' + clockOf(later.meetAt) };
  if (back) return { news: 0, next: 'HAND ME BACK' };   // staff asked for the wristbands: said until it is off the wrist
  if (battery !== null && battery <= LOW_AT) return { news: 0, next: 'LOW BATTERY' };   // before the show's times: swapped, it says those again
  const at = mins(clockOf(now));
  const to = NEXT_NAMES.find(([k]) => /^\d{1,2}:\d{2}$/.test(times?.[k] ?? '') && mins(times[k]) > at);
  return { news: 0, next: to ? to[1] + ' ' + times[to[0]] : '' };
}

/** A clock time as minutes into its night, which ends at six. */
const mins = (t) => { const [h, m] = t.split(':').map(Number); return (h < 6 ? h + 24 : h) * 60 + m; };
/** A clock time as minutes past midnight, as a band is told it. */
export const minuteOf = (t) => { const [h, m] = t.split(':').map(Number); return (h % 24) * 60 + m; };
const isClock = (t) => /^\d{1,2}:\d{2}$/.test(t ?? '');

/**
 * On a seated night, how many minutes until people can leave their row: the break, or the end. Null when they can now,
 * before the support or in the break itself, and when the times that say so were not given.
 */
export function minsToGap(times, clock) {
  const at = mins(clock);
  const t = (k) => (isClock(times?.[k]) ? mins(times[k]) : null);
  const [support, pause, headline, end] = [t('support'), t('break'), t('headline'), t('end')];
  if (support !== null && at < support) return null;
  if (pause !== null && at >= pause && (headline === null || at < headline)) return null;
  const next = [pause, end].filter((x) => x !== null && x > at).sort((a, b) => a - b)[0];
  return next === undefined || next - at <= 5 ? null : next - at;   // five minutes off is as good as now
}

/** Whether the headline is on at `clock`, by the times given: from its start to the end. Never on without both. */
export const headlineOn = (times, clock) => isClock(times?.headline) && isClock(times?.end)
  && mins(clock) >= mins(times.headline) && mins(clock) < mins(times.end);

/** A fresh code, not one that is already waiting to be typed. */
export function newCode(taken, rand = Math.random) {
  for (let i = 0; i < 1000; i += 1) {
    let c = '';
    for (let k = 0; k < 4; k += 1) c += CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length)];
    if (!taken.has(c)) return c;
  }
  throw new Error('no free pairing code');
}

/** What the phone may type: its letters, upper-cased, and nothing else. */
export const cleanCode = (s) => String(s || '').toUpperCase().split('').filter((c) => CODE_LETTERS.includes(c)).join('').slice(0, 4);
