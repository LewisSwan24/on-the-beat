// ON THE BEAT — the wristband's own logic, for the stand-in at /band.
//
// The same machine as the `Wrist` class in firmware/src/band_logic.h, line
// for line: it takes key downs and ups, the link coming and going, the
// relay's frames and the time, and gives back the frames to send and the
// face to draw. tests/fixtures/wrist-cases.json is run against both, so the
// stand-in and the real wristband cannot drift apart.
//
// KEY1 is the face button: a press wakes the face for WAKE_MS, a hold of
// HOLD_MS is NOT NOW — or, on a check number, turns that check away. KEY2 is
// the side button: the first press shows what is
// armed, each press after moves a preview, and the choice is sent COMMIT_MS
// after the last press, or at once on a KEY2 hold. Leaving NOT NOW takes a
// KEY2 hold. The relay decides; the wrist only says what was chosen, and from
// which state (`basis`), and shows SET, CHANGED or NOT SENT by what comes back.
//
// It also reacts, in sound and light (docs/superpowers/specs/
// 2026-09-25-wrist-reactions-design.md). Each input is one moment; a moment's
// reactions play in order (a key or a result, then a call, then a warning),
// one after another, and a later moment's replace the one playing. sounds()
// gives the names of the sounds due to start since it was last asked.
//
// A wave at its person calls (docs/superpowers/specs/2026-09-25-wrist-waves-
// design.md): hello, and the HI blue three times, whatever the keys do.
//
// A SIDE hold on the meeting face says the two of you found each other
// (docs/superpowers/specs/2026-09-26-wrist-found-design.md). The relay counts
// it only once both have said it; until then the face says FOUND: WAITING.
// Found by both, both bands play the found chirp and flash the meeting's card
// three times, once for each number.
//
// Once the venue's staff name the opener, a band whose person called it plays
// the called-it chirp and flashes FIRST SONG's colour three times, once for
// each naming. A band whose person did not call it is not told anything.
//
// A lit card at rest pulses on the beat (docs/superpowers/specs/2026-09-26-
// wrist-beat-design.md): while listening() the band hears its microphone's
// five levels a block, and its tracker says where each beat's pulse falls.

import { CARDS, INTENTS } from '../../relay/cards.js';
import { createTracker, pulseLight } from './beat.js';
import { bandIdOf } from './sha256.js';

export const WAKE_MS = 6000;           // a KEY1 press shows the face this long
export const HOLD_MS = 1500;           // held this long: NOT NOW on KEY1, "send now" on KEY2
export const BAR_MS = 300;             // a KEY1 hold shows KEEP HOLDING from here
export const CHOOSE_MS = 6000;         // longest wait for the next KEY2 press before a choice is dropped
export const COMMIT_MS = 3000;         // after the last KEY2 step, the choice is sent (not from NOT NOW)
export const CONFIRM_MS = 10000;       // longest wait for the relay to show a sent choice
export const RESULT_MS = 3000;         // SET / NOT SENT / CHANGED stays on the face this long
export const PING_EVERY_MS = 2000;     // ask the relay this often...
export const DEAF_MS = 6000;           // ...and take this much silence as a dead socket
export const STALE_MS = 10000;         // out of reach this long, what the relay last said is not shown
export const QUIET_CONFIRM_MS = 3000;  // NOT NOW stays dark at least until the relay answers, or this long
export const BLINK_MS = 500;           // a meeting that calls blinks: its face this long, then off this long
export const HINT_MS = 3000;           // a press on the letters or the check says PAIR ON YOUR PHONE this long
export const PAIR_AWAKE_MS = 120000;   // new letters, or the waiting face, stay lit this long; so does a press on them

export const LIGHT_FULL = 255;
export const LIGHT_DIM = 128;
export const LIGHT_PAIR = 160;
export const LIGHT_AWAKE = 110;
export const LIGHT_OFF = 0;

/** The words each card shows, as relay/band.js bandShow() sends them. */
export const CARD_WORDS = Object.fromEntries(CARDS.map((c) => [c.id, c.band]));
/**
 * The card SIDE steps to from `card`: the next open one in the table, off after the last, unpair after off, and the
 * first open one after unpair. `closed` is the show's closed cards; the relay never closes them all. band_logic.h
 * cardAfter() is its twin.
 */
export const cardAfter = (card, closed = []) => {
  const order = [...INTENTS.filter((id) => !closed.includes(id)), 'off', 'unpair'];
  const i = order.indexOf(card);
  return i < 0 ? order[0] : order[(i + 1) % order.length];
};

/**
 * The card one SIDE out of NOT NOW comes back on (N3): the one the person had, when the show names it and it is still
 * open, or else the first open card. band_logic.h backTo() is its twin.
 */
export const backTo = (was, closed = []) => (INTENTS.includes(was) && !closed.includes(was) ? was : cardAfter('unpair', closed));
const LIT = [...INTENTS, 'meet'];

/**
 * The battery, small in the top right corner, on every lit face on black that does not already say it: the letters,
 * the check, a preview, a wave. Never on a card or a flash. band_logic.h withCorner() is its twin.
 */
export const withCorner = (f, battery) => {
  const says = f.big.includes('%') || f.small.includes('%');
  return battery >= 0 && f.light !== LIGHT_OFF && f.field === 'black' && !says ? { ...f, corner: battery + '%' } : { ...f, corner: '' };
};

/** Every constant above, by name: the fixtures' times are written in these. */
export const CONSTS = {
  WAKE_MS, HOLD_MS, BAR_MS, CHOOSE_MS, COMMIT_MS, CONFIRM_MS, RESULT_MS, PING_EVERY_MS, DEAF_MS,
  STALE_MS, QUIET_CONFIRM_MS, BLINK_MS, HINT_MS, PAIR_AWAKE_MS, LIGHT_FULL, LIGHT_DIM, LIGHT_PAIR, LIGHT_AWAKE, LIGHT_OFF, CARD_WORDS,
};

// The band's notes: F7 A7 C8 is the motif, "on-the-BEAT"; D8 tops it. The
// buzzer is loud from about 2.8 to 4.7 kHz, so every steady note sits there.
const F7 = 2794;
const A7 = 3520;
const C8 = 4186;
const D8 = 4699;
const FULL = 32767;  // volumes are Q15: 1.0 is 32767

// A segment: [wave, hz0, hz1, ms, env, a, b]. env 'flat' holds a; 'line' runs a to b;
// 'decay' starts at a and halves every b ms. For noise, hz is how often its level steps.
const note = (hz, ms) => ['square', hz, hz, ms, 'flat', FULL, 0];
const slide = (hz0, hz1, ms) => ['square', hz0, hz1, ms, 'flat', FULL, 0];
const fade = (hz, ms, v0, v1) => ['square', hz, hz, ms, 'line', v0, v1];
const struck = (hz, ms, v0, h) => ['square', hz, hz, ms, 'decay', v0, h];
const noise = (rate, ms, v0, v1) => ['noise', rate, rate, ms, 'line', v0, v1];
const rest = (ms) => ['rest', 0, 0, ms, 'flat', 0, 0];

