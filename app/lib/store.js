// What the phone remembers. The relay forgets the night when it stops; the
// phone keeps its own account of it — where it was, what it did, who it met —
// and, for good, the contacts that both sides chose to keep.
//
// A night gets its own random id, so a person is not the same stranger to the
// relay two nights running.

import { pronounOf, tonguesOf } from '../../relay/ways.js';
import { looksOf } from './looks.js';
import { nightOf } from './phase.js';

const KEY = 'otb:v1';
const NIGHTS_KEPT = 14;

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

export function load() {
  const s = read();
  return {
    name: typeof s.name === 'string' ? s.name : '',
    contact: typeof s.contact === 'string' ? s.contact : '',
    promisesSeen: !!s.promisesSeen,
    startSeen: !!s.startSeen,           // shown the four ways to begin, once
    looks: looksOf(s.looks),            // language, text size and the rest: this phone's own, kept for good
    bandSound: s.bandSound !== false,   // the wristband's sound switch: the person's own, on unless kept off
    bandBeat: s.bandBeat !== false,     // its beat switch, the same way
    tellOffered: s.tellOffered === true,   // notifications, offered once: the first time a card went on with no wristband
    bandSlow: s.bandSlow === true,      // whether its face and a choice on it wait twice as long
    bandDim: s.bandDim === true,        // whether it is kept dimmer than it need be
    between: s.between === true,        // meet between the sets, not during one
    justTwo: s.justTwo === true,        // never asked to let a third person into a meeting
    pronoun: pronounOf(s.pronoun),      // how this person would like to be spoken of, for the people they match with
    tongues: tonguesOf(s.tongues),      // the languages this person speaks or signs, for the people they match with
    helpLow: s.helpLow === true,        // every ask for help kept off this person's own screens
    noArea: s.noArea === true,          // no guest is shown which area this person is in
    staffed: s.staffed === true,        // meet where the venue's staff can see, where the venue has marked some spots so
    quieter: s.quieter === true,        // meet at a quieter spot, where the venue has marked some
    stepFree: s.stepFree === true,      // meet only at step-free spots, where the venue has marked some
    bandCalm: s.bandCalm === true,      // and its calm switch: nothing on it blinks or flashes
    guideSeen: s.guideSeen === true,   // the wristband guide's practice, once run or put off: kept for good
    nights: s.nights && typeof s.nights === 'object' ? s.nights : {},
    kept: Array.isArray(s.kept) ? s.kept : [],
  };
}

/** What the phone keeps, in counts: nights before tonight, and the contacts both sides kept. */
export const keptHere = (s) => ({ nights: Object.keys(s.nights).filter((d) => d !== tonightKey()).length, contacts: s.kept.length });

/** Every night but tonight's, gone from this phone. The contacts stay: they are deleted one at a time. */
export const dropNights = (s) => ({ ...s, nights: Object.fromEntries(Object.entries(s.nights).filter(([d]) => d === tonightKey())) });

/** One kept contact, gone from this phone; and from tonight's record, so that it is not kept again from there. */
export function dropKept(s, { night, id }) {
  const n = s.nights[night];
  const m = n?.matches?.[id];
  // Until the relay has heard that it is not kept any more, a view may still carry it: `dropped` keeps it from coming back.
  const nights = m ? { ...s.nights, [night]: { ...n, dropped: [...(n.dropped ?? []), id], matches: { ...n.matches, [id]: { ...m, contact: '', keptByBoth: false } } } } : s.nights;
  return { ...s, nights, kept: s.kept.filter((k) => k.night !== night || k.id !== id) };
}

let erased = false;
/** Everything the app keeps on this phone, gone, and nothing written after it. A staff sign-in is the staff page's own. */
export function erase() {
  erased = true;
  for (const box of ['localStorage', 'sessionStorage']) {
    try {
      const at = globalThis[box];
      for (const k of Object.keys(at)) if (k.startsWith('otb:') && !k.startsWith('otb:staff')) at.removeItem(k);
    } catch { /* a private window keeps nothing */ }
  }
}

export function save(s) {
  if (erased) return;
  const dates = Object.keys(s.nights).sort().slice(-NIGHTS_KEPT);
  // A night's `state` is for that night only: how to spot you, what helps you, whom you blocked or would rather not see, the
  // wristband you wore, whether you asked for help. Once the night is over nothing reads it, so none of it is kept.
  const nights = Object.fromEntries(dates.map((d) => [d, d === tonightKey() || !s.nights[d]?.state ? s.nights[d] : { ...s.nights[d], state: {} }]));
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, nights })); } catch { /* private mode: live for now */ }
}

const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');

export const tonightKey = () => nightOf(new Date());

/** Tonight's page of the record, made on first use. */
export function tonight(s) {
  return s.nights[tonightKey()] || null;
}

export function startNight(s, show) {
  const key = tonightKey();
  const was = s.nights[key];
  // Choosing the same venue again keeps the night; a different one starts a new room.
  const same = was && was.show && was.show.room === show.room;
  // A second venue on the same night is a new room and a new stranger, but the
  // same night on the record.
  const night = same ? { ...was, show } : {
    me: hex(16), show, state: {},
    events: [...(was?.events || []), { at: Date.now(), kind: 'arrived', text: arrivedAt(show) }],
    matches: was?.matches || {},
  };
  return { ...s, nights: { ...s.nights, [key]: { ...night, left: false, leaving: false } } };
}

/** "The Roundhouse, Camden" -> "the roundhouse" */
/** Tonight's first line names the venue as listed, and the act when there is one (F4). */
export const arrivedAt = (show) => 'arrived at ' + String(show?.venue || 'the venue').trim() + (show?.act && show?.venue ? ' for ' + show.act : '');

/**
 * Which night this phone is in, from one look to the next: `inNow` is what the last look gave back, by the night's own id,
 * and `night` is tonight's page as `tonight` gives it. `over` is that id when the night has ended under a phone that was in
 * it. One left by hand, or on a phone that was in none, does not end again.
 */
export function followNight(inNow, night) {
  if (night) return { inNow: night.left ? null : night.me, over: null };
  return { inNow: null, over: inNow };
}

/** The night with this id, left: its record stays, and nothing it was lived with. */
export function endNight(s, me) {
  const key = Object.keys(s.nights).find((k) => s.nights[k].me === me);
  return key ? { ...s, nights: { ...s.nights, [key]: { ...s.nights[key], left: true, leaving: false, state: {} } } } : s;
}

export function addEvent(s, kind, text, at = Date.now()) {
  const key = tonightKey();
  const n = s.nights[key];
  if (!n) return s;
  return { ...s, nights: { ...s.nights, [key]: { ...n, events: [...n.events, { at, kind, text }] } } };
}

/** Tonight's one line of this kind, made, replaced, or with no text taken out. */
export function setEvent(s, kind, text, at = Date.now()) {
  const key = tonightKey();
  const n = s.nights[key];
  if (!n) return s;
  const had = n.events.filter((e) => e.kind === kind);
  if (text ? had.length === 1 && had[0].text === text && had[0].at === at : had.length === 0) return s;
  const events = [...n.events.filter((e) => e.kind !== kind), ...(text ? [{ at, kind, text }] : [])];
  return { ...s, nights: { ...s.nights, [key]: { ...n, events } } };
}

export function hasEvent(s, kind) {
  return !!tonight(s)?.events.some((e) => e.kind === kind);
}

/** Waves at the person that the phone has seen tonight, by handle: each is buzzed for once at most. */
export function noteWaves(s, handles) {
  const key = tonightKey();
  const n = s.nights[key];
  if (!n) return s;
  const had = n.waves || [];
  const more = handles.filter((h) => !had.includes(h));
  if (!more.length) return s;
  return { ...s, nights: { ...s.nights, [key]: { ...n, waves: [...had, ...more] } } };
}

/** A match as the phone last saw it — kept even after the relay has forgotten it. */
export function noteMatch(s, live) {
  // What is only for finding each other is never written down: how to spot them, what helps them, and asks to move the meeting.
  const { look: _look, ways: _ways, pronoun: _pronoun, tongues: _tongues, move: _move, stayedAt: _stayed, onWay: _onWay, iAmOnWay: _mine, there: _there, iAmThere: _here, movedAt: _moved, movedBy: _by, noMore: _no, find: _find, away: _away, ...m } = live;
  const key = tonightKey();
  const n = s.nights[key];
  if (!n) return s;
  const prev = n.matches[m.id] || {};
  const next = { ...prev, ...m, seenAt: prev.seenAt || Date.now() };
  if (JSON.stringify(prev) === JSON.stringify(next)) return s;
  let kept = s.kept;
  const gone = (n.dropped ?? []).includes(m.id);
  if (gone && m.keptByBoth) return s;
  const dropped = gone && !m.kept ? n.dropped.filter((x) => x !== m.id) : n.dropped;
  if (m.keptByBoth && m.contact && !kept.some((k) => k.night === key && k.id === m.id)) {
    kept = [...kept, { night: key, id: m.id, name: m.name, contact: m.contact, at: m.at, venue: n.show?.venue || '' }];
  }
  return { ...s, kept, nights: { ...s.nights, [key]: { ...n, ...(dropped ? { dropped } : {}), matches: { ...n.matches, [m.id]: next } } } };
}