/**
 * Every sound the wrist makes, in segments, at the buzzer's pitch: a speaker plays them an octave down.
 * band_logic.h SOUNDS is the same table. Chosen by ear on the band, 12 Oct 2026
 * (docs/superpowers/specs/2026-10-12-band-sounds-8bit-design.md).
 */
export const SOUNDS = {
  tick: [struck(F7, 60, FULL, 14)],
  double: [struck(F7, 60, FULL, 14), rest(40), struck(A7, 60, FULL, 14)],
  down: [fade(C8, 90, FULL, 19660), fade(A7, 90, 19660, 11468), struck(F7, 240, 11468, 58)],
  up: [note(F7, 70), fade(C8, 140, FULL, 9830)],
  fall: [note(C8, 90), fade(A7, 180, FULL, 9830)],
  low: [slide(A7, 1400, 250), noise(3000, 50, FULL, 3277)],
  ask: [note(F7, 80), rest(60), note(C8, 110), slide(C8, D8, 60)],
  jingle: [note(F7, 25), note(A7, 25), note(C8, 25), note(F7, 25), note(A7, 25), note(C8, 25), note(F7, 25), note(A7, 25), note(C8, 25),
    fade(C8, 200, FULL, 6553)],
  warn: [note(A7, 50), rest(30), note(A7, 50), rest(30), note(A7, 50), rest(120), note(A7, 50), rest(30), note(A7, 50), rest(30),
    note(A7, 50)],
  hello: [slide(F7, A7, 60), rest(30), note(A7, 90)],
  found: [note(F7, 50), note(A7, 50), note(C8, 50), fade(D8, 180, FULL, 9830)],
  calledit: [note(F7, 45), note(A7, 45), note(C8, 45), rest(30), note(F7, 45), note(A7, 45), note(C8, 45), fade(D8, 240, FULL, 9830)],
  waving: [slide(F7, D8, 120)],
  clink: [noise(9000, 6, FULL, 16384), struck(C8, 260, FULL, 90)],
  right: [note(A7, 50), note(C8, 50), fade(D8, 160, FULL, 9830)],
  wrong: [note(A7, 70), rest(30), fade(F7, 220, 19660, 3277)],
  news: [note(A7, 60), rest(40), note(C8, 60), rest(40), fade(A7, 160, FULL, 9830)],
};

/** Silence before every sound: a short sound that starts the speaker cold loses its start. */
export const LEAD_IN_MS = 40;

/**
 * Every flash: its colour, then count × on / off ms. `card` is the card chosen, or the meeting's for found; white
 * for OFF or none. band_logic.h FLASHES.
 */
export const FLASHES = {
  set: { colour: 'card', count: 2, on: 150, off: 100 },
  changed: { colour: 'red', count: 3, on: 120, off: 90 },
  notsent: { colour: 'orange', count: 2, on: 350, off: 250 },
  warn: { colour: 'orange', count: 2, on: 350, off: 250 },
  check: { colour: 'white', count: 2, on: 150, off: 100 },
  wave: { colour: 'hi', count: 3, on: 500, off: 500 },
  found: { colour: 'card', count: 3, on: 200, off: 150 },
  calledit: { colour: 'song', count: 3, on: 200, off: 150 },
  right: { colour: 'guess', count: 2, on: 150, off: 100 },
  wrong: { colour: 'white', count: 1, on: 250, off: 100 },
  finish: { colour: 'finish', count: 2, on: 150, off: 100 },
  news: { colour: 'white', count: 3, on: 200, off: 200 },
};

/**
 * The flash fields' colours. Red is the phone's own --stop. Orange is not its --warn, which on the band reads
 * as FIRST SONG's yellow. Finish is LET'S FINISH's light green, flat: it is not a card. band_logic.h plainField().
 */
export const FLASH_COLOURS = { red: '#FF6B6B', orange: '#FF8A00', finish: '#7CF0A8' };

/** A sound's length in ms, its lead-in included; none, 0. band_logic.h soundMs(). */
export const soundMs = (name) => (name ? LEAD_IN_MS + SOUNDS[name].reduce((ms, s) => ms + s[3], 0) : 0);
const flashMs = (f) => (f ? f.count * (f.on + f.off) : 0);

/** A relay show, read the way band_logic.h readFrame() reads it: wrong types fall back to defaults. */
function readShow(s) {
  const str = (v) => (typeof v === 'string' ? v : '');
  return {
    kind: str(s.kind) || 'off', intent: str(s.intent), big: str(s.big), small: str(s.small), code: str(s.code),
    dim: s.dim === true, quiet: s.quiet === true, away: s.away === true,
    hasArmed: 'armed' in s && (s.armed === null || typeof s.armed === 'string'),
    armed: typeof s.armed === 'string' ? s.armed : '',
    rev: Number.isInteger(s.rev) ? s.rev : 0,
    closed: typeof s.closed === 'string' ? s.closed.split(',') : [],
    was: str(s.was),
    finish: str(s.finish), way: str(s.way), here: s.here === true, help: s.help === true, number: str(s.number), next: str(s.next),
  };
}

/** A show's waves, read apart from the show, as band_logic.h readFrame() reads them: nobody waiting unless said. */
function readWaves(s) {
  const w = s.waves && typeof s.waves === 'object' ? s.waves : {};
  // A handle is ten lower-case hex: anything else is no one the band can answer.
  const ref = typeof w.ref === 'string' && /^[a-f0-9]{10}$/.test(w.ref) ? w.ref : '';
  return { ref, n: Number.isInteger(w.n) ? w.n : 0, seq: Number.isInteger(w.seq) ? w.seq : 0 };
}

/** A show's found, read apart from the show, as band_logic.h readFrame() reads it: a whole number, and a card or none. */
function readFound(s) {
  const f = s.found && typeof s.found === 'object' ? s.found : {};
  const card = typeof f.intent === 'string' && Object.hasOwn(CARD_WORDS, f.intent) ? f.intent : '';
  return { n: Number.isInteger(f.n) ? f.n : 0, intent: card };
}

/**
 * A show's calledIt, finished or notYet, as band_logic.h readFrame() reads them: when the opener its person called
 * was named, when a meeting of theirs finished, when the other said not yet; or 0.
 */
function readWhen(s, field) {
  const c = s[field] && typeof s[field] === 'object' ? s[field] : {};
  return Number.isInteger(c.n) ? c.n : 0;
}

/**
 * A show's guessed, as band_logic.h readFrame() reads it: how many LET'S GUESS answers its person has given, and
 * whether the last was right. n 0 for none, or for one without a whole number or a yes or no.
 */
function readGuessed(s) {
  const g = s.guessed && typeof s.guessed === 'object' ? s.guessed : {};
  return Number.isInteger(g.n) && typeof g.right === 'boolean' ? { n: g.n, right: g.right } : { n: 0, right: false };
}

/** A face in its card's colour: an armed card, or a meeting, in a card the band knows. The stand-in's BandFace draws it so too. */
export const lit = (s) => LIT.includes(s.kind) && !!CARD_WORDS[s.intent];
const words = (big, small, field, ink, light) => ({ big, small, field, ink, light, bar: -1, code: '' });

export function createWrist({ key }) {
  const id = bandIdOf(key);
  let secret = '';
  let battery = -1;
  let wifi = true;
  const link = { up: false, ever: false, heard: 0, asked: 0, lost: 0 };
  let show = null;
  const quiet = { pending: false, sent: false, at: 0 };
  let wakeUntil = 0;
  const k1 = { down: false, since: 0, fired: false };
  const k2 = { down: false, since: 0, fired: false };
  let mode = 'rest';          // rest | look | choosing | sending | result | waves | waveback | found | asking | unpairing | finishing | helping | coming
  let asking = '';            // what asking asks about: unpair | finish | help | way
  let askAbout = '';          // the number of the meeting COMING? or FINISH? is about, as it was when the question came up
  let askHere = false;        // whether what is asked is HERE?, not COMING?: as it was when the question came up
  let preview = '';           // a card | off | way | finish | help | unpair
  let fromQuiet = false;
  let frozen = false;
  let stepAt = 0, basis = 0, sentAt = 0, resultUntil = 0;
  let choice = '';            // what was sent: a card, or '' for off
  let word = '';
  let out = [];
  // Reactions (rule 6): this input's, not yet in order; the one playing; those waiting their turn.
  let moment = [];
  let playing = null;         // { sound, flash, colour, cls, audible, whole, at, until }
  let queue = [];
  let due = [];               // sounds started since sounds() was last asked
  let soundOn = true;         // the person's switch, as the last show that said it had it (rule 3)
  let silent = false;         // NOT NOW, for the sake of silence (rule 1)
  let slowOn = false;         // the person's more-time switch, the same way: paced()
  let calmOn = false;         // the person's calm switch, the same way: a call is one steady colour, and nothing blinks
  let beatOn = true;          // the person's beat switch, as the last show that said it had it (beat §1)
  // The beat (beat §2): the tracker, whether it has been listening, and its last two pulses, the newer perhaps due.
  const tracker = createTracker();
  let tracking = false;
  let pulses = [];
  // The meeting call (rule 4): the number last called for, whether it still calls, and since when.
  let called = '';
  let calling = false;
  let callAt = 0;
  // Waves: who waits, as the last show said; the newest wave number called for; and a call's flashes, owed until
  // the face rests.
  let waves = readWaves({});
  let waveSeq = 0;
  let waveOwed = false;
  // Found by both (found §2): the number last played for, until a show about the person names none.
  let foundPlayed = 0;
  // The opener its person called (FIRST SONG?): when the naming last played for was, until a show about them names none.
  let calledItPlayed = 0;
  let newsPlayed = 0;
  // LET'S GUESS: how many answers had played, until a show about the person names none.
  let guessedPlayed = 0;
  // LET'S FINISH: when the finish and the not yet last played for were, until a show about the person names none.
  let finishedPlayed = 0;
  let notYetPlayed = 0;
  // Rule 5: the letters and the waiting face sleep. Until when they are lit, which letters lit them, when
  // waiting began, and until when a press says where to go.
  let litUntil = 0;
  let pairCode = '';
  let waitAt = null;
  let hintUntil = 0;
  let clockMin = -1;      // the venue's time as last said, in minutes past midnight; -1 while it has not been
  let clockAt = 0;        // when that was
  let clockUp = false;    // FACE pressed again: the time is on the face
  // FACE went down on the check, or on FINISH?: held to HOLD_MS it turns the check away or says not yet, and it ends
  // with that face.
  let awayKey = false;
  // Rule 7: each warning plays once per change. Which have played (true while their condition holds), which
  // battery thresholds are armed, and which came up in NOT NOW or during a choice and are owed.
  const warned = { reach: false, wait: false, away: false };
  const armed = { low: true, empty: true };
  const owed = new Set();

  const send = (m) => out.push(JSON.stringify(m));
  const stale = (now) => !link.up && (!link.ever || now - link.lost >= STALE_MS);
  const personal = () => !!show && show.hasArmed;
  // A call blinks on the resting face only: no look, choice, send or result on it.
  const blinking = (now) => calling && mode === 'rest' && !stale(now) && show?.kind === 'meet';
  // The letters or the check on the face: the band is nobody's yet, and a key only says where to go.
  const pairingFace = (now) => !stale(now) && !quiet.pending && (show?.kind === 'pairing' || show?.kind === 'check');
  // A meeting's number on the face, believed and not under NOT NOW: a SIDE hold there says found. A number is two digits.
  const meetingFace = (now) => show?.kind === 'meet' && /^[1-9][0-9]$/.test(show.big) && !stale(now) && !quiet.pending;
  // FINISH? on the face, believed and not under NOT NOW: the other person asked, and SIDE or FACE held answers.
  const finishFace = (now) => show?.kind === 'finish' && !stale(now) && !quiet.pending;
  const current = () => (quiet.pending || show?.quiet ? 'notnow' : show?.armed || 'off');
  const pct = () => (battery >= 0 ? battery + '%' : '');
  /** The band listens for the beat: a lit card could pulse, the switch is on, and it is not NOT NOW (beat §2). */
  const listening = (now) => beatOn && !calmOn && !!show && lit(show) && show.kind !== 'meet' && !stale(now) && current() !== 'notnow';

  /** Not listening, the band forgets the beat it had: its microphone is closed. */
  function listen(now) {
    if (listening(now)) tracking = true;
    else if (tracking) {
      tracker.reset();
      pulses = [];
      tracking = false;
    }
  }

  /**
   * A reaction of this moment. cls: 0 a key or a result, 1 a call, 2 a warning. `card`: the colour a `set` or
   * `found` flash takes. A wave's flashes play whole: a key does not end them.
   */
  function react(sound, flash = null, cls = 0, card = '') {
    const f = flash ? FLASHES[flash] : null;
    const colour = f ? (f.colour === 'card' ? card || 'white' : f.colour) : '';
    moment.push({ sound, flash: f, colour, cls, audible: soundOn, whole: flash === 'wave' });
  }

  /** A wave's flashes are on the face: a key only ticks (waves decision 6). */
  const waveFlashing = (now) => !!playing && playing.whole && now < playing.at + flashMs(playing.flash);
  /** A wave call playing, waiting its turn, or owed: a new wave joins it. */
  const waveCalling = () => !!playing?.whole || queue.some((r) => r.whole) || moment.some((r) => r.whole) || waveOwed;

  /** A wave newer than any called for: hello, and its flashes now, or once the face rests (waves §1.2). */
  function callWave() {
    if (mode === 'rest') react('hello', 'wave', 1);
    else {
      react('hello', null, 1);
      waveOwed = true;
    }
  }

  function start(r, at) {
    playing = { ...r, at, until: at + Math.max(soundMs(r.sound), flashMs(r.flash)) };
    if (r.sound && r.audible) due.push(r.sound);
  }

  /** A warning: orange twice with warn. One a moment, however many came up in it. */
  function playWarn() {
    if (!moment.some((r) => r.cls === 2)) react('warn', 'warn', 2);
  }

  /** A warning came up. In NOT NOW, or while the face is not resting, it is owed (rules 1 and 6). */
  function warn(name) {
    if (silent || mode !== 'rest') owed.add(name);
    else playWarn();
  }

  /** What is owed plays once, if any of it still holds. */
  function payOwed() {
    const holds = (name) => (name === 'battery' ? battery >= 0 && battery <= 15 : warned[name]);
    if ([...owed].some(holds)) playWarn();
    owed.clear();
  }

  /** The end of a moment: its reactions go first, in order, and what was already waiting plays after them. */
  function settle(now) {
    // A wave's flashes, or a warning, that waited for a choice play once the face rests.
    if (waveOwed && !silent && mode === 'rest') {
      waveOwed = false;
      react(null, 'wave', 1);
    }
    if (owed.size && !silent && mode === 'rest') payOwed();
    if (!moment.length) return;
    const mine = moment.sort((a, b) => a.cls - b.cls);
    moment = [];
    queue = [...mine.slice(1), ...queue];
    start(mine[0], now);
  }

  /** Each reaction starts when the one before it ends. */
  function advance(now) {
    while (playing && now >= playing.until) {
      const next = queue.shift();
      const at = playing.until;
      playing = null;
      if (next) start(next, at);
    }
  }

  function noSignal() {
    // No Wi-Fi at all, a SIDE hold sets it from a phone (sideHeld below); the battery goes to the corner.
    if (!wifi) return words('NO WI-FI', 'HOLD SIDE: SET UP', 'black', 'text2', LIGHT_AWAKE);
    return words('NO SIGNAL', pct() ? 'NO RELAY - ' + pct() : 'NO RELAY', 'black', 'text2', LIGHT_AWAKE);
  }

  /** A time the wearer reads or decides in: twice as long for someone who asked for more of it. */
  const paced = (ms) => (slowOn ? ms * 2 : ms);

  /** A press shows the face for WAKE_MS; the waiting face, which sleeps, stays lit PAIR_AWAKE_MS from it. */
  function wake(now) {
    wakeUntil = now + paced(WAKE_MS);
    if (show?.kind === 'waiting') litUntil = now + PAIR_AWAKE_MS;
  }

  function rest() {
    mode = 'rest';
    frozen = false;
    preview = '';
    word = '';
  }

  function closed(now) {
    if (link.up) link.lost = now;
    link.up = false;
    quiet.sent = false;
    if (mode === 'waves') rest();  // the wave face follows the link
  }

  /** Someone waits on the person showing SAY HI, as the show says. */
  const waiting = () => personal() && show.armed === 'hi' && !show.quiet && waves.n > 0 && waves.ref !== '';

  /** A FACE press on the resting HI or meeting face, with someone waiting and the link up, opens the wave face. */
  function opensWaves() {
    return mode === 'rest' && link.up && !quiet.pending && waiting();
  }

  /**
   * FACE held on the check: its person did not ask for this number — someone who read the letters off the
   * wrist may be holding it open. The relay drops it only if it is still this number, and answers with letters.
   */
  function turnAway(now) {
    awayKey = false;
    if (show?.kind === 'check') send({ t: 'refuse', number: show.big });
    else if (finishFace(now)) answerFinish(now, 'no');  // FINISH?: not yet, instead of NOT NOW
  }

  function hold(now) {
    quiet.pending = true;
    quiet.sent = false;
    rest();
    wakeUntil = now;
    // Going into NOT NOW is the one sound it makes; a hold inside NOT NOW is silent.
    if (!silent) react('down');
    silent = true;
    calling = false;  // NOT NOW ends a call
    waveOwed = false;
  }

  /** SET, CHANGED or NOT SENT on the face, with its sound and flash. In NOT NOW a failed try to come back is silent. */
  function result(now, w) {
    mode = 'result';
    word = w;
    resultUntil = now + paced(RESULT_MS);
    preview = '';
    frozen = false;
    if (silent) return;
    if (w === 'SET') react('up', 'set', 0, choice);
    else if (w === 'CHANGED') react('fall', 'changed');
    else if (w === 'ASKED' || w === 'TOLD') react('up');  // LET'S FINISH reached the other person: their answer comes as a show
    else react('low', 'notsent');
  }

  /** `held`: a KEY2 hold sends it at once, and says so with a double tick, except from NOT NOW, which is silent. */
  function commit(now, held = false) {
    if (frozen) return;
    if (preview === current() || !link.up) { rest(); return; }
    // UNPAIR, COMING, FINISH and HELP are not sent on their own: they ask first, and only a SIDE hold there says yes.
    if (['unpair', 'way', 'finish', 'help'].includes(preview)) { asking = preview; askHere = show.here; askAbout = (preview === 'way' ? show.way : show.finish) || ''; mode = 'asking'; stepAt = now; return; }
    choice = preview === 'off' ? '' : preview;
    send({ t: 'set', intent: choice || null, basis });
    mode = 'sending';
    sentAt = now;
    if (held && !silent) react('double');
  }

  /** A SIDE hold in the wave face: wave back to the newest waiting, from the state its show carried. */
  function waveBack(now) {
    send({ t: 'wave', ref: waves.ref, basis: show.rev });
    mode = 'waveback';
    sentAt = now;
    react('double');
  }

  /** A SIDE hold on the meeting face: the two of them found each other. Out of reach, NOT SENT at once. */
  function sayFound(now) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    send({ t: 'found', number: show.big });
    mode = 'found';
    sentAt = now;
    react('double');
  }

  /** A SIDE hold on UNPAIR?: yes. The relay answers with letters; out of reach, NOT SENT at once. */
  function unpairNow(now) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    send({ t: 'unpair' });
    mode = 'unpairing';
    sentAt = now;
    react('double');
  }

  /** A SIDE hold on FINISH?: ask the other person, about the meeting the show offers. Out of reach, NOT SENT at once. */
  function finishNow(now) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    if (!show.finish || show.finish !== askAbout) { rest(); return; }  // no longer offered, or another meeting's by now
    send({ t: 'finish', number: show.finish, say: 'ask' });
    mode = 'finishing';
    sentAt = now;
    react('double');
  }

  /** A SIDE hold on HELP?: the venue's team is asked to come to this person. Out of reach, NOT SENT at once. */
  function helpNow(now) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    if (!show.help) { rest(); return; }  // no team here to ask
    send({ t: 'help' });
    mode = 'helping';
    sentAt = now;
    react('double');
  }

  /** A SIDE hold on COMING?, or on HERE? once that was said: whoever this person is meeting is told. Out of reach, NOT SENT at once. */
  function comingNow(now) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    if (!show.way || show.way !== askAbout || show.here !== askHere) { rest(); return; }  // no longer what was asked: found, over, moved, or said already
    send({ t: 'way', number: show.way, ...(askHere ? { here: true } : {}) });
    mode = 'coming';
    sentAt = now;
    react('double');
  }

  /** Held on the asked face: yes (SIDE) or not yet (FACE). No waiting: the relay's next show is the answer. */
  function answerFinish(now, say) {
    if (!link.up) { result(now, 'NOT SENT'); return; }
    send({ t: 'finish', number: show.number, say });
    react('double');
  }

  /**
   * Where SIDE steps in the chooser: cardAfter(), with three between OFF and UNPAIR: COMING while someone is still
   * to be met, FINISH while the show offers a meeting, and HELP where the venue has a team.
   */
  function stepAfter(from) {
    if (from === 'off' && show.way) return 'way';
    if (['off', 'way'].includes(from) && show.finish) return 'finish';
    if (['off', 'way', 'finish'].includes(from) && show.help) return 'help';
    if (['way', 'finish', 'help'].includes(from)) return 'unpair';
    return cardAfter(from, show.closed);
  }

  function step(now) {
    if (k1.down || frozen || mode === 'sending' || mode === 'waveback' || mode === 'unpairing' || mode === 'finishing' || mode === 'helping' || mode === 'coming') return;
    // A SIDE press on UNPAIR?, COMING?, FINISH? or HELP? calls it off.
    if (mode === 'asking') { rest(); wake(now); return; }
    if (mode === 'result') rest();
    if (mode === 'rest') {
      wake(now);
      if (!personal() || finishFace(now)) return;  // not about the person, or FINISH? to answer: SIDE only wakes
      mode = 'look';
      stepAt = now;
      basis = show.rev;
      return;
    }
    if (!link.up) return;
    if (mode === 'look') {
      const cur = current();
      fromQuiet = cur === 'notnow';
      preview = fromQuiet ? backTo(show.was, show.closed) : stepAfter(cur);   // out of NOT NOW: the card they had
      // From READY, the first card, not COMING, FINISH, HELP or UNPAIR.
      if (['unpair', 'way', 'finish', 'help'].includes(preview)) preview = cardAfter('unpair', show.closed);
      mode = 'choosing';
      stepAt = now;
      return;
    }
    preview = stepAfter(preview);
    stepAt = now;
  }

  function sideHeld(now) {
    if (k1.down || frozen) return;
    // With no Wi-Fi, once the face says so, the hold asks for Wi-Fi setup ('SETUP' in what is taken). The
    // stand-in always has its Wi-Fi, so only the band ever asks; a blip under a meeting leaves FOUND alone.
    if (!wifi && !link.up && (stale(now) || mode === 'look')) { out.push('SETUP'); return; }
    if (mode === 'asking') (asking === 'finish' ? finishNow : asking === 'help' ? helpNow : asking === 'way' ? comingNow : unpairNow)(now);
    else if (mode === 'choosing') commit(now, true);
    else if (mode === 'waves') waveBack(now);
    else if (mode === 'look') comeBack(now) || (stepAt = now);
    else if ((mode === 'rest' || mode === 'result') && finishFace(now)) answerFinish(now, 'yes');
    else if ((mode === 'rest' || mode === 'result') && meetingFace(now)) sayFound(now);
    else if (mode === 'rest' || mode === 'result') { step(now); if (mode === 'look') comeBack(now); }
  }

  /**
   * In NOT NOW one SIDE hold comes back, as the phone says (F11): the card they had (N3), or else the first open
   * card, sent at once. Stray presses
   * still only look, and a NOT NOW the relay has not yet heard is not undone by the next hold.
   */
  function comeBack(now) {
    if (current() !== 'notnow' || quiet.pending) return false;
    step(now);
    if (mode !== 'choosing') return false;
    commit(now, true);
    return true;
  }

  function tick(now) {
    advance(now);
    if (calling && stale(now)) calling = false;  // a show no longer believed calls no more
    // Out of reach: a paired band, STALE_MS without the relay. Waiting: STALE_MS after it began.
    if (secret && stale(now) && !warned.reach) { warned.reach = true; warn('reach'); }
    if (waitAt !== null && now - waitAt >= STALE_MS && !warned.wait) { warned.wait = true; warn('wait'); }
    if (link.up) {
      if (now - link.heard > DEAF_MS) { out.push('DROP'); closed(now); }
      else if (now - link.asked >= PING_EVERY_MS) { link.asked = now; send({ t: 'ping' }); }
    }
    if (k1.down && !k1.fired && now - k1.since >= HOLD_MS) {
      k1.fired = true;
      if (awayKey) turnAway(now);
      else hold(now);
    }
    // A SIDE hold that comes due during a wave's flashes does nothing else.
    if (k2.down && !k2.fired && now - k2.since >= HOLD_MS) { k2.fired = true; if (!waveFlashing(now)) sideHeld(now); }
    if (quiet.pending && !quiet.sent && link.up) { send({ t: 'hold' }); quiet.sent = true; quiet.at = now; }
    if (quiet.pending && quiet.sent && now - quiet.at >= QUIET_CONFIRM_MS) quiet.pending = false;
    if ((mode === 'look' || mode === 'waves' || mode === 'asking') && now - stepAt >= paced(CHOOSE_MS)) rest();
    else if (mode === 'choosing' && !frozen) {
      if (!fromQuiet && now - stepAt >= paced(COMMIT_MS)) commit(now);
      else if (fromQuiet && now - stepAt >= paced(CHOOSE_MS)) rest();
    } else if (mode === 'sending' && now - sentAt >= CONFIRM_MS) {
      result(now, 'NOT SENT');
      if (link.up) { out.push('DROP'); closed(now); }
      if (fromQuiet) { quiet.pending = true; quiet.sent = false; }
    } else if ((mode === 'waveback' || mode === 'found' || mode === 'unpairing' || mode === 'finishing' || mode === 'helping' || mode === 'coming') && now - sentAt >= CONFIRM_MS) {
      // As for a choice: NOT SENT, and the socket dropped, so a wave, a found, an unpair or a finish stuck in it can no
      // longer land.
      result(now, 'NOT SENT');
      if (link.up) { out.push('DROP'); closed(now); }
    } else if (mode === 'result' && now >= resultUntil) rest();
    listen(now);
    settle(now);
  }

  /** One block of the microphone's five levels, and the time it ends. Not listening, it is not heard (beat §2). */
  function hear(levels, now) {
    listen(now);
    if (!tracking) return;
    tracker.hear(levels, now);
    for (const p of tracker.take()) pulses = [...pulses, p].slice(-2);
  }

  function keyDown(k, now) {
    advance(now);
    const s = k === 1 ? k1 : k2;
    if (s.down) return;
    s.down = true;
    s.since = now;
    s.fired = false;
    if (k === 1 && (mode === 'look' || mode === 'choosing')) frozen = true;
    if (k === 1 && mode === 'asking') rest();  // FACE going down on UNPAIR?, COMING?, FINISH? or HELP? calls it off
    if (k === 1) awayKey = false;
    // During a wave's flashes a key only ticks: a meeting calling underneath is answered after them.
    const whole = waveFlashing(now);
    // The key that answers a call only answers: letting it go, or holding it, does nothing more.
    if (blinking(now) && !whole) { calling = false; s.fired = true; }
    // On the letters or the check a key says where to go, and lights the letters again; nothing more — except
    // FACE on the check, which may yet be held to turn it away.
    else if (pairingFace(now)) {
      s.fired = !(k === 1 && show.kind === 'check');
      if (!s.fired) awayKey = true;   // SIDE going down meanwhile leaves a FACE hold as it is
      hintUntil = now + HINT_MS;
      if (show.kind === 'pairing') litUntil = now + PAIR_AWAKE_MS;
    } else if (k === 1 && (mode === 'rest' || mode === 'result') && finishFace(now)) {
      awayKey = true;  // FACE on FINISH?: held, it says not yet; let go sooner, it only wakes
    }
    // Every press is heard as it goes down; NOT NOW is silent. A tick does not end a wave's flashes.
    if (!silent) {
      if (!whole) react('tick');
      else if (soundOn) due.push('tick');
    }
    settle(now);
  }

  function keyUp(k, now) {
    advance(now);
    const s = k === 1 ? k1 : k2;
    if (!s.down) return;
    s.down = false;
    // FACE let go on the check before HOLD_MS: it said where to go as it went down, and does nothing more.
    if (k === 1 && awayKey) {
      awayKey = false;
      if (finishFace(now)) wake(now);
    } else if (!s.fired && !waveFlashing(now)) {
      // In the wave face a press of either key closes it; SIDE never starts the chooser there.
      if (mode === 'waves') rest();
      else if (k === 2) step(now);
      else if (opensWaves()) { mode = 'waves'; stepAt = now; }
      else {
        // Pressed again while its words are up, FACE says the time; once more, and the words are back.
        const again = mode === 'rest' && !frozen && now < wakeUntil;
        if (frozen) rest();
        wake(now);
        clockUp = again && !clockUp && clockFace(now);
      }
    }
    settle(now);
  }

  /** Where a second press may say the time: on a card or READY and NOT NOW, never over a number or a question. */
  function clockFace(now) {
    if (clockMin < 0 || !show || stale(now)) return false;
    return show.kind === 'off' ? !show.away : lit(show) && !['meet', 'finish', 'test'].includes(show.kind);
  }
  function clockWords(now) {
    const at = (clockMin + Math.floor((now - clockAt) / 60_000)) % 1440;
    return String(Math.floor(at / 60)).padStart(2, '0') + ':' + String(at % 60).padStart(2, '0');
  }

  function linkUp(now) {
    advance(now);
    if (stale(now)) show = null;
    link.up = true;
    link.ever = true;
    warned.reach = false;  // it has the relay again
    link.heard = now;
    link.asked = now;
    const hello = { t: 'wristband', id, key, v: 2 };
    if (secret) hello.secret = secret;
    if (quiet.pending) { hello.quiet = true; quiet.sent = true; quiet.at = now; }
    if (battery >= 0) hello.battery = battery;
    send(hello);
    settle(now);
  }

  /** A battery reading. Low at 15% or below, again only after 20%; very low at 5% or below, again only after 10%. */
  function setBattery(level, now) {
    advance(now);
    battery = Number.isInteger(level) && level >= 0 && level <= 100 ? level : -1;
    // Past both at once is still one warning: a moment plays one.
    if (battery >= 0) {
      if (battery <= 15 && armed.low) { armed.low = false; warn('battery'); } else if (battery >= 20) armed.low = true;
      if (battery <= 5 && armed.empty) { armed.empty = false; warn('battery'); } else if (battery >= 10) armed.empty = true;
    }
    settle(now);
  }

  function linkDown(now) {
    advance(now);
    closed(now);
    settle(now);
  }

  function frame(text, now) {
    advance(now);
    heardFrame(text, now);
    settle(now);
  }

  function heardFrame(text, now) {
    link.heard = now;
    let m;
    try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'paired' && typeof m.secret === 'string') { secret = m.secret; return; }
    if (m.t === 'set' && m.ok === false) {
      if (mode === 'sending') result(now, m.why === 'changed' ? 'CHANGED' : 'NOT SENT');
      return;
    }
    // The relay's answer to a wave back. Landed: the face rests, and the meeting, if it made one, comes as a show.
    if (m.t === 'wave' && typeof m.ok === 'boolean') {
      if (mode === 'waveback') {
        if (m.ok) rest();
        else result(now, m.why === 'changed' ? 'CHANGED' : 'NOT SENT');
      }
      return;
    }
    // The relay's answer to a found. Taken: the face rests, and FOUND: WAITING, or the found itself, comes as a show.
    if (m.t === 'found' && typeof m.ok === 'boolean') {
      if (mode === 'found') {
        if (m.ok) rest();
        else result(now, 'NOT SENT');
      }
      return;
    }
    // The relay's answer to a LET'S FINISH ask: it reached the other person, or it did not.
    if (m.t === 'finish' && typeof m.ok === 'boolean') {
      if (mode === 'finishing') result(now, m.ok ? 'ASKED' : 'NOT SENT');
      return;
    }
    // The relay's answer to HELP: the venue's team has it, or it does not.
    if (m.t === 'help' && typeof m.ok === 'boolean') {
      if (mode === 'helping') result(now, m.ok ? 'ASKED' : 'NOT SENT');
      return;
    }
    // The relay's answer to COMING: the other person has been told, or not.
    if (m.t === 'way' && typeof m.ok === 'boolean') {
      if (mode === 'coming') result(now, m.ok ? 'TOLD' : 'NOT SENT');
      return;
    }
    if (m.t !== 'show' || !m.show || typeof m.show !== 'object') return;
    const was = show;
    const wasSilent = silent;
    show = readShow(m.show);
    waves = readWaves(m.show);
    const found = readFound(m.show);
    const calledIt = readWhen(m.show, 'calledIt');
    const finished = readWhen(m.show, 'finished');
    const notYet = readWhen(m.show, 'notYet');
    const news = readWhen(m.show, 'news');
    const guessed = readGuessed(m.show);
    // A FACE hold on the check, or on FINISH?, ends with that face: letting go, or holding on, does nothing more.
    if (awayKey && (show.kind !== was?.kind || show.big !== was?.big || show.number !== was?.number)) { awayKey = false; k1.fired = true; }
    // Reactions come from changes; a show that differs only in `sound` is no change.
    const same = !!was && JSON.stringify(was) === JSON.stringify(show);
    // A show's own switch counts for what it causes. One that is not true or false is not said.
    if (typeof m.show.sound === 'boolean') soundOn = m.show.sound;
    if (typeof m.show.beat === 'boolean') beatOn = m.show.beat;
    if (typeof m.show.calm === 'boolean') calmOn = m.show.calm;
    if (typeof m.show.slow === 'boolean') slowOn = m.show.slow;
    // The venue's time, in minutes past midnight: the band counts on from it.
    if (Number.isInteger(m.show.clock) && m.show.clock >= 0 && m.show.clock < 1440) { clockMin = m.show.clock; clockAt = now; }
    if (show.kind === 'pairing') {
      // The band is nobody's: NOT NOW is over, and no meeting is anyone's.
      const wasPaired = !!secret;
      secret = '';
      silent = false;
      called = '';
      calling = false;
      waveSeq = 0;
      waveOwed = false;
      if (was?.kind === 'check') react('fall', null, 1);  // the check ended without YES
      if (wasPaired) playWarn();                          // unpaired; the letters end any choice, so at once
      soundOn = true;                                     // after the letters' own reactions
      beatOn = true;
      calmOn = false;
      slowOn = false;
      // New letters light for PAIR_AWAKE_MS; the same letters again (a reconnect) do not.
      if (show.code !== pairCode) { pairCode = show.code; litUntil = now + PAIR_AWAKE_MS; }
    } else pairCode = '';
    // The waiting face lights when waiting starts. Losing the relay does not end it; any other show does.
    if (show.kind !== 'waiting') { waitAt = null; warned.wait = false; }
    else if (waitAt === null) { waitAt = now; litUntil = now + PAIR_AWAKE_MS; }
    if (quiet.pending && quiet.sent && !lit(show)) quiet.pending = false;
    // NOT NOW's silence starts and ends only with a show about the person (rule 1).
    if (personal()) {
      if (show.quiet) silent = true;
      else if (!quiet.pending) silent = false;
      // A show about the person that is not a meeting ends a call and forgets its number.
      if (show.kind !== 'meet') { called = ''; calling = false; }
    }
    if (mode === 'look' || mode === 'choosing' || mode === 'asking') {
      if (!personal() || show.rev !== basis) rest();
    } else if (mode === 'unpairing' && !personal()) {
      rest();  // unpaired: the letters are the answer
    } else if (mode === 'sending' && personal() && show.rev > basis && show.armed === choice && !show.quiet) {
      result(now, 'SET');
    } else if (mode === 'waves' && !waiting()) {
      rest();  // the wave face follows the shows: nobody left waiting, off SAY HI, or not about the person
    }
    // Away starts at an away show and ends at one that is not; the same again after a reconnect is no change.
    if (!show.away) warned.away = false;
    else if (!warned.away) { warned.away = true; warn('away'); }
    // NOT NOW is over: what came up in it plays once, after this moment's own reactions (rule 1).
    if (wasSilent && !silent) payOwed();
    // A wave newer than any called for calls; either way the number moves up (waves §3).
    const newer = waves.seq > waveSeq;
    if (newer) waveSeq = waves.seq;
    if (silent) return;
    // A show that differs only in its sound or its waves is no change.
    if (!same) {
      if (show.kind === 'check') react('ask', 'check', 1);
      else if (show.kind === 'finish') react('ask', 'finish', 1);  // the other person asked to finish: answered here or on the phone
      else if (show.kind === 'test') react('up', null, 1);  // paired, or TEST THE LIGHT: the white face is its flash
      else if (show.kind === 'meet' && show.big !== called) {
        // A number not yet called for calls until it is answered (rule 4).
        react('jingle', null, 1);
        called = show.big;
        calling = true;
        callAt = now;
      }
    }
    // Found by both (found §2): a number not yet played for plays once, in the meeting's card. A show about the
    // person that names none is past FOUND_SHOW_MS, and the same number may then play for another meeting.
    if (found.n && found.n !== foundPlayed) {
      foundPlayed = found.n;
      react('found', 'found', 1, found.intent);
    } else if (!found.n && personal()) foundPlayed = 0;
    // The opener its person called: once a naming, in FIRST SONG's colour. Past CALLED_SHOW_MS a show names none.
    if (calledIt && calledIt !== calledItPlayed) {
      calledItPlayed = calledIt;
      react('calledit', 'calledit', 1);
    } else if (!calledIt && personal()) calledItPlayed = 0;
    // A LET'S GUESS answer: once each, right or wrong. Past GUESSED_SHOW_MS a show names none.
    if (guessed.n && guessed.n !== guessedPlayed) {
      guessedPlayed = guessed.n;
      react(guessed.right ? 'right' : 'wrong', guessed.right ? 'right' : 'wrong', 1);
    } else if (!guessed.n && personal()) guessedPlayed = 0;
    // LET'S FINISH: a meeting finished plays once on both bands; the other's not yet once on the asker's.
    if (finished && finished !== finishedPlayed) {
      finishedPlayed = finished;
      react('up', 'finish', 1);
    } else if (!finished && personal()) finishedPlayed = 0;
    if (notYet && notYet !== notYetPlayed) {
      notYetPlayed = notYet;
      react('fall', null, 1);
    } else if (!notYet && personal()) notYetPlayed = 0;
    // The venue said something (a notice, or that help is on the way): once each, and the face wakes to say so.
    if (news && news !== newsPlayed) {
      newsPlayed = news;
      react('news', 'news', 1);
      wake(now);
    } else if (!news && personal()) newsPlayed = 0;
    // After a meeting's jingle. A wave call already under way takes the new wave in; the open wave face counts it.
    if (newer && !waveCalling() && mode !== 'waves') callWave();
  }

  /** The face at rest: band_logic.h faceFor(), wordsFor() and lightFor(), in that order. */
  function restFace(now, awake) {
    const offline = stale(now);
    // NOT NOW from the wrist is dark before the relay has heard it; a relay out of reach is not believed.
    const s = quiet.pending ? { ...readShow({}), quiet: true } : offline || !show ? readShow({}) : show;
    let big = '';
    let small = '';
    const next = awake ? s.next.toUpperCase() : '';   // what comes next tonight, where the relay said
    if (s.kind === 'pairing') big = s.code;
    else if (s.kind === 'check') { big = s.big; small = 'ON YOUR PHONE?'; }
    else if (s.kind === 'finish') { big = s.big; small = s.small; }  // the other person asked to finish: the relay's own words
    else if (s.kind === 'waiting') { big = 'OPEN YOUR PHONE'; small = 'OR SWITCH ME OFF'; }
    else if (lit(s)) {
      big = s.big;
      // Woken, the meeting face says what a SIDE hold does there.
      small = s.kind === 'meet' && awake && s.small === 'MEET' ? 'HOLD SIDE: FOUND' : s.kind !== 'meet' && next ? next : s.small.toUpperCase();
    }
    else if (s.kind === 'off' && awake) {
      if (offline) ({ big, small } = noSignal());
      else if (s.quiet) { big = 'NOT NOW'; small = next || pct(); }
      else if (s.away) { big = 'OPEN YOUR PHONE'; small = 'TO COME BACK'; }
      else { big = 'READY'; small = next || pct(); }
    }
    if (clockUp && awake && clockFace(now)) { big = clockWords(now); small = pct(); }
    let light = s.kind === 'test' || s.kind === 'finish' ? LIGHT_FULL
      : lit(s) ? (s.dim ? LIGHT_DIM : LIGHT_FULL)
      : s.kind === 'pairing' || s.kind === 'check' ? LIGHT_PAIR
      : s.kind === 'waiting' || awake ? LIGHT_AWAKE : LIGHT_OFF;
    // Rule 5, over what the relay says: a press on the letters or the check says where to go, and the
    // letters and the waiting face sleep. Asleep, only the light goes: the picture stays for the next press.
    if ((s.kind === 'pairing' || s.kind === 'check') && hintUntil > now) small = 'PAIR ON YOUR PHONE';
    if ((s.kind === 'pairing' || s.kind === 'waiting') && now >= litUntil) light = LIGHT_OFF;
    return {
      big, small, light, bar: -1,
      field: s.kind === 'test' ? 'white' : s.kind === 'finish' ? 'finish' : lit(s) ? s.intent : 'black',
      ink: s.kind === 'test' || s.kind === 'finish' || lit(s) ? 'ink' : s.kind === 'pairing' || s.kind === 'check' ? 'white' : 'text2',
      code: s.kind === 'pairing' ? s.code : '',
    };
  }

  function face(now) {
    let f;
    if (mode === 'look') {
      const cur = current();
      if (!link.up) f = noSignal();
      else if (cur === 'notnow') f = words('NOT NOW', 'SIDE TO CHANGE', 'black', 'text2', LIGHT_AWAKE);
      else if (cur === 'off') f = words('READY', 'SIDE TO CHANGE', 'black', 'text2', LIGHT_AWAKE);
      else f = words(CARD_WORDS[cur], 'SIDE TO CHANGE', cur, 'ink', LIGHT_FULL);
    } else if (mode === 'choosing' || mode === 'sending') {
      const small = mode === 'sending' ? 'SENDING' : fromQuiet ? 'HOLD SIDE TO SHOW' : 'SIDE: NEXT';
      f = preview === 'off' ? words('OFF', small, 'black', 'text2', LIGHT_AWAKE)
        : preview === 'unpair' ? words('UNPAIR', small, 'black', 'text2', LIGHT_AWAKE)
        : preview === 'finish' ? words('FINISH', small, 'black', 'finish', LIGHT_AWAKE)
        : preview === 'way' ? words(show.here ? 'HERE' : 'COMING', small, 'black', 'text2', LIGHT_AWAKE)
        : preview === 'help' ? words('GET HELP', small, 'black', 'text2', LIGHT_AWAKE)
        : words(CARD_WORDS[preview], small, 'black', preview, LIGHT_AWAKE);
    } else if (mode === 'asking') {
      f = words(asking === 'finish' ? 'FINISH?' : asking === 'help' ? 'GET HELP?' : asking === 'way' ? (askHere ? 'HERE?' : 'COMING?') : 'UNPAIR?', 'HOLD SIDE: YES', 'black', 'text2', LIGHT_AWAKE);
    } else if (mode === 'unpairing') {
      f = words('UNPAIR', 'SENDING', 'black', 'text2', LIGHT_AWAKE);
    } else if (mode === 'finishing') {
      f = words('FINISH', 'SENDING', 'black', 'text2', LIGHT_AWAKE);
    } else if (mode === 'helping') {
      f = words('GET HELP', 'SENDING', 'black', 'text2', LIGHT_AWAKE);
    } else if (mode === 'coming') {
      f = words(askHere ? 'HERE' : 'COMING', 'SENDING', 'black', 'text2', LIGHT_AWAKE);
    } else if (mode === 'waves') {
      // As the chooser shows HI, in its own words: that someone waved, and how many wait. Never who.
      const count = waves.n > 9 ? '9+' : String(waves.n);
      f = words('SOMEONE WAVED', waves.n > 1 ? count + ' WAITING - HOLD SIDE' : 'HOLD SIDE: WAVE BACK', 'black', 'hi', LIGHT_AWAKE);
    } else if (mode === 'waveback') {
      f = words('WAVE BACK', 'SENDING', 'black', 'hi', LIGHT_AWAKE);
    } else if (mode === 'found') {
      f = { ...restFace(now, true), small: 'SENDING' };  // the meeting face, while its found is on the way
    } else {
      f = restFace(now, wakeUntil > now || mode === 'result');
      if (mode === 'result') f = { ...f, small: word };
      else if (listening(now)) f = pulsed(f, now);
    }
    if (k1.down && !k1.fired && now - k1.since >= BAR_MS) {
      f = { ...f, small: 'KEEP HOLDING', bar: Math.min(99, Math.floor(((now - k1.since) * 100) / HOLD_MS)), light: Math.max(f.light, LIGHT_AWAKE) };
    }
    // A call blinks: the meeting face as it is, then off. A flash, while it lasts, is drawn over it.
    if (!calmOn && blinking(now) && (now - callAt) % (2 * BLINK_MS) >= BLINK_MS) f = { ...f, light: LIGHT_OFF };
    return withCorner(flashOver(f, now), battery);
  }

  /** A lit card at rest, on the beat: its light falls from full to half over each pulse, for a beat (beat §1). */
  function pulsed(f, now) {
    const p = pulses.filter((q) => q.at <= now).at(-1);
    return p && now - p.at < p.period ? { ...f, light: pulseLight(f.light, now - p.at, p.period) } : f;
  }

  /** A flash, step by step: on is its colour at full light and nothing else; off is the backlight off. */
  function flashOver(f, now) {
    if (!playing || !playing.flash) return f;
    const { count, on, off } = playing.flash;
    const t = now - playing.at;
    if (t < 0 || t >= count * (on + off)) return f;
    // Calm: the same colour for the same time, without going dark in between.
    return calmOn || t % (on + off) < on
      ? { big: '', small: '', field: playing.colour, ink: 'ink', light: LIGHT_FULL, bar: -1, code: '' }
      : { ...f, light: LIGHT_OFF };
  }

  return {
    id,
    key,
    secret: () => secret,
    keyDown,
    keyUp,
    linkUp,
    linkDown,
    heard: (now) => { link.heard = now; },
    frame,
    tick,
    setBattery,
    setWifi: (on) => { wifi = !!on; },
    /** Everything to send since the last take: frame text, 'DROP' to drop the socket, or 'SETUP' for Wi-Fi setup. */
    take: () => { const o = out; out = []; return o; },
    /** The names of the sounds due to start since the last ask: the player plays the newest. */
    sounds: () => { const d = due; due = []; return d; },
    face,
    hear,
    /** Whether to have the microphone open: the band listens for the beat (beat §2). */
    listening,
    /** The microphone's delay from a sound to the block that hears it, in ms: the firmware's, for its model. */
    setMicLatency: (ms) => tracker.setLatency(ms),
  };
}
