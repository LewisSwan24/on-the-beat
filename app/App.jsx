import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cardOf } from '../relay/cards.js';
import { LOW_AT } from '../relay/band.js';
import { friendQuiet } from '../relay/calls.js';
import { KINDS_FOR, REPORT_KINDS } from '../relay/report-kinds.js';
import { INFO_TOPICS, WAIT_LEVELS, WAIT_PLACES, waitsNow } from '../relay/venue-info.js';
import { ABOUT, ASK, BACK, BAND_OFF, BIG, BLOCKED, CHECKIN, DUO, EARLIER, FINISH, FRIEND, GOODNIGHT, GUIDE, HELP, HOW, HUE, INFO, INVITE, JOIN, KEEPS, LEAVE, LOOK, MEETING, MEET, CLIP, GOBY, PASSED, PICKED, UNCLIP, INSTALL, HANDED, LOW, WAITS, MENU, NEWER, RECENT, NIGHT, NO_SIGNAL, NUDGE, PLAN, PROMISES, QUIET_SET, PAUSED, REPORT, REPORTS, SEEN, SETTINGS, START, TELL, BY_CLOCK, WATCH, WHERE, WIPED, matchName, someone, spotShort, teamHere, whoIs } from './copy.js';
import { BEAT_HOW, BEAT_SAY, beatRow } from './lib/bandbeat.js';
import { SOUND_SAY, soundRow } from './lib/bandsound.js';
import { holdScreen, setHush, battery, buzz, locate, locationGranted, toBase64 } from './lib/device.js';
import { FOLLOW_SAY, follow, intentFor, nextSeq, tapMessage } from './lib/follow.js';
import { restoreTaps } from './lib/guide.js';
import { lastKnownMeeting, matchScreen, meetingOn, newlyFound, reportable, shownMatch } from './lib/found.js';
import { connect } from './lib/net.js';
import { openerArrived, openerNews } from './lib/opener.js';
import { noticeArrived, showWith, timesArrived } from './lib/venue.js';
import { TIME_NAMES, hasTimes, hhmm, nightProgress, phaseLine, phaseOf } from './lib/phase.js';
import { hushAloud, sayAloud } from './lib/aloud.js';
import { GoBy } from './screens/GoBy.jsx';
import { keptWithout, passOn, withoutBlocked, withoutPassed } from './lib/passed.js';
import { answeredBy } from './lib/answered.js';
import { askInstall, installWay } from './lib/install.js';
import { isOlder } from './lib/build.js';
import { refusalWords } from './lib/refusals.js';
import { nudgeNow } from './lib/nudge.js';
import { useTell } from './lib/tell.js';
import { roomOf } from './lib/typed.js';
import { handOver, saveCard } from './lib/vcard.js';
import { drawNight, nightSaid } from './lib/nightcard.js';
import { cardOver, chosenRow, freshPlace, roundPlace, wrongRoom } from './lib/where.js';
import * as store from './lib/store.js';
import { WAVES_HOW, WAVE_SAY, buzzes, newWaves, steady, unlooked } from './lib/waved.js';
import { Bar, Home } from './screens/Home.jsx';
import { Beacon, Near, WristBeacon } from './screens/Hi.jsx';
import { Pair, bandLine } from './screens/Band.jsx';
import { BandGuide, Practice } from './screens/Guide.jsx';
import { Scan } from './screens/Scan.jsx';
import { PAIR_SAY, codeFrom } from './lib/pairing.js';
import { Name, Promises, Splash, Venue } from './screens/Onboard.jsx';
import { Pick, Wall } from './screens/Song.jsx';
import { Quiz, Teams } from './screens/Guess.jsx';
import { PHOTO_MAX } from './lib/pose.js';
import { Camera, Floor } from './screens/Dance.jsx';
import { Finish, Leaving, Match, Mate, Packed, PausedPage, Quiet, Thanks, Tonight } from './screens/Met.jsx';
import { Cta, Others, Sheet, focusHead } from './ui.jsx';
import { talkFor, wroteToMe } from './lib/talk.js';
import { firstScreen } from './lib/onboard.js';
import { applyLooks } from './lib/looks.js';
import { langNow, tr } from './i18n/index.js';
import { askedFor, invitedTo, inviteUrl, shareWords } from './lib/invite.js';
import { Reports } from './screens/Reports.jsx';
import { isReady, noticeText } from './lib/notices.js';
import { tonightList } from './lib/tonight.js';
import { Menu } from './screens/Menu.jsx';
import { Recent } from './screens/Recent.jsx';
import { RECENT_KEPT, toastMs } from './lib/toast.js';
import { Rehearse } from './screens/Rehearse.jsx';
import { Loud } from './screens/Loud.jsx';
import { Invite } from './screens/Invite.jsx';
import { ASKING_MS, ASK_AGAIN_MS, ASK_OLD_MS, heldAsk, helpNow, isOver, reportNews, TAKEN_BACK_MS } from './lib/help.js';
import { checkMeeting, dueKey, dueMeeting, lapsedMeeting } from './lib/checkin.js';
import { planNews, waitedAlone, whenSaid } from './lib/meetplan.js';
import { Duo } from './screens/Duo.jsx';
import { Seen } from './screens/Seen.jsx';
import { BigWords } from './screens/Talk.jsx';
import { About, HowMeet } from './screens/About.jsx';
import { Settings } from './screens/Settings.jsx';
import { Start } from './screens/Start.jsx';

const SHOWS_AGAIN_MS = 5000;   // the venue list is asked for again this long after it failed
const ONBOARDING = new Set(['splash', 'promises', 'venue', 'name']);
const EMPTY = { me: null, near: [], wall: [], floor: [], teams: [], quiz: null, matches: [] };

function useStore() {
  const [s, set] = useState(store.load);
  const update = useCallback((fn) => set((prev) => {
    const next = fn(prev);
    if (next !== prev) store.save(next);
    return next;
  }), []);
  return [s, update];
}

/** The contact asked for the first time someone keeps a match. Its own state, so typing never reaches the app. */
function ContactForm({ initial, onSave }) {
  const [v, setV] = useState(initial || '');
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v.trim()); }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="field" style={{ '--c': 'var(--ok)' }}>
        <input value={v} onChange={(e) => setV(e.target.value.slice(0, 60))} placeholder="@handle, number, anything" aria-label="How they can reach you" />
      </div>
      <button type="submit" className="cta" style={{ '--c': 'var(--ok)', '--g': 'transparent' }} disabled={!v.trim()}>KEEP IT</button>
    </form>
  );
}

const TIMES = Object.keys(TIME_NAMES);

/** A made room's empty fields, to fill (venue cards spec §2.3). Only what is empty is asked; the first to say it has it. */
function CardForm({ show, onSave }) {
  const empty = ['act', ...TIMES].filter((k) => !show[k]);
  const [v, setV] = useState({});
  const said = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]).filter(([, x]) => x));
  const ok = Object.keys(said).length > 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onSave(said); }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {empty.includes('act') ? (
        <div className="field" style={{ '--c': 'var(--hi)' }}>
          <input value={v.act || ''} onChange={(e) => setV({ ...v, act: e.target.value.slice(0, 60) })} placeholder="who's playing" aria-label="Who is playing" />
        </div>
      ) : null}
      {empty.filter((k) => k !== 'act').map((k) => (
        <label key={k} className="field" style={{ '--c': 'var(--hi)', justifyContent: 'space-between' }}>
          <span className="small">{TIME_NAMES[k]}</span>
          <input type="time" value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} aria-label={TIME_NAMES[k] + ' time'} style={{ flex: 'none', width: 'auto' }} />
        </label>
      ))}
      <button type="submit" className="cta" style={{ '--c': 'var(--hi)', '--g': 'transparent' }} disabled={!ok}>SAVE</button>
    </form>
  );
}

const WORDS_MAX = 200;   // relay/room.js keeps no more

/** A report's few words for the venue team, if any. Its own state, so typing never reaches the app. */
function ReportForm({ kinds, wrote = false, onSend }) {
  const [v, setV] = useState('');
  const [quote, setQuote] = useState(false);
  const [kind, setKind] = useState(null);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(v.trim(), kind, quote); }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Kinds of={kinds} value={kind} onPick={setKind} />
      <textarea className="words" rows={3} value={v} onChange={(e) => setV(e.target.value.slice(0, WORDS_MAX))}
        placeholder="a few words for the venue team (optional)" aria-label="A few words for the venue team, optional" />
      <div className="small" style={{ textAlign: 'right' }} aria-hidden="true">{v.length}/{WORDS_MAX}</div>
      {wrote ? <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} aria-pressed={quote} onClick={() => setQuote(!quote)}>{REPORT.quote}</button> : null}
      <button type="submit" className="cta" style={{ '--c': 'var(--stop)', '--g': 'transparent' }}>SEND REPORT</button>
    </form>
  );
}

/** ASK THE TEAM: a question has words, or there is nothing to answer. */
function AskForm({ said, onSend }) {
  const [v, setV] = useState('');
  const [kind, setKind] = useState(null);
  const known = answeredBy(v, said, kind);
  const any = known.info.length + known.waits.length + known.handed.length > 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSend(v.trim(), kind ?? 'question'); }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Kinds of={KINDS_FOR.ask} value={kind} onPick={setKind} />
      <textarea className="words" rows={3} value={v} onChange={(e) => setV(e.target.value.slice(0, WORDS_MAX))} placeholder={ASK.place} aria-label={ASK.place} />
      <div role="status">
        {any ? (
          <dl className="info">
            <div><dt className="small">{ASK.known}</dt></div>
            {known.waits.map((x) => <div key={'w' + x.place}><dt className="micro">{WAIT_PLACES[x.place]}</dt><dd className="body"><strong>{WAIT_LEVELS[x.level]}</strong> <span className="small tnum">{WAITS.at(hhmm(x.at))}</span></dd></div>)}
            {known.info.map((x) => <div key={x.topic}><dt className="micro">{INFO_TOPICS[x.topic]}</dt><dd className="body" translate="no">{x.text}</dd></div>)}
            {known.handed.length ? <div><dt className="micro">{HANDED.title}</dt>{known.handed.map((x) => <dd key={x.id} className="body" translate="no">{x.text}</dd>)}<dd className="small">{HANDED.how}</dd></div> : null}
          </dl>
        ) : null}
      </div>
      <button type="submit" className="cta" disabled={!v.trim()} style={{ '--c': 'var(--hi)', '--g': 'transparent' }}>{ASK.send}</button>
    </form>
  );
}

/** What it is about, in one tap; a second tap takes it back, and none is fine. */
function Kinds({ of, value, onPick }) {
  return (
    <div className="kinds" role="group" aria-label="What is it about?">
      {of.map((id) => (
        <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onPick(value === id ? null : id)}>{REPORT_KINDS[id].label}</button>
      ))}
    </div>
  );
}

/** GET HELP's words, or none: where they are, so the team finds them. Its own state, as a report's. */
function HelpForm({ again, low: was = false, onSend }) {
  const [low, setLow] = useState(was);
  const [v, setV] = useState('');
  const [kind, setKind] = useState(null);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(v.trim(), kind, low); }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Kinds of={KINDS_FOR.help} value={kind} onPick={setKind} />
      <textarea className="words" rows={3} value={v} onChange={(e) => setV(e.target.value.slice(0, WORDS_MAX))}
        placeholder={HELP.placeholder} aria-label={HELP.placeholder} />
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '4px 0' }}>
        <input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} style={{ width: 22, height: 22, flex: 'none', margin: 0 }} />
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span className="body">{LOW.title}</span><span className="small">{LOW.sub}</span></span>
      </label>
      <button type="submit" className="cta" style={{ '--c': 'var(--stop)', '--g': 'transparent' }}>{again ? HELP.change : HELP.send}</button>
    </form>
  );
}

// Where the line about an open ask for help is drawn already, or a practice is running that has to be ended first.
const HAS_HELP_LINE = new Set(['home', 'quiet', 'guide']);

export default function App() {
  const [s, update] = useStore();
  // Before anything below is drawn: the words of this draw are looked up in the language it sets.
  useMemo(() => applyLooks(s.looks), [s.looks]);
  // News said aloud, for whoever asked for that: only while the app is on the screen, and not while things are to be quiet,
  // unless it cannot wait.
  const aloudNow = useRef({ on: false, quiet: false });
  const speakOut = useCallback((text, { urgent = false } = {}) => {
    const { on, quiet } = aloudNow.current;
    if (on && (urgent || !quiet) && document.visibilityState === 'visible') sayAloud(tr(text), langNow());
  }, []);
  const setLooks = useCallback((patch) => {
    // Said from the tap itself: some phones let a page speak only once a tap has made it.
    if (patch.speak) sayAloud(tr(SETTINGS.speakOn), langNow());
    if (patch.speak === false) hushAloud();
    update((prev) => ({ ...prev, looks: { ...prev.looks, ...patch } }));
  }, [update]);
  const night = store.tonight(s);
  const listed = night?.show || null;

  // Back the same night, already in: straight to it, no splash.
  const [screen, setScreen] = useState(() => firstScreen(s, night));
  const atHelp = useRef(null);   // a code on the wall asked for the help sheet: opened once, as soon as they are in
  if (atHelp.current === null) atHelp.current = askedFor(location.search) ?? '';
  const [invited] = useState(() => invitedTo(location.search));   // the venue a shared code named: chosen on the list, never joined by itself
  const justIn = useRef(false);   // came in through the promises this time: venue goes on to pairing
  const [stack, setStack] = useState([]);
  const [shows, setShows] = useState(null);
  const [showsLost, setShowsLost] = useState(false);   // the list could not be read: not the same as nothing on tonight
  const [heard, setView] = useState(EMPTY);   // as the relay said it
  const passed = night?.state?.passed;
  const blockedHere = night?.state?.blocked;
  const view = useMemo(() => withoutBlocked(withoutPassed(heard, passed), blockedHere), [heard, passed, blockedHere]);
  const viewRoom = useRef(null);   // the room the view on screen came from
  // The show as tonight runs it: what the people there said it is, for a room nobody listed, and its times as the
  // venue's staff moved them, if they did.
  const show = showWith(cardOver(listed, view.card), view.times);
  // Where the phone is, when it was asked ({ lat, lon, at }): in memory only, never stored (venue cards spec §2.5),
  // and stood for where it is only while fresh: a place found at home is not the gig.
  const [here, setHere] = useState(null);
  const placeNow = freshPlace(here);
  // SEE NEARBY: the venue screen opens on the nearest room, not on the one the phone is in.
  const [nearbyAsked, setNearbyAsked] = useState(false);
  const [finding, setFinding] = useState(false);
  const [status, setStatus] = useState('connecting');
  // Out of the relay's reach, from the first failed try until one gets through: `cutOff` once that has lasted a few
  // seconds, so a blink of the signal is not said.
  const [dropped, setDropped] = useState(false);
  const [cutOff, setCutOff] = useState(false);
  useEffect(() => {
    if (!dropped) { setCutOff(false); return undefined; }
    const t = setTimeout(() => setCutOff(true), 4000);
    return () => clearTimeout(t);
  }, [dropped]);
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [duoFailed, setDuoFailed] = useState(0);   // a friend's letters the relay did not take
  const [now, setNow] = useState(() => new Date());
  const [ci, setCi] = useState(0);
  // The card the wrist just lit, for the home carousel to turn to once; cleared once it has.
  const [focusCard, setFocusCard] = useState(null);
  const [pickText, setPickText] = useState(night?.state?.pick || '');
  const [matchId, setMatchId] = useState(null);
  const [pickFor, setPickFor] = useState(null);   // the match a PICK ONE came from, or none
  const nearOrder = useRef([]);   // SAY HI handles in the order first seen tonight (F3)
  const [backTo, setBackTo] = useState(null);
  const [dim, setDim] = useState(false);
  const [pairError, setPairError] = useState(null);
  const [pairCode, setPairCode] = useState(null);
  const [pairPending, setPairPending] = useState(false);
  // Opened by a phone's own camera from a wristband's code: /pair/ABCD. Kept
  // for this tab until it pairs, so a reload during onboarding does not lose it.
  const [linked, setLinked] = useState(() => {
    const code = codeFrom(location.href);
    try {
      if (code) sessionStorage.setItem('otb:pair-link', code);
      return code || sessionStorage.getItem('otb:pair-link');
    } catch { return code; }
  });
  const net = useRef(null);
  const stageRef = useRef(null);
  // Which screen is drawn, and the one that was: a new one is read from its heading.
  const shownNow = useRef('');
  const shownWas = useRef('');
  useEffect(() => {
    if (shownWas.current === shownNow.current) return;
    const first = !shownWas.current;
    shownWas.current = shownNow.current;
    if (!first) focusHead(stageRef.current);
  });
  const toastTimer = useRef(null);
  const longer = useRef(false);   // messages stay longer, for someone who asked for that
  longer.current = s.looks.longer;

  const invisible = !!night?.state?.invisible;
  // What this phone last knew, kept with the night and drawn at once; the relay's next view decides (§3).
  const armed = night?.state?.armed ?? null;
  const seqRef = useRef(night?.state?.seq ?? 0);   // the last seq this phone sent or followed
  const asked = useRef(-1);                         // the seq of this phone's own last tap
  const refused = useRef(-1);                       // the seq of its last showing tap refused `changed`
  useEffect(() => { seqRef.current = night?.state?.seq ?? 0; }, [night?.me]);
  const pick = night?.state?.pick || '';
  const phase = show ? phaseOf(show, now) : 'DOORS';
  const line = show ? phaseLine(show, now) : '';
  // Asked to be left alone while the headline plays: the phone does not buzz and the wristband makes no sound.
  const hushed = s.looks.hush && phase === 'HEADLINE' && hasTimes(show);
  aloudNow.current = { on: s.looks.speak, quiet: hushed || !!view.quietSet };
  setHush(hushed || !!view.quietSet);   // and for everyone during a quiet set the venue called
  const soundOn = s.bandSound && !hushed;
  const soundSaid = useRef(soundOn);
  // The wristband, as the relay last said — or, before it has said, as this phone remembers.
  const bandId = night?.state?.wristband || null;
  const band = view.me?.wristband ?? (bandId ? { battery: null, live: false } : null);
  const paired = !!band;
  // A pairing waiting for YES (§0). It belongs to the person, so every view carries it until it is answered.
  const check = view.me?.check ?? null;
  // Away for two minutes, the chip says so and offers to pair again.
  const [bandAwaySince, setBandAwaySince] = useState(null);
  useEffect(() => {
    if (!band || band.live) setBandAwaySince(null);
    else setBandAwaySince((t) => t ?? Date.now());
  }, [band?.live, !!band]);
  // Turned off on the wrist is not away: it says OFF at once, and never OFFLINE.
  const bandShown = band ? { ...band, offline: !band.live && !band.off && bandAwaySince !== null && now - bandAwaySince >= 120_000 } : null;

  const say = useCallback((text, action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ text, action });
    toastTimer.current = setTimeout(() => setToast(null), toastMs(text, action, longer.current));
  }, []);
  // News, rather than the answer to a tap: said, and kept for the rest of the night in case it was missed.
  const [recent, setRecent] = useState([]);
  useEffect(() => setRecent([]), [night?.me]);   // one night's, at one venue
  const note = useCallback((text, action = null) => {
    say(text, action);
    speakOut(text);
    setRecent((was) => [...was, { id: (was.at(-1)?.id ?? 0) + 1, at: Date.now(), text }].slice(-RECENT_KEPT));
  }, [say, speakOut]);
  // What an action did, once it can have been done: with no signal it is still to come, and this says so.
  const did = useCallback((text, action = null) => (net.current?.live() ? say(text, action) : say(NO_SIGNAL.later)), [say]);
  const closeSheet = useCallback(() => setSheet(null), []);
  // LET'S FINISH, on the side that asked: say once when it is finished, or when the other says not yet.
  const finishSeen = useRef(null);
  const finishedNow = useRef(null);   // a meeting that just finished, for the screens below to leave
  useEffect(() => {
    const was = finishSeen.current;
    const nowSeen = new Map((view.matches || []).map((m) => [m.id, { done: m.finishedAt, no: m.notYetAt, asked: m.finishAsked }]));
    finishSeen.current = nowSeen;
    if (!was) return;
    for (const m of view.matches || []) {
      const before = was.get(m.id);
      if (!before) continue;
      if (m.finishedAt && !before.done) {
        finishedNow.current = m.id;
        if (before.asked === 'you') note(matchName(m) + ' finished too. enjoy the show.');
        else if (m.left === 'them') { note(m.cant ? FINISH.cantThem(matchName(m)) : JOIN.left(matchName(m), !m.with?.length)); if (m.cant) buzz('news'); }
      } else if (m.notYetAt && m.notYetAt !== before.no) note(FINISH.notYet(matchName(m)));
    }
  }, [view.matches, say]);

  // Asking to join a meeting of others: say once that it is asked, and once if it did not happen.
  const joinSeen = useRef(null);
  useEffect(() => {
    const was = joinSeen.current;
    const nowSeen = new Map((view.joining || []).map((j) => [j.id, j.refusedAt]));
    joinSeen.current = nowSeen;
    if (!was) return;
    for (const [id, refused] of nowSeen) {
      if (!was.has(id)) say(refused ? JOIN.refused : JOIN.waiting);
      else if (refused && !was.get(id)) say(JOIN.refused);
    }
  }, [view.joining, say]);

  const setNightState = useCallback((patch) => update((prev) => {
    const key = store.tonightKey();
    const n = prev.nights[key];
    if (!n) return prev;
    const now = n.state || {};
    const next = typeof patch === 'function' ? patch(now) : patch;   // a function: what to change, from what stands now
    return next ? { ...prev, nights: { ...prev.nights, [key]: { ...n, state: { ...now, ...next } } } } : prev;
  }), [update]);

  // 06:00: said by the relay, or read off the phone's own clock. That is often first, and with no signal it is all there is; an
  // app left open overnight otherwise stays on a Home that is no venue's, with cards that do nothing.
  const lastMe = useRef(null);
  const nightOver = () => {
    const { inNow, over } = store.followNight(lastMe.current, null);
    lastMe.current = inNow;
    if (!over) return;
    update((prev) => store.endNight(prev, over));
    setStack([]);
    setScreen('venue');
    say('The night is over. See you at the next one.');
  };
  useEffect(() => { if (night) lastMe.current = store.followNight(lastMe.current, night).inNow; else nightOver(); }, [night?.me, night?.left]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- the clock and the shows ----------

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Tonight's rooms, read again each time the venue screen opens: a room someone made a minute ago is on it.
  const onVenue = screen === 'venue';
  useEffect(() => {
    if (!onVenue && shows) return undefined;
    let off = false;
    let later;
    // Asked again until it comes: the signal at a door is often gone for a minute.
    const ask = () => fetch('/api/shows', { signal: AbortSignal.timeout?.(8000) }).then((r) => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); }).then((list) => {
      if (off) return;
      setShows(list.map((x) => ({ ...x, room: x.id })));
      setShowsLost(false);
    }).catch(() => {
      if (off) return;
      setShows((was) => was || []);
      setShowsLost(true);
      later = setTimeout(ask, SHOWS_AGAIN_MS);
    });
    ask();
    return () => { off = true; clearTimeout(later); };
  }, [onVenue]);   // eslint-disable-line react-hooks/exhaustive-deps

  const find = useCallback(async () => {
    setFinding(true);
    const p = await locate();
    setFinding(false);
    if (p) setHere({ ...p, at: Date.now() }); else say(WHERE.cant);
  }, [say]);
  // Granted before: the venue screen finds the phone afresh with no tap, each time it opens.
  useEffect(() => { if (!onVenue) setNearbyAsked(false); else locationGranted().then((ok) => { if (ok) find(); }); }, [onVenue]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- the room ----------

  const room = show?.room;
  const inRoom = !!(room && night?.me && s.name && s.promisesSeen && !night.left);

  useEffect(() => {
    if (!inRoom) return undefined;
    const n = connect({
      venue: room, me: night.me,
      onView: (v) => { viewRoom.current = room; setView(v); },
      onStatus: (x) => { setStatus(x); if (x === 'offline') setDropped(true); else if (x !== 'connecting') setDropped(false); },
      onMessage: (m) => onRelay.current?.(m),
    });
    net.current = n;
    // A page load says nothing new (§3): what this phone holds is kept, and re-said only as again copies.
    const st = night.state || {};
    const seq = st.seq ?? 0;
    soundSaid.current = soundOn;
    n.keep('sound', { t: 'sound', on: soundOn });
    n.keep('beat', { t: 'beat', on: s.bandBeat });
    n.keep('between', { t: 'between', on: s.between });
    n.keep('justTwo', { t: 'justTwo', on: s.justTwo });
    n.keep('tongues', { t: 'tongues', list: s.tongues });
    n.keep('pronoun', { t: 'pronoun', is: s.pronoun });
    n.keep('helpLow', { t: 'helpLow', on: s.helpLow });
    n.keep('noArea', { t: 'noArea', on: s.noArea });
    n.keep('staffed', { t: 'staffed', on: s.staffed });
    n.keep('quieter', { t: 'quieter', on: s.quieter });
    n.keep('stepFree', { t: 'stepFree', on: s.stepFree });
    n.keep('calm', { t: 'calm', on: s.bandCalm });
    n.keep('slow', { t: 'slow', on: s.bandSlow });
    n.keep('dimmer', { t: 'dimmer', on: s.bandDim });
    n.keep('profile', { t: 'profile', name: s.name, contact: s.contact });
    n.keep('invisible', { t: 'invisible', on: !!st.invisible, seq });
    n.keep('arm', { t: 'arm', intent: st.armed ?? null, seq });
    if (st.pick) n.keep('pick', { t: 'pick', track: st.pick });
    if (st.goBy) n.keep('goBy', { t: 'goBy', at: st.goBy });
    n.keep('passed', { t: 'passed', list: (st.passed ?? []).map((x) => x.handle) });
    if (st.watch?.length) n.keep('watch', { t: 'watch', cards: st.watch });
    if (st.ways?.length) n.keep('ways', { t: 'ways', list: st.ways });
    if (st.look) n.keep('look', { t: 'look', text: st.look });
    if (st.wristband) n.keep('pair', { t: 'pair', band: st.wristband, secret: st.bandSecret || '' });
    if (night.leaving) n.keep('leave', { t: 'leave' });
    // Tonight's blocks, said again: one made with no signal, in an app closed before it came back, never reached the relay,
    // and this phone no longer shows whom it was about.
    for (const x of st.blocked ?? []) n.send({ t: 'block', handle: x.handle });
    return () => { n.close(); net.current = null; setView(EMPTY); };
    // Only a new room, or a new night, makes a new connection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom, room, night?.me]);

  useEffect(() => {
    net.current?.say('profile', { t: 'profile', name: s.name, contact: s.contact });
  }, [s.name, s.contact]);

  // The wristband's sound: the person's own switch, and off while the headline plays for someone who asked for that.
  useEffect(() => {
    if (soundSaid.current === soundOn) return;
    soundSaid.current = soundOn;
    net.current?.say('sound', { t: 'sound', on: soundOn });
  }, [soundOn]);

  // The address is only a way in: the app lives at /, and a back gesture must
  // never walk into a pairing code that has since been used.
  useEffect(() => {
    if ((location.pathname !== '/' && codeFrom(location.href)) || invited || atHelp.current) history.replaceState(history.state, '', '/');
  }, []);

  // Pairing, whether the letters were typed, scanned, or came in the address.
  const pairWith = useCallback((code) => {
    setPairError(null);
    setPairCode(code);
    setPairPending(true);
    net.current?.send({ t: 'pair', code });
  }, []);

  // The answer to the check. NO is said here at once; YES waits for the relay's paired.
  const answerCheck = useCallback((yes) => {
    net.current?.send({ t: 'confirm', yes });
    if (!yes) {
      setPairPending(false);
      setPairCode(null);
      if (screen === 'pair') setPairError(PAIR_SAY.no); else say(PAIR_SAY.no);
    }
  }, [screen, say]);

  // A code from the address lands on the pair screen pre-filled. It pairs
  // nothing on its own: like typed or scanned letters, it only starts the
  // check, and the person must see the number on their own wrist and say yes.
  // A decoy QR puts that number on someone else's wrist. Once the check has
  // started it belongs to the person, so the stored copy is dropped: a reload
  // brings the check back, not the letters a second time.
  useEffect(() => {
    if (!linked || !inRoom || !net.current) return;
    setLinked(null);
    try { sessionStorage.removeItem('otb:pair-link'); } catch { /* private window */ }
    setSheet(null);
    setStack([]);
    setScreen('pair');
    pairWith(linked);
  }, [linked, inRoom, pairWith]);

  // What the relay answers that is not a view. Read through a ref, so the one
  // long-lived connection always acts on this render's state.
  const onRelay = useRef(null);
  const tell = useTell({
    net, live: status === 'live' && !!view.me, on: !!night?.state?.tell, hush: s.looks.hush,
    setOn: (on) => setNightState({ tell: on }),
  });
  const olderSaid = useRef('');   // the newer build this page has said there is
  onRelay.current = (m) => {
    tell.heard(m);
    if (isOlder(m) && olderSaid.current !== m.build) {
      olderSaid.current = m.build;
      note(NEWER.say, { label: NEWER.load, onTap: () => location.reload() });
    }
    if (m.t === 'unsaid') { note(NO_SIGNAL.unsaid); return; }
    if (m.t === 'unsent') { note(CLIP.unsent); return; }
    if (m.t === 'sent') {
      if (!m.to) update((prev) => (store.hasEvent(prev, 'clip') ? prev : store.addEvent(prev, 'clip', m.photo ? 'sent a pose to the floor' : 'sent five seconds to the floor')));
      say(m.to ? CLIP.sentBack : CLIP.sent);
      return;
    }
    if (m.t === 'duoWord' && m.ok === false) say(DUO.wait);
    const refusal = refusalWords(m);
    if (refusal) say(refusal);
    if (m.t === 'error' && m.why === 'report refused' && m.help) askRefused.current = true;   // cleared by the next ask
    if (m.t === 'refused' && m.why === 'changed') refused.current = m.seq;
    if (m.t === 'left') {
      net.current?.forget('leave');
      const key = store.tonightKey();
      update((prev) => (prev.nights[key] ? { ...prev, nights: { ...prev.nights, [key]: { ...prev.nights[key], left: true, leaving: false, state: {} } } } : prev));
      setStack([]);
      setScreen('venue');
    }
    // 06:00 at the venue: the relay has ended the night this phone was in. The record of it stays on Tonight.
    if (m.t === 'over') {
      net.current?.forget('leave');
      nightOver();
    }
    const pairFailed = (words) => {
      setPairPending(false);
      setPairCode(null);
      if (screen === 'pair') setPairError(words); else say(words);
    };
    if (m.t === 'paired') {
      setPairPending(false);
      setPairCode(null);
      setNightState({ wristband: m.band, bandSecret: m.secret });
      // Kept, not said: re-said as a claim only after a reconnect.
      net.current?.keep('pair', { t: 'pair', band: m.band, secret: m.secret });
      setPairError(null);
      note(PAIR_SAY.paired);
      // A first pairing on this phone opens the practice (the wristband guide); after that, home as before.
      if (!s.guideSeen) startPractice();
      else if (screen === 'pair') { setStack([]); setScreen('home'); }
    }
    // A check that ended without YES: no answer in time, or turned away on the wrist it reached.
    if (m.t === 'duo' && m.ok === false) setDuoFailed((n) => n + 1);
    if (m.t === 'check' && m.ok === false) pairFailed(m.why === 'refused' ? PAIR_SAY.refused : PAIR_SAY.timeout);
    // Every refusal while pairing has its own words — the relay's throttle
    // included, which a real person only meets after a run of mistypes.
    if (m.t === 'error' && PAIR_SAY[m.why] && m.why !== 'gone') pairFailed(PAIR_SAY[m.why]);
    // This phone decides its wristband is gone only when the relay says so: in answer to its claim, or below.
    if (m.t === 'claim' && m.ok === false && m.why === 'gone' && bandId) {
      net.current?.forget('pair');
      setNightState({ wristband: null, bandSecret: null });
      note(PAIR_SAY.gone);
    }
    // Unpaired on the wrist itself: the same, said as what it was.
    if (m.t === 'unpaired' && bandId) {
      net.current?.forget('pair');
      setNightState({ wristband: null, bandSecret: null });
      say(PAIR_SAY.unpaired);
    }
  };

  // A match the phone has not seen before: record it, buzz, and show it.
  const seen = useRef(null);
  useEffect(() => {
    if (!view.me) return;
    const known = seen.current ?? new Set(Object.keys(night?.matches || {}));
    const fresh = view.matches.filter((m) => !known.has(m.id));
    for (const m of view.matches) known.add(m.id);
    seen.current = known;
    update((prev) => view.matches.reduce((acc, m) => store.noteMatch(acc, m), prev));
    if (!fresh.length) return;
    buzz('match');
    if (screen !== 'camera') {
      const m = fresh[0];
      speakOut(m.meetAt > Date.now() ? SETTINGS.speakLater(matchName(m), hhmm(m.meetAt)) : SETTINGS.speakMatch(matchName(m), spotShort(m.spot), m.number));
    }
    if (screen === 'camera') { note('you both said yes — it’s on Tonight.'); return; }
    setMatchId(fresh[0].id);
    setSheet(null);
    setStack((st) => [...st, screen].slice(-12));
    setScreen('match');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => { seen.current = null; nearOrder.current = []; }, [night?.me]);

  // A wave at you the phone has not seen: one buzz, unless a live wristband calls instead. Seen either way.
  const wavesSeen = useRef(null);
  useEffect(() => {
    if (!view.me) return;
    const known = wavesSeen.current ?? new Set(night?.waves || []);
    wavesSeen.current = known;
    const fresh = newWaves(view, known);
    if (!fresh.length) return;
    for (const r of fresh) known.add(r.handle);
    update((prev) => store.noteWaves(prev, fresh.map((r) => r.handle)));
    if (buzzes(fresh, view)) {
      buzz('wave');
      // A buzz alone is easy to miss in a loud room: say it, and where to look, unless WHO'S NEAR is already open.
      if (screen !== 'near') note(WAVE_SAY, { label: "SEE WHO'S NEAR", fg: 'var(--hi)', onTap: () => go('near') });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => { wavesSeen.current = null; }, [night?.me]);

  // WHO'S NEAR open is a wave looked at: its dot on SAY HI goes. Kept in the night, so a reload does not bring it back.
  const looked = night?.state?.wavesLooked;
  const waveDot = unlooked(view, looked).length > 0;
  useEffect(() => {
    if (screen !== 'near') return;
    const fresh = unlooked({ near: view.near }, looked);
    if (fresh.length) setNightState({ wavesLooked: [...(looked || []), ...fresh].slice(-200) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, view.near]);

  // FIRST SONG?'s answer, once the venue's staff name it: told once, kept on Tonight, against the pick held when it came.
  useEffect(() => {
    const step = openerArrived(night?.state || {}, view, pick);
    if (!step) return;
    setNightState(step.patch);
    update((prev) => store.setEvent(prev, 'opener', step.event, view.opener?.at));
    if (step.say) note(step.say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.opener?.track, view.opener?.at, !!view.me, night?.me]);
  const opener = openerNews(view.opener, night?.state?.openerPick ?? pick, view.wall, view.calledToo);
  const more = (list, shown) => <Others shown={shown} of={view.counts?.[list] ?? 0} onOthers={() => net.current?.send({ t: 'others', list })} />;

  // What the venue's staff tell everyone: a notice, told once and kept on Tonight, and the times when they move them.
  useEffect(() => {
    const step = noticeArrived(night?.state || {}, view);
    if (!step) return;
    setNightState(step.patch);
    update((prev) => store.addEvent(prev, 'notice', step.event, view.notice.at));
    speakOut(noticeText(view.notice), { urgent: !!view.notice.loud });
    if (view.notice.loud) { buzz('loud', { urgent: true }); return; }   // its own screen, below
    say(step.say);
    buzz('news');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.notice?.at, !!view.me, night?.me]);
  useEffect(() => {
    const step = timesArrived(night?.state || {}, view, listed);
    if (!step) return;
    setNightState(step.patch);
    if (step.say) note(step.say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.times?.at, !!view.me, night?.me]);
  // TELL ME WHEN: asked for on an empty list, said once, and then no longer asked.
  const watched = night?.state?.watch ?? [];
  const setWatched = (cards) => { setNightState({ watch: cards }); net.current?.say('watch', { t: 'watch', cards }); };
  const watchFor = (card) => (view.me ? { on: watched.includes(card), flip: () => setWatched(watched.includes(card) ? watched.filter((c) => c !== card) : [...watched, card]) } : null);
  useEffect(() => {
    const come = (view.me?.watch ?? []).filter((w) => w.on && watched.includes(w.card)).map((w) => w.card);
    if (!come.length) return;
    setWatched(watched.filter((c) => !come.includes(c)));
    const card = cardOf(come[0]);
    note(WATCH.said(card.label), { label: 'SEE IT', onTap: () => go(card.screens[1], { keepCard: true }) });
    buzz('news');
  }, [view.me?.watch]);   // eslint-disable-line react-hooks/exhaustive-deps
  const notice = view.notice && night?.state?.noticeHidden !== view.notice.at ? view.notice : null;

  // Found by both, news to this phone: a buzz, unless a live wristband plays it instead (found §1). The record
  // keeps foundAt (noteMatch, above), so a reload buzzes for nothing already found.
  const foundSeen = useRef(null);
  useEffect(() => {
    if (!view.me) return;
    const known = foundSeen.current ?? new Set(Object.values(night?.matches || {}).filter((m) => m.foundAt).map((m) => m.id));
    foundSeen.current = known;
    const fresh = newlyFound(view, known);
    if (!fresh.length) return;
    for (const m of fresh) known.add(m.id);
    if (buzzes(fresh, view)) buzz('found');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => { foundSeen.current = null; }, [night?.me]);

  // The relay decides (§3): a view that passes rule 4 sets the cards, the screen and what is re-said.
  useEffect(() => {
    if (!view.me) return;
    const f = follow({ armed, invisible, seq: seqRef.current, asked: asked.current, refused: refused.current, screen }, view);
    if (!f) return;
    seqRef.current = f.seq;
    net.current?.keep('arm', f.said.arm);
    net.current?.keep('invisible', f.said.invisible);
    if (f.armed !== armed || f.invisible !== invisible || f.seq !== (night?.state?.seq ?? 0)) {
      setNightState({ armed: f.armed, invisible: f.invisible, seq: f.seq });
    }
    if (f.events.includes('hi') && !store.hasEvent(s, 'hi')) update((prev) => store.addEvent(prev, 'hi', 'started saying hi'));
    for (const e of f.events) if (e?.kind === 'closed') update((prev) => store.addEvent(prev, e.kind, e.text));
    if (f.clearStack) { setStack([]); setSheet(null); }
    if (f.card) setFocusCard(f.card);
    if (f.screen !== screen && !ONBOARDING.has(screen) && screen !== 'leaving') setScreen(f.screen);
    if (f.toast) note(f.toast.text, f.toast.unpair ? { label: 'NOT YOU? UNPAIR', onTap: unpair } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // ---------- what this phone is doing ----------

  // A tap (§2 rules 4 and 5): a new seq, and the rev it was chosen from when it shows the person.
  const tap = useCallback((t, value) => {
    const seq = nextSeq(seqRef.current, Date.now());
    seqRef.current = seq;
    asked.current = seq;
    net.current?.say(t, tapMessage(t, value, seq, view.me?.rev));
    return seq;
  }, [view.me?.rev]);
  // Showing someone needs the relay now. Offline, only what hides is queued:
  // NOT NOW, and a card turned off.
  const cannotShow = useCallback(() => {
    if (net.current?.live() && Number.isInteger(view.me?.rev)) return false;
    say('Not connected — try again');
    return true;
  }, [view.me?.rev, say]);

  const arm = useCallback((intent) => {
    if (intent && cannotShow()) return false;   // arm(null) hides: queued offline
    const seq = tap('arm', intent);
    // Arming makes them visible on the relay; the kept NOT NOW follows without being sent.
    if (intent) net.current?.keep('invisible', { t: 'invisible', on: false, seq });
    setNightState({ armed: intent, ...(intent ? { invisible: false } : {}), seq });
    if (intent === 'hi' && !store.hasEvent(s, 'hi')) update((prev) => store.addEvent(prev, 'hi', 'started saying hi'));
    return true;
  }, [s, setNightState, update, tap, cannotShow]);

  const go = useCallback((to, { replace = false, keepCard = false } = {}) => {
    const intent = intentFor(to, { keepCard });
    // Nothing moves when the card could not be armed.
    if (intent && armed !== intent && !arm(intent)) return;
    setSheet(null);
    if (!replace) setStack((st) => (to === screen ? st : [...st, screen].slice(-12)));
    if (to !== 'camera') setBackTo(null);
    setScreen(to);
  }, [screen, armed, arm]);

  // Back walks the stack, never into onboarding or a match already answered —
  // and while invisible, nowhere at all.
  const now_ = useRef({ stack, invisible: false, screen });
  now_.current = { stack, invisible, screen };
  const back = useCallback(() => {
    setSheet(null);
    setBackTo(null);
    const { stack: st, invisible: quiet, screen: on } = now_.current;
    // Leaving the practice, by any back, ends it and puts back what it opened on.
    if (on === 'guide') { endPracticeRef.current?.(); return; }
    if (quiet) { setStack([]); setScreen('quiet'); return; }
    const prev = st[st.length - 1];
    setStack(st.slice(0, -1));
    // The guide's page can be opened from onboarding (How this works): back from it returns there.
    setScreen(prev && (['band-guide', 'settings', 'about', 'howmeet'].includes(on) || !ONBOARDING.has(prev)) && prev !== 'match' ? prev : 'home');
  }, []);

  // The phone's own back gesture walks the app's stack instead of leaving it.
  useEffect(() => {
    if (ONBOARDING.has(screen)) return undefined;
    history.pushState({ otb: true }, '');
    const onPop = () => back();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [screen, back]);

  const notNow = () => {
    const seq = tap('invisible', true);   // queued when offline, and re-said
    net.current?.keep('arm', { t: 'arm', intent: null, seq });
    setNightState({ armed: null, invisible: true, seq });
    setStack([]);
    setSheet(null);
    setScreen('quiet');
  };

  const backOn = () => {
    if (cannotShow() || view.me?.benched) return;
    const seq = tap('invisible', false);
    // The relay puts back the card they had (N3); expect it, so it is not taken for a tap that did not go through.
    setNightState({ invisible: false, armed: view.me?.was ?? null, seq });
    setStack([]);
    setScreen('home');
  };

  // The wristband guide's practice (spec section 1): what it opened on is put back on every way out, then practice ends.
  const practiceFrom = useRef(null);
  const startPractice = () => {
    practiceFrom.current = { armed: view.me?.armed ?? null, invisible: !!view.me?.invisible };
    net.current?.say('practice', { t: 'practice', on: true });
    setSheet(null);
    setStack([]);
    setScreen('guide');
  };
  const endPractice = () => {
    const was = practiceFrom.current;
    const steps = restoreTaps(was, view.me, view.cards);
    // A tap that shows the person needs the relay now: offline, the practice stays on (and says so) rather than end
    // with the practice's own card waiting to show them.
    if (steps.some(([kind, v]) => (kind === 'arm' ? !!v : v === false)) && cannotShow()) return;
    practiceFrom.current = null;
    for (const [kind, v] of steps) {
      if (kind === 'arm') arm(v);
      else setNightState({ invisible: v, armed: null, seq: tap('invisible', v) });
    }
    // The card it opened on was closed by the venue meanwhile: said here, as the practice kept it quiet (follow()).
    if (was?.armed && Array.isArray(view.cards) && !view.cards.includes(was.armed)) note(FOLLOW_SAY.closed(was.armed));
    net.current?.forget('practice');
    net.current?.send({ t: 'practice', on: false });
    update((prev) => ({ ...prev, guideSeen: true }));
    setStack([]);
    setScreen(was?.invisible ? 'quiet' : 'home');
  };
  const endPracticeRef = useRef(endPractice);
  endPracticeRef.current = endPractice;
  // While on the guide, practice is said again each minute, so it never lapses mid-step.
  useEffect(() => {
    if (screen !== 'guide') return undefined;
    const iv = setInterval(() => net.current?.send({ t: 'practice', on: true }), 60_000);
    return () => clearInterval(iv);
  }, [screen]);

  const pickTrack = (t) => {
    if (t === pick) return;
    net.current?.say('pick', { t: 'pick', track: t });
    setNightState({ pick: t });
    update((prev) => store.addEvent(prev, 'pick', 'picked ' + t));
  };
  // Off the wall, with the likes it had. Sent as something done, so that it goes even if the signal is out just now.
  const dropPick = () => {
    net.current?.forget('pick');
    net.current?.send({ t: 'pick', track: '' });
    setNightState({ pick: null });
    setPickText('');
    say(net.current?.live() ? PICKED.gone : PICKED.later);
  };
  const savePick = () => {
    const t = pickText.trim();
    if (!t) return;
    pickTrack(t);
    // Picked for a match (PICK ONE): back to that match, its card left as it was (F1).
    if (pickFor) { setMatchId(pickFor); setPickFor(null); go('match', { replace: true }); return; }
    go('wall');
  };

  // Whom this person blocked tonight, as they saw them, so that a slip can be undone. Kept on this phone alone.
  const keepBlocked = (handle) => {
    const met = view.matches.find((m) => m.id === handle);
    // What came up here about them goes too: nobody should have to read that name again tonight.
    if (met) setRecent((was) => was.filter((x) => !x.text.includes(matchName(met))));
    const seen = [...view.near, ...view.wall, ...view.floor, ...view.teams].find((x) => x.handle === handle);
    // Without a name: nobody should have to read that again tonight.
    const list = (night?.state?.blocked ?? []).filter((x) => x.handle !== handle);
    setNightState({ blocked: [...list, { handle, at: Date.now(), met: !!met, band: met ? '' : seen?.band ?? '' }].slice(-30) });
  };
  // NOT FOR ME: off this phone's own lists, and nobody else is told. The relay is, so that a wave of theirs calls nothing.
  const setPassed = (list) => { setNightState({ passed: list }); net.current?.say('passed', { t: 'passed', list: list.map((x) => x.handle) }); };
  const passRow = (handle) => ({ icon: 'visibility_off', label: PASSED.row, sub: PASSED.sub, fg: '#fff', onTap: () => {
    const seen = [...heard.near, ...heard.wall, ...heard.floor, ...heard.teams].find((x) => x.handle === handle);
    setPassed(passOn(passed, handle, seen?.band, Date.now()));
    setSheet(null);
    did(PASSED.done);
  } });
  const unpass = (handle) => { setPassed((passed ?? []).filter((x) => x.handle !== handle)); did(PASSED.undone); };
  const unblock = (handle) => {
    net.current?.send({ t: 'unblock', handle });
    setNightState({ blocked: (night?.state?.blocked ?? []).filter((x) => x.handle !== handle) });
    did(BLOCKED.undone);
  };
  const block = (handle, done = 'blocked. they can’t see you for the rest of tonight.') => {
    const live = net.current?.live();
    net.current?.send({ t: 'block', handle });
    keepBlocked(handle);
    setSheet(null);
    say(live ? done : REPORT.blockLater);
  };
  // "Not this one" is a block, and a block cannot be taken back tonight: one tap on a match screen is too easy to make by
  // mistake, so it asks first. They are not told either way.
  const notThis = (m) => setSheet({
    title: 'Block them for tonight?', sub: 'you won’t see each other again tonight. they aren’t told.', close: 'Cancel',
    rows: [{ icon: 'block', label: 'Block for tonight', fg: 'var(--stop)', onTap: () => {
      block(m.id, 'okay. you won’t see each other again tonight.'); setStack([]); setScreen('home');
    } }],
  });
  // A few words first, which the venue team sees with the report; none is fine. Where the venue has no team, it says so.
  const team = teamHere(view);
  const report = (handle) => setSheet(team ? {
    title: handle ? 'Report' : 'Report something else', sub: REPORT.goes, close: 'Cancel',
    body: <ReportForm kinds={handle ? KINDS_FOR.about : KINDS_FOR.else} wrote={!!handle && wroteToMe(view, handle)} onSend={(why, kind, quote) => {
      net.current?.send({ t: 'report', handle: handle || null, why, kind, ...(quote ? { quote: true } : {}) });
      setSheet(null);
      say(net.current?.live() ? REPORT.sent : REPORT.later);
    }} />,
  } : { title: REPORT.noTeam, sub: REPORT.noTeamSub, close: 'OK', rows: [] });

  const askSheet = () => setSheet({
    title: ASK.title, sub: ASK.sub, close: 'Cancel',
    body: <AskForm said={{ info: view.info ?? [], waits: waitsNow(view.waits), handed: view.handed ?? [] }} onSend={(why, kind) => { net.current?.send({ t: 'report', handle: null, why, kind }); setSheet(null); say(net.current?.live() ? ASK.sent : REPORT.later); }} />,
  });

  // GET HELP: the team is asked to come to this person. Where the venue has none, it says who to go to instead.
  // One they took back is not shown again while the relay has yet to hear of that.
  const helpOpen = night?.state?.helpOpen ?? null;
  const help = isOver(helpNow(view), helpOpen) ? null : helpNow(view);
  const helpNames = night?.state?.helpNames ?? [];   // what this ask was sent under: a cancel names them, so that it closes no other
  const sendAsk = (m) => { const name = net.current?.send({ t: 'report', help: true, ...m }); if (name) setNightState((s) => ({ helpNames: [...(s.helpNames ?? []), name].slice(-8) })); };
  const goneAsk = useRef(null);   // the ask they have just taken back: what was drawn before the tap may still be about to send it
  const tookBack = useRef(null);   // { tap, doneAt }: the cancel this page has said, and when it was known to have arrived
  // An ask for help is kept here until the relay shows it back, and said again until then. The team is never said to have
  // been asked while it has not: with no signal, or in a full room, this phone says so, and where to go instead.
  const ask = night?.state?.helpAsk ?? null;
  const askTried = useRef(0);
  const askTries = useRef(0);
  const askRefused = useRef(false);   // the relay takes no more from here for now: said, and not tried again
  const askWords = useRef('');   // what they wrote with it: in this page's memory alone, so a reload asks without the words
  const [askTick, setAskTick] = useState(0);
  useEffect(() => {
    if (!helpOpen?.over) return undefined;
    const t = setInterval(() => setAskTick((n) => n + 1), 2000);
    return () => clearInterval(t);
  }, [!!helpOpen?.over]);
  const helpShown = help ?? (ask ? { at: ask.at, low: !!ask.low, unsent: status === 'live' && !askRefused.current && Date.now() - ask.at < ASKING_MS ? 'asking' : askRefused.current ? 'refused' : 'no' } : null);
  const askHelp = (why, kind, low = false) => {
    setSheet(null);
    // To where the line about it stands: whether it was sent, whether anyone is coming, and what to do meanwhile. Asked from
    // the menu it was on no screen they had, once the message had gone. One kept off the screen moves nothing but the menu.
    if (screen === 'menu' || (!low && !HAS_HELP_LINE.has(screen))) { setStack([]); setScreen(invisible ? 'quiet' : 'home'); }
    if (help) { if (why) askWords.current = why; sendAsk({ why, kind, low }); say(net.current?.live() ? (low ? LOW.said : HELP.sent) : low ? LOW.unsent : REPORT.later); return; }
    askTried.current = 0;
    askTries.current = 0;
    askRefused.current = false;
    askWords.current = why;
    setNightState({ helpAsk: { kind: kind ?? null, at: Date.now(), ...(low ? { low: true } : {}) }, helpNames: ask || (helpOpen && !helpOpen.over) ? helpNames : [] });   // one on its way, or with the team, though this page has not seen it yet: a cancel names it too
    if (!net.current?.live()) say(low ? LOW.unsent : HELP.unsent);
  };
  useEffect(() => {
    if (!ask) return undefined;
    if (help) { setNightState((s) => s.helpAsk === ask && { helpAsk: null }); say(help.low ? LOW.said : help.away ? HELP.away : HELP.sent); return undefined; }
    const t = setInterval(() => setAskTick((n) => n + 1), 2000);
    return () => clearInterval(t);
  }, [ask, !!help]);   // eslint-disable-line react-hooks/exhaustive-deps
  // A relay that lost the night while they wait has forgotten them: asked again, as they asked it. Not after 06:00.
  useEffect(() => {
    if (!view.me || !night) return;
    let settled = true;
    if (helpOpen?.over) {
      if (tookBack.current?.tap !== helpOpen.tap) {
        // Said on a page that is gone, and it may have gone with it.
        tookBack.current = { tap: helpOpen.tap };
        net.current?.send({ t: 'helpOver', at: helpOpen.at, but: helpOpen.but ?? [], again: true });
      }
      const waits = !net.current || net.current.pending('helpOver');
      if (!waits) tookBack.current.doneAt ??= Date.now();
      // Once it is there the next view says so. One that still shows the ask, well after that, is right: the team opened it again.
      settled = !waits && (!helpNow(view) || Date.now() - tookBack.current.doneAt > TAKEN_BACK_MS);
    }
    const { open, lost } = heldAsk(view, helpOpen, { settled });
    if (lost) { askTried.current = 0; askTries.current = 0; askRefused.current = false; }
    // Only over what this view was read against: I'M OK NOW tapped as it came in would be undone, and asked again after a restart.
    if (lost && !ask) setNightState((s) => (s.helpOpen ?? null) === helpOpen && !s.helpAsk && { helpOpen: null, helpAsk: lost });
    else if (open !== helpOpen) setNightState((s) => (s.helpOpen ?? null) === helpOpen && { helpOpen: open });
  }, [view, helpOpen?.over && askTick]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { net.current?.needIn(!!ask || !!atHelp.current); }, [!!ask, status]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (status === 'live') askTries.current = Math.min(askTries.current, 1); }, [status]);   // back in reach: soon again
  useEffect(() => {
    if (!ask || help || ask === goneAsk.current || !view.me || !net.current?.live()) return;
    if (!team) { setNightState({ helpAsk: null }); helpSheet(); return; }   // nobody here reads it: said, with who to go to
    if (!ask.again && Date.now() - ask.at > ASK_OLD_MS && !askTried.current) {
      // The signal was away for long: they may be fine by now, so it is asked and not sent.
      setNightState({ helpAsk: null });
      if (ask.low) say(LOW.old, { label: LOW.oldGo, onTap: helpSheet }); else note(HELP.old, { label: HELP.outHelp, onTap: helpSheet });
      return;
    }
    if (askRefused.current || (askTries.current && Date.now() - askTried.current < (ASK_AGAIN_MS[askTries.current - 1] ?? ASK_AGAIN_MS.at(-1)))) return;
    askTried.current = Date.now();
    askTries.current += 1;
    sendAsk({ why: askWords.current, ...(ask.kind ? { kind: ask.kind } : {}), ...(ask.low ? { low: true } : {}) });
  });
  const helpSheet = () => setSheet(team ? {
    title: HELP.title, sub: HELP.sub, close: 'Cancel',
    body: <HelpForm again={!!help} low={help ? !!help.low : s.helpLow} onSend={askHelp} />,
  } : { title: REPORT.noTeam, sub: REPORT.noTeamSub, close: 'OK', rows: [] });
  const helpOver = () => {
    goneAsk.current = ask;
    if (ask) setNightState({ helpAsk: null });
    const old = helpOpen;   // one with the team that this page has not been shown yet, or one taken back that the relay may not have heard is over
    if (ask && !help && !askTried.current && !helpNames.length && (!old || old.over)) { say(ask.low ? LOW.okay : HELP.notAsked); return; }   // the team never heard of it
    const tap = Date.now(), at = help?.at ?? old?.seen ?? old?.at, but = [...(old?.but ?? []), ...helpNames].slice(-8);
    setNightState({ helpOpen: { id: help?.id, at, but, tap, over: true }, helpNames: [] });
    tookBack.current = { tap };
    net.current?.send({ t: 'helpOver', at, but });
    did(helpShown?.low ? LOW.okay : HELP.okSaid);
  };
  // Out of a meeting that feels wrong, in one tap: blocked, hidden, and the team one more tap away.
  const wantOut = (handle) => {
    net.current?.send({ t: 'block', handle });
    keepBlocked(handle);
    notNow();
    say(net.current?.live() ? HELP.outDone : REPORT.blockLater, team ? { label: HELP.outHelp, onTap: helpSheet } : null);
  };
  const reportsSeen = useRef(null);
  useEffect(() => { reportsSeen.current = null; }, [night?.me]);
  useEffect(() => {
    if (!view.me) return;
    const first = !reportsSeen.current;
    reportsSeen.current ??= new Map();
    const news = reportNews(view, reportsSeen.current, first);
    if (!news) return;
    speakOut(HELP.news[news], { urgent: true });
    say(HELP.news[news], news === 'coming' ? null : { label: 'SEE IT', onTap: () => go('reports') });
    buzz(['coming', 'off', 'reply'].includes(news) ? 'help' : 'news', { urgent: true });
  }, [view]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Before anything else asks something of them.
  useEffect(() => {
    if (!atHelp.current || !inRoom || !view.me || ONBOARDING.has(screen)) return;
    atHelp.current = '';
    update((prev) => ({ ...prev, startSeen: true }));
    helpSheet();
  }, [screen, inRoom, !!view.me]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Four ways to begin, once, the first time this person gets to Home with nothing on.
  useEffect(() => {
    if (screen !== 'home' || s.startSeen || !inRoom || !view.me || sheet) return;
    update((prev) => ({ ...prev, startSeen: true }));
    if (!view.me.armed && !view.me.invisible) setScreen('start');
  }, [screen, s.startSeen, inRoom, !!view.me, !!sheet]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Linked with a friend: said once on both phones, as it happens.
  const duoWas = useRef(undefined);
  const duoNow = view.me ? view.me.duo?.with ?? null : undefined;
  useEffect(() => {
    if (duoNow === undefined) { duoWas.current = undefined; return; }
    if (duoWas.current === null && duoNow !== null) { note(DUO.linked(duoNow || DUO.someone)); buzz('friend'); }
    duoWas.current = duoNow;
  }, [duoNow]);   // eslint-disable-line react-hooks/exhaustive-deps

  // A word from that friend: said over any screen, with the answer one tap away. A reload says nothing twice.
  const wordSeen = useRef(undefined);
  const wordNow = view.me ? view.me.duo?.word?.at ?? 0 : undefined;
  useEffect(() => {
    if (wordNow === undefined) { wordSeen.current = undefined; return; }
    if (wordSeen.current !== undefined && wordNow > wordSeen.current) {
      const { word } = view.me.duo.word;
      const friend = view.me.duo.with || DUO.someone;
      note(DUO.heard[word](friend), word === 'ok?' ? { label: DUO.say.good, onTap: () => net.current?.send({ t: 'duo', do: 'word', word: 'good' }) }
        : word === 'come' ? { label: 'SEE IT', onTap: () => go('duo') } : null);
      buzz('friend', { urgent: word !== 'good' });
    }
    wordSeen.current = wordNow;
  }, [wordNow]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Standing at the spot alone for long: said once a meeting, since the phone may be in a pocket.
  const waitSaid = useRef(new Set());
  const waitingAt = view.matches.find((m) => waitedAlone(m, view.matches, now.getTime()) && !waitSaid.current.has((m.group ?? m.id) + '@' + m.iAmThere));
  useEffect(() => {
    if (!waitingAt) return;
    waitSaid.current.add((waitingAt.group ?? waitingAt.id) + '@' + waitingAt.iAmThere);
    note(PLAN.waited(waitedAlone(waitingAt, view.matches)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(waitingAt.id); go('mate'); } });
    buzz('news');
  }, [waitingAt?.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // A YOU OK? with no answer for five minutes: said once, so that nobody goes on taking silence for a yes.
  const friendSilent = friendQuiet(view.me?.duo, now.getTime());
  useEffect(() => {
    if (!friendSilent || Date.now() - friendSilent > 10 * 60_000) return;   // not again on a page opened much later
    note(DUO.quiet(view.me.duo.with || DUO.someone), { label: 'SEE IT', onTap: () => go('duo') });
    buzz('friend', { urgent: true });
  }, [friendSilent]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The spot the two of you picked for losing each other was closed by the venue: said, since you may count on it.
  const pointWas = useRef('');
  const pointNow = view.me?.duo?.point ?? '';
  useEffect(() => {
    const before = pointWas.current;
    pointWas.current = pointNow;
    if (!before || pointNow || view.me?.duo?.with === undefined || (view.spots ?? []).includes(before)) return;
    note(DUO.pointShut, { label: 'SEE IT', onTap: () => go('duo') });
    buzz('friend');
  }, [pointNow]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The card on for a while only: the relay keeps the time, so it ends with the phone pocketed or shut.
  const showFor = (mins) => { if (!cannotShow()) net.current?.send({ t: 'showFor', mins }); };
  // How the people you met will know you: kept with tonight, so a phone that comes back says it again.
  // What helps this person when they meet: tonight's, said again at each join, and shown to nobody before a match.
  const saveWays = (list) => {
    setNightState({ ways: list });
    net.current?.say('ways', { t: 'ways', list });
  };
  const savePronoun = (is) => { update((prev) => ({ ...prev, pronoun: is })); net.current?.say('pronoun', { t: 'pronoun', is }); };
  const saveTongues = (list) => { update((prev) => ({ ...prev, tongues: list })); net.current?.say('tongues', { t: 'tongues', list }); };
  const saveLook = (text) => {
    setNightState({ look: text || null });
    net.current?.say('look', { t: 'look', text });
    did(text ? LOOK.saved : LOOK.gone);
  };
  const about = {
    look: view.me?.look ?? '', onLook: inRoom ? saveLook : null, pronoun: s.pronoun, onPronoun: savePronoun,
    tongues: s.tongues, onTongues: saveTongues, ways: night?.state?.ways ?? [], onWays: inRoom ? saveWays : null,
  };
  // HOW I LIKE TO MEET: each is kept on this phone (`key`) and told to the relay under the same name.
  const meetRows = [
    ['two', 'justTwo'], ['between', 'between', !hasTimes(show)], ['staffed', 'staffed', !view.staffedSpots?.length],
    ['quieter', 'quieter', !view.quieterSpots?.length], ['steps', 'stepFree', !view.easySpots?.length],
  ].map(([id, key, none]) => ({
    id, on: !!s[key], none: !!inRoom && !!none,
    onFlip: (on) => { update((prev) => ({ ...prev, [key]: on })); net.current?.say(key, { t: key, on }); },
  }));
  const plansSeen = useRef(null);
  useEffect(() => { plansSeen.current = null; }, [night?.me]);
  useEffect(() => {
    if (!view.me) return;
    const first = !plansSeen.current;
    plansSeen.current ??= new Map();
    const news = planNews(view.matches, plansSeen.current, first);
    if (!news) return;
    const m = news.match;
    if (news.kind === 'asked') note(PLAN.news.asked(m.move.by || matchName(m)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(m.id); go('mate'); } });
    else if (news.kind === 'there') note(PLAN.news.there(matchName(m), spotShort(m.spot)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(m.id); go('mate'); } });
    else if (news.kind === 'coming') note(PLAN.news.coming(matchName(m)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(m.id); go('mate'); } });
    else if (news.kind === 'moved' && (m.movedBy === 'again' || m.movedBy === 'you')) {
      note(m.movedBy === 'you' ? MEET.back : MEET.theyLook(matchName(m)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(m.id); go('mate'); } });
    } else note(news.kind === 'moved' && m.movedBy === 'venue' ? PLAN.news.venue(spotShort(m.spot)) : news.kind === 'moved' ? PLAN.news.moved(whenSaid(m.meetAt), spotShort(m.spot)) : PLAN.news.stayed);
    buzz('news');
  }, [view]);   // eslint-disable-line react-hooks/exhaustive-deps

  // A meeting set for later that is due; and, a while after one was found, whether all is well.
  useEffect(() => {
    if (!view.me) return;
    const at = now.getTime();
    const due = dueMeeting(view.matches, night?.state?.dueSaid ?? [], at);
    if (due) {
      setNightState({ dueSaid: [...(night?.state?.dueSaid ?? []), dueKey(due)] });
      note(CHECKIN.due(matchName(due), spotShort(due.spot)), { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(due.id); go('mate'); } });
      buzz('due');
      return;
    }
    const lapsed = lapsedMeeting(view.matches, night?.state?.lapsedSaid ?? [], at, meetingOn);
    if (lapsed && !view.me.invisible) {
      setNightState({ lapsedSaid: [...(night?.state?.lapsedSaid ?? []), dueKey(lapsed)] });
      note(MEET.out, { label: 'SEE IT', fg: 'var(--hi)', onTap: () => { setMatchId(lapsed.id); go('mate'); } });
      buzz('news');
      return;
    }
    if (!s.looks.checkIn || sheet || view.me.invisible) return;
    const m = checkMeeting(view.matches, night?.state?.checked ?? [], at);
    if (!m) return;
    setNightState({ checked: [...(night?.state?.checked ?? []), m.group ?? m.id] });
    buzz('news');
    setSheet({
      title: CHECKIN.title(matchName(m)), sub: CHECKIN.sub, close: 'Close',
      rows: [
        { icon: 'favorite', label: CHECKIN.good, sub: CHECKIN.goodSub, fg: 'var(--ok)', onTap: () => setSheet(null) },
        { icon: 'waving_hand', label: CHECKIN.finish, sub: CHECKIN.finishSub, fg: '#fff', onTap: () => { setSheet(null); sayFinish(m, 'ask'); } },
        { icon: 'logout', label: HELP.out, sub: HELP.outSub, fg: 'var(--stop)', onTap: () => { setSheet(null); wantOut(m.id); } },
        { icon: 'report', label: HELP.row, sub: team ? HELP.rowSub : REPORT.noTeamSub, fg: 'var(--stop)', onTap: helpSheet },
      ],
    });
  }, [now, view.matches, !!sheet]);   // eslint-disable-line react-hooks/exhaustive-deps

  // A quiet set called by the venue: said as it starts, and nothing when it ends.
  // The time they set to leave by has come: worked out here, so that it is said with no signal as well.
  const goAt = night?.state?.goBy ?? 0;
  useEffect(() => {
    if (!goAt) return undefined;
    const tell = () => { note(GOBY.now); buzz('loud', { urgent: true }); setNightState({ goBy: null }); };
    const wait = goAt - Date.now();
    if (wait <= 0) { if (wait > -15 * 60_000) tell(); else setNightState({ goBy: null }); return undefined; }
    const t = setTimeout(tell, wait);
    return () => clearTimeout(t);
  }, [goAt]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pausedWas = useRef(null);   // null until the first view: a page opened while it is paused says so itself
  useEffect(() => {
    if (!view.me) return;
    if (view.paused && pausedWas.current === false) { note(PAUSED.title); buzz('loud', { urgent: true }); }
    if (!view.paused && pausedWas.current) { note(PAUSED.on); buzz('news'); }
    pausedWas.current = !!view.paused;
  }, [!!view.me, !!view.paused]);   // eslint-disable-line react-hooks/exhaustive-deps
  const quietWas = useRef(null);
  useEffect(() => {
    if (!view.me) return;
    if (quietWas.current === false && view.quietSet) note(QUIET_SET.said);
    quietWas.current = !!view.quietSet;
  }, [!!view.me, !!view.quietSet]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The break, for someone with nothing on; and the headline, five minutes before it.
  useEffect(() => {
    if (!s.looks.nudge || !view.me || sheet) return;
    const said = night?.state?.nudged ?? [];
    const nudge = nudgeNow({ show, date: now, said, idle: !armed && !invisible && !view.matches.some((m) => meetingOn(m)) });
    if (!nudge) return;
    setNightState({ nudged: [...said, nudge] });
    note(NUDGE[nudge], nudge === 'break' && screen !== 'home' ? { label: NUDGE.breakDo, onTap: () => go('home') } : null);
    if (!invisible) buzz('news');
  }, [now, !!view.me, !!sheet]);   // eslint-disable-line react-hooks/exhaustive-deps

  // A card on, and no wristband to carry it: notifications are offered once, for when the phone goes in a pocket.
  useEffect(() => {
    if (!armed || paired || s.tellOffered || !view.me || tell.state !== 'off') return undefined;
    const t = setTimeout(() => {
      update((prev) => ({ ...prev, tellOffered: true }));
      say(TELL.offer, { label: TELL.offerDo, onTap: tell.flip });
    }, 4000);
    return () => clearTimeout(t);
  }, [armed, paired, !!view.me, tell.state]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The show is over: once, to whoever was here for it. How to get home, the night to keep, and the way out.
  useEffect(() => {
    if (screen !== 'home' || phase !== 'AFTER' || !hasTimes(show) || !view.me || sheet || night?.state?.goodnight) return;
    const came = night?.events?.find((e) => e.kind === 'arrived')?.at;
    setNightState({ goodnight: true });
    if (!came || phaseOf(show, new Date(came)) === 'AFTER') return;
    setSheet({
      title: GOODNIGHT.title, sub: GOODNIGHT.sub, close: GOODNIGHT.stay, body: homeLine,
      rows: [
        { icon: 'favorite', label: GOODNIGHT.tonight, sub: GOODNIGHT.tonightSub, fg: 'var(--hi)', onTap: () => { setSheet(null); go('tonight'); } },
        { icon: 'photo_camera', label: NIGHT.save, sub: NIGHT.sub, fg: '#fff', onTap: () => { setSheet(null); saveNight(); } },
        ...(team ? [{ icon: 'shield', label: LEAVE.walk, sub: LEAVE.walkSub, fg: '#fff', onTap: walkMe }] : []),
        { icon: 'logout', label: LEAVE.row, sub: LEAVE.sub, fg: 'var(--stop)', onTap: leftVenue },
      ],
    });
  }, [screen, phase, !!view.me, !!sheet]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The meeting, while it can still be called off alone: agreed on, and not yet found by both.
  const cantYet = (id) => view.matches.find((m) => m.id === id && !m.finishedAt && !m.foundAt);
  const personSheet = (handle, title, met = false) => setSheet({
    title, sub: 'they are never told either way.', close: 'Cancel',
    rows: [
      ...(met && cantYet(handle) ? [{ icon: 'waving_hand', label: FINISH.cant, sub: FINISH.cantSub, fg: '#fff',
        onTap: () => { setSheet(null); sayFinish(cantYet(handle), 'cant'); did(FINISH.cantSaid); } }] : []),
      ...(met ? [{ icon: 'logout', label: HELP.out, sub: HELP.outSub, fg: 'var(--stop)', onTap: () => wantOut(handle) }] : []),
      ...(met ? [] : [passRow(handle)]),
      { icon: 'block', label: 'Block', sub: BLOCKED.how, fg: 'var(--stop)', onTap: () => block(handle) },
      { icon: 'flag', label: 'Report', sub: team ? REPORT.goes : REPORT.noTeamSub, fg: 'var(--stop)', onTap: () => report(handle) },
    ],
  });

  // A made room's card: fill what is empty, or say a field is wrong (venue cards spec §2.3).
  const wrongSheet = () => setSheet({
    title: WHERE.wrongHere, sub: 'which part? if someone else here says so too, it clears.', close: 'Cancel',
    rows: ['venue', 'act', ...TIMES].filter((k) => show?.[k]).map((k) => ({
      icon: 'flag', label: k === 'venue' ? 'the venue: ' + show.venue : k === 'act' ? 'the act: ' + show.act : TIME_NAMES[k] + ' ' + show[k],
      fg: 'var(--stop)', onTap: () => { net.current?.send({ t: 'wrong', field: k }); setSheet(null); say(WHERE.wrongSaid); },
    })),
  });
  const cardSheet = () => setSheet({
    title: show?.venue || 'This venue', sub: 'made by people here tonight. the first to say each thing has it.', close: 'Cancel',
    body: ['act', ...TIMES].some((k) => !show?.[k])
      ? <CardForm show={show} onSave={(fields) => { net.current?.send({ t: 'fill', ...fields }); setSheet(null); }} />
      : null,
    rows: [{ icon: 'flag', label: WHERE.wrongHere, sub: 'two people saying so clears it.', fg: 'var(--stop)', onTap: wrongSheet }],
  });

  // Wrong room: on joining and each time the app comes back, with location granted and the room's place known,
  // more than 500 m away asks once; I'M HERE stops it for this room tonight (spec §2.4).
  const [away, setAway] = useState(null);
  const hereOk = night?.state?.hereOk;
  const checkHere = useCallback(async () => {
    if (!inRoom || !show || hereOk === show.room || !(await locationGranted())) { setAway(null); return; }
    const p = await locate();
    if (p) setHere({ ...p, at: Date.now() });
    setAway(p ? wrongRoom(p, show) : null);
  }, [inRoom, show, hereOk]);
  const checkRef = useRef(checkHere);
  checkRef.current = checkHere;
  useEffect(() => { checkRef.current(); }, [inRoom, show?.room, show?.lat, hereOk]);
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') checkRef.current(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const howSheet = () => setSheet({
    title: 'How this works', sub: 'four promises. they hold all night.', close: 'Got it',
    rows: [
      ...PROMISES.map((p) => ({ icon: p.icon, label: p.main, sub: p.sub, fg: '#fff', onTap: () => {} })),
      { icon: 'queue_music', label: HOW.cards, fg: '#fff', onTap: () => {} },
      { icon: 'favorite', label: HOW.both, fg: '#fff', onTap: () => {} },
      { icon: 'watch', label: 'Hold the face button on your wristband to go invisible. Hold its side button to come back.', fg: '#fff', onTap: () => {} },
      { icon: 'touch_app', label: 'Press the side button to see your card, and again to change it. Your phone follows.', fg: '#fff', onTap: () => {} },
      { icon: 'waving_hand', label: WAVES_HOW, fg: '#fff', onTap: () => {} },
      { icon: 'watch', label: BAND_OFF.how, fg: '#fff', onTap: () => {} },
      { icon: 'graphic_eq', label: BEAT_HOW, fg: '#fff', onTap: () => {} },
      { icon: 'touch_app', label: GUIDE.page.how, fg: '#fff', onTap: () => { setSheet(null); go('band-guide'); } },
    ],
  });

  // The menu: everything that is not a card. What each row needs to be there decides whether it is.
  const to = (screen_) => () => go(screen_);
  const installSheet = () => (installWay() === 'ask'
    ? askInstall().then((yes) => { if (yes) say(INSTALL.done); }).catch(() => {})
    : setSheet({ title: INSTALL.title, sub: INSTALL.howSub, close: 'OK', body: <p className="small" style={{ margin: 0 }}>{INSTALL.fresh}</p>, rows: [] }));
  const menuGroups = () => [
    { id: 'tonight', rows: [
      { icon: 'touch_app', label: START.again, sub: START.againSub, onTap: to('start') },
      { icon: 'favorite', label: DUO.title, sub: DUO.sub, onTap: to('duo') },
      { icon: 'groups', label: INVITE.title, sub: INVITE.sub, onTap: to('invite') },
      { icon: 'graphic_eq', label: BIG.title, sub: BIG.sub, onTap: to('words') },
      recent.length && { icon: 'history', label: RECENT.title, sub: RECENT.sub, onTap: to('recent') },
      hasTimes(show) && { icon: 'queue_music', label: BY_CLOCK.title, sub: BY_CLOCK.sub, onTap: timesSheet },
      { icon: 'logout', label: GOBY.title, sub: night?.state?.goBy > Date.now() ? GOBY.stands(hhmm(night.state.goBy)) : GOBY.sub, onTap: goBySheet },
    ].filter(Boolean) },
    { id: 'venue', rows: [
      (info.length || earlier.length || waits.length || handed.length) && { icon: 'search', label: INFO.title, sub: INFO.sub, onTap: infoSheet },
      team && { icon: 'badge', label: ASK.title, sub: ASK.menu, onTap: askSheet },
      (view.reported?.length || night?.state?.blocked?.length || passed?.length) && { icon: 'flag', label: REPORTS.title, sub: REPORTS.sub, onTap: to('reports') },
      team && { icon: 'report', label: MENU.other, sub: MENU.otherSub, onTap: () => report(null) },
    ].filter(Boolean) },
    { id: 'you', rows: [
      { icon: 'visibility_lock', label: SEEN.title, sub: SEEN.sub, onTap: to('seen') },
      { icon: 'badge', label: ABOUT.title, sub: ABOUT.sub, onTap: to('about') },
      { icon: 'groups', label: MEETING.title, sub: MEETING.menu, onTap: to('howmeet') },
      { icon: 'tune', label: SETTINGS.title, sub: MENU.settings, onTap: to('settings') },
      installWay() && { icon: 'smartphone', label: INSTALL.title, sub: INSTALL.sub, onTap: installSheet },
      { icon: 'watch', label: GUIDE.page.how, onTap: to('band-guide') },
      { icon: 'location_off', label: MENU.how, sub: MENU.howSub, onTap: howSheet },
    ].filter(Boolean) },
  ];

  const unpair = () => {
    net.current?.send({ t: 'unpair' });
    net.current?.forget('pair');
    setNightState({ wristband: null, bandSecret: null });
    setSheet(null);
    say('unpaired. your phone is your light again.');
  };

  // What this person put up, taken down by the team: this phone lets go of it too, or the next join would put it back.
  const wipedAt = view.me?.wiped ?? 0;
  useEffect(() => {
    if (!wipedAt || night?.state?.wipedSeen === wipedAt) return;
    setNightState({ wipedSeen: wipedAt, pick: null, look: null });
    net.current?.forget('pick');
    net.current?.forget('look');
    // Taken down while this phone was out of reach, both have just been said again by its join: taken back here.
    if (night?.state?.pick) net.current?.send({ t: 'pick', track: '' });
    if (night?.state?.look) net.current?.send({ t: 'look', text: '' });
    note(WIPED);
  }, [wipedAt]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The venue asks for its wristbands: said once an ask, and kept on Home until this one is unpaired.
  const backAt = view.me?.wristband?.back?.at ?? 0;
  useEffect(() => {
    if (!backAt || night?.state?.backSeen === backAt) return;
    setNightState({ backSeen: backAt });
    note(BACK.said);
    buzz('news');
  }, [backAt]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The wristband has not been heard from for two minutes: said once each time, in case it is not on the wrist any more.
  const bandLost = !!bandShown?.offline && inRoom;
  useEffect(() => { if (bandLost) { note(BAND_OFF.lost); buzz('news'); } }, [bandLost]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Its battery is running down: said once for each wristband, while it can still be swapped.
  const bandLow = view.me?.wristband?.live && (view.me.wristband.battery ?? 100) <= LOW_AT ? night?.state?.wristband || 'on' : '';
  useEffect(() => {
    if (!bandLow || night?.state?.bandLow === bandLow) return;
    setNightState({ bandLow });
    note(BAND_OFF.low(view.me.wristband.battery));
    buzz('news');
  }, [bandLow]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Everything gone from this phone: out of the room first, so nobody goes on seeing someone who has deleted themselves.
  const eraseAll = async () => {
    setSheet(null);
    if (net.current?.live()) net.current.send({ t: 'leave' });
    // Long enough for the leave to be on its way, and no longer than a push service that does not answer deserves.
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await Promise.all([wait(500), Promise.race([tell.end(), wait(1500)])]);
    store.erase();
    location.replace('/');
  };
  const eraseSheet = () => setSheet({
    title: KEEPS.sure, sub: KEEPS.sureSub, close: 'Cancel',
    rows: [{ icon: 'close', label: KEEPS.yes, sub: KEEPS.allSub, fg: 'var(--stop)', onTap: eraseAll }],
  });

  const dimBand = (on) => { update((prev) => ({ ...prev, bandDim: on })); net.current?.say('dimmer', { t: 'dimmer', on }); };

  // The wristband's sound: the person's own, kept across nights; the relay carries it to their band.
  const flipSound = () => {
    const on = !s.bandSound;
    update((prev) => ({ ...prev, bandSound: on }));
    setSheet(null);
    say(on ? SOUND_SAY.on : SOUND_SAY.off);
  };

  // Its beat, the same way: whether a lit card pulses on the beat, and so whether the band may listen.
  const flipBeat = () => {
    const on = !s.bandBeat;
    update((prev) => ({ ...prev, bandBeat: on }));
    net.current?.say('beat', { t: 'beat', on });
    setSheet(null);
    say(on ? BEAT_SAY.on : BEAT_SAY.off);
  };

  const bandSheet = () => setSheet({
    title: 'Your wristband', sub: bandLine(bandShown), close: 'Done',
    rows: [
      { icon: 'watch', label: GUIDE.page.open, sub: GUIDE.page.sub, fg: '#fff', onTap: () => { setSheet(null); go('band-guide'); } },
      ...(bandShown?.offline ? [{ icon: 'link', label: 'PAIR AGAIN', sub: 'it has been away a while. show its letters and pair it again.', fg: '#fff',
        onTap: () => { unpair(); go('pair'); } }] : []),
      ...(bandShown?.off ? [] : [{ icon: 'flashlight_on', label: 'TEST THE LIGHT', sub: 'it flashes white for two seconds, and chirps unless its sound is off or it is in NOT NOW.', fg: '#fff',
        onTap: () => { net.current?.send({ t: 'testLight' }); setSheet(null); say('watch your wrist.'); } }]),
      { ...soundRow(s.bandSound), fg: '#fff', onTap: flipSound },
      { ...beatRow(s.bandBeat), fg: '#fff', onTap: flipBeat },
      { icon: 'link_off', label: 'UNPAIR', sub: 'it forgets you, and shows new letters.', fg: 'var(--stop)', onTap: unpair },
    ],
  });

  // A kept person as a card for the phone's own contacts, made here and sent nowhere.
  const saveContact = (k) => saveCard(k).then((how) => {
    if (how === 'saved') say('saved as a contact card. open it to add them.');
  }).catch(() => say("couldn't make the card. their contact is still here."));
  // Tonight as a picture: this person's own night, and nobody they met.
  const saveNight = () => drawNight(nightSaid(night, pick)).then((blob) => handOver(blob, 'on-the-beat-' + store.tonightKey() + '.png', 'image/png')).then((how) => {
    if (how === 'saved') say(NIGHT.saved);
  }).catch(() => say(NIGHT.failed));
  // The time and place of a meeting, for a friend who is not here: the words go through this phone's own share sheet, to
  // whoever they pick there. The relay is told nothing, and the person they are meeting is not named.
  const tellFriend = (m) => {
    const at = m.meetAt > Date.now() ? hhmm(m.meetAt) : null;
    const [venue, spot] = [show?.venue || FRIEND.venue, spotShort(m.spot)];
    shareWords({ text: tr(at ? FRIEND.at(venue, spot, at) : FRIEND.now(venue, spot)) }).then((how) => {
      if (how === 'copied') say(FRIEND.copied); else if (how === 'failed') say(FRIEND.failed);
    });
  };
  const tonightCard = (m) => ({ name: m.name, contact: m.contact, venue: show?.venue || '', night: store.tonightKey() });

  const keep = (m, on) => {
    if (on && !s.contact) {
      setSheet({
        title: 'How should they reach you?', sub: 'only shared if you both keep. nothing is sent otherwise.', close: 'Not now',
        body: <ContactForm onSave={(contact) => {
          update((prev) => ({ ...prev, contact }));
          net.current?.say('profile', { t: 'profile', name: s.name, contact });
          net.current?.send({ t: 'keep', match: m.id, on: true });
          setSheet(null);
          // Not "if they keep it too": they may have kept it first, and then both already see it.
          say('kept on your side.');
        }} />,
      });
      return;
    }
    net.current?.send({ t: 'keep', match: m.id, on });
  };

  // WE FOUND EACH OTHER: the same as the side hold on the wrist, counted once both say it. Queued offline.
  const sayFound = (m) => {
    net.current?.send({ t: 'found', match: m.id });
    if (status !== 'live') say("Saved. It'll sync when you're out.");
  };

  const sendClip = async (blob, type) => {
    const photo = type === 'image/jpeg';
    if (blob.size > (photo ? PHOTO_MAX : 1_150_000)) { say(photo ? 'that photo is too big to send. try another.' : 'that one is too big to send. try again, a little stiller.'); return; }
    const data = await toBase64(blob);
    const out = net.current?.live();
    net.current?.send({ t: 'clip', mime: type, data, to: backTo || undefined });
    say(out ? CLIP.going : CLIP.later);   // "sent" is said once it is there
    setBackTo(null);
    go('floor', { replace: true });
  };

  const keepClip = (blob, type) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'on-the-beat-' + Date.now() + (type === 'image/jpeg' ? '.jpg' : type.includes('mp4') ? '.mp4' : '.webm');
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say('kept on this phone. nobody else sees it.');
    go('home', { replace: true });
  };

  const unclipSheet = () => setSheet({
    title: UNCLIP.title, sub: UNCLIP.sub, close: 'Cancel',
    rows: [{ icon: 'cancel', label: UNCLIP.yes, fg: 'var(--stop)',
      onTap: () => { net.current?.send({ t: 'unclip' }); setSheet(null); say(net.current?.live() ? UNCLIP.done : UNCLIP.later); } }],
  });
  const tileSheet = (c) => setSheet({
    title: c.toYou ? whoIs(c) + ' danced back to you' : whoIs(c),
    sub: 'dance back and they see yours. no names either way.', close: 'Cancel',
    rows: [
      { icon: 'sensors', label: 'DANCE BACK', sub: 'five seconds or a pose, straight back to them.', fg: 'var(--dance)',
        onTap: () => { setBackTo(c.handle); setSheet(null); go('camera'); } },
      passRow(c.handle),
      { icon: 'block', label: 'Block', sub: BLOCKED.how, fg: 'var(--stop)', onTap: () => block(c.handle, 'blocked.') },
      { icon: 'flag', label: 'Report', sub: team ? REPORT.goes : REPORT.noTeamSub, fg: 'var(--stop)', onTap: () => report(c.handle) },
    ],
  });

  // "I've left" is carried until the relay answers (§2): the room line stays open, and the leave is re-said.
  const leftVenue = () => {
    const key = store.tonightKey();
    update((prev) => (prev.nights[key] ? { ...prev, nights: { ...prev.nights, [key]: { ...prev.nights[key], leaving: true } } } : prev));
    net.current?.say('leave', { t: 'leave' });
    setStack([]);
    setSheet(null);
    setScreen('leaving');
  };

  // GOOD TO KNOW: what the venue's staff wrote for whoever looks. Nothing written, nothing offered.
  const info = view.info ?? [];
  const handed = view.handed ?? [];
  const waits = waitsNow(view.waits, now.getTime());
  const earlier = view.earlier ?? [];   // notices another has taken the place of
  const timesSheet = () => setSheet({
    title: BY_CLOCK.title, sub: view.times ? BY_CLOCK.moved : BY_CLOCK.sub, close: 'Close',
    body: (
      <ol className="bytime">
        {tonightList({ show, moved: view.times, matches: view.matches, until: view.me?.until, goBy: night?.state?.goBy }).map((r) => (
          <li key={r.kind + r.at + (r.match?.id ?? '')} className={r.past ? 'past' : undefined}>
            <span className="tnum">{r.clock}</span>
            <span className="body">{r.kind === 'show' ? r.name : r.kind === 'meet' ? BY_CLOCK.meet(matchName(r.match), spotShort(r.match.spot)) : r.kind === 'go' ? GOBY.row : BY_CLOCK.card}</span>
          </li>
        ))}
      </ol>
    ),
  });
  const goBySheet = () => setSheet({
    title: GOBY.title, sub: GOBY.how, close: 'Close',
    body: <GoBy at={night?.state?.goBy > Date.now() ? night.state.goBy : null} onSet={(at) => {
      setNightState({ goBy: at });
      net.current?.say('goBy', { t: 'goBy', at });
      setSheet(null);
      say(at ? GOBY.said(hhmm(at)) : GOBY.gone);
    }} />,
  });
  const infoSheet = () => setSheet({
    title: INFO.title, sub: INFO.sub, close: 'Close',
    body: (
      <dl className="info">
        {waits.length ? (
          <div><dt className="micro">{WAITS.title}</dt>
            {waits.map((x) => <dd key={x.place} className="body"><span>{WAIT_PLACES[x.place]}</span>: <strong>{WAIT_LEVELS[x.level]}</strong> <span className="small tnum">{WAITS.at(hhmm(x.at))}</span></dd>)}</div>
        ) : null}
        {info.map((x) => <div key={x.topic}><dt className="micro">{INFO_TOPICS[x.topic]}</dt><dd className="body" translate="no">{x.text}</dd></div>)}
        {handed.length ? (
          <div><dt className="micro">{HANDED.title}</dt>
            {[...handed].reverse().map((x) => <dd key={x.id} className="body"><span className="small tnum">{hhmm(x.at)}</span> <span translate="no">{x.text}</span></dd>)}
            <dd className="small">{HANDED.how}</dd></div>
        ) : null}
        {earlier.length ? (
          <div><dt className="micro">{EARLIER}</dt>
            {[...earlier].reverse().map((n) => <dd key={n.at} className="body"><span className="small tnum">{hhmm(n.at)}</span> <span translate={isReady(noticeText(n)) ? undefined : 'no'}>{noticeText(n)}</span></dd>)}</div>
        ) : null}
      </dl>
    ),
    rows: team ? [{ icon: 'search', label: ASK.title, sub: ASK.menu, fg: '#fff', onTap: askSheet }] : undefined,
  });
  const wayHome = info.find((x) => x.topic === 'home');
  const homeLine = wayHome ? <dl className="info"><div><dt className="micro">{INFO_TOPICS.home}</dt><dd className="body" translate="no">{wayHome.text}</dd></div></dl> : undefined;
  const walkMe = () => askHelp('', 'door');
  const leaveSheet = () => setSheet({
    title: LEAVE.title, sub: view.matches.some((m) => !m.finishedAt && !m.foundAt) ? LEAVE.meeting : LEAVE.sub, close: 'Cancel',
    body: homeLine,
    rows: [...(team ? [{ icon: 'shield', label: LEAVE.walk, sub: LEAVE.walkSub, fg: '#fff', onTap: walkMe }] : []), { icon: 'logout', label: LEAVE.row, fg: 'var(--stop)', onTap: leftVenue }],
  });

  const quietBlock = () => setSheet({
    title: 'Block someone', close: 'Cancel',
    sub: view.matches.length ? BLOCKED.how : 'nobody you’ve met tonight. you can block anyone from their card, any time.',
    rows: view.matches.map((m) => ({ icon: 'block', label: matchName(m), fg: 'var(--stop)', onTap: () => block(m.id) })),
  });

  const quietReport = () => (!team ? report(null) : setSheet({
    title: 'Report something', sub: REPORT.goes, close: 'Cancel',
    rows: [
      ...reportable(view, night?.matches).map((m) => ({ icon: 'flag', label: matchName(m), fg: 'var(--stop)', onTap: () => report(m.id) })),
      { icon: 'report', label: 'Something else', sub: 'not about anyone here — something the team should know.', fg: 'var(--stop)', onTap: () => report(null) },
    ],
  }));

  // Ask once a night, when the battery that matters is low: once paired, the wristband's, wherever the phone is (a card can be armed from the wrist); otherwise the phone's, on the beacon.
  useEffect(() => {
    if (night?.state?.batteryAsked) return;
    if (paired) {
      // Paired, the battery that matters is the one on the wrist.
      const level = view.me?.wristband?.battery;
      if (level === null || level === undefined || level > 15) return;
      setNightState({ batteryAsked: true });
      setSheet({
        title: 'Your wristband is at ' + level + '%.', sub: 'It will dim itself to make the rest last.', close: 'Keep going',
        rows: [
          { icon: 'brightness_low', label: 'DIM IT', sub: 'half brightness — still readable across a dark room.', fg: '#fff',
            onTap: () => { setSheet(null); dimBand(true); say('dimmed. still bright enough to read across the room.'); } },
          { icon: 'smartphone', label: 'USE MY PHONE INSTEAD', sub: 'the phone is the light for the rest of the night.', fg: '#fff', onTap: unpair },
        ],
      });
      return;
    }
    if (screen !== 'beacon') return;
    battery().then((b) => {
      if (!b || b.charging || b.level > 0.15) return;
      setNightState({ batteryAsked: true });
      setSheet({
        title: 'The beacon uses the screen. ' + Math.round(b.level * 100) + '% left.',
        sub: 'you can keep it bright — it just costs you.', close: 'Keep it bright',
        rows: [{ icon: 'brightness_low', label: 'DIM IT', sub: 'still readable across a dark room, about half the drain.', fg: '#fff',
          onTap: () => { setDim(true); setSheet(null); say('dimmed. still bright enough to read across the room.'); } }],
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, night?.state?.batteryAsked, paired, view.me?.wristband?.battery]);

  // ---------- onboarding ----------

  const afterSplash = useCallback(() => {
    if (!s.promisesSeen) setScreen('promises');
    else if (!night?.show || night.left) setScreen('venue');
    else if (night.leaving) setScreen('leaving');
    else if (!s.name) setScreen('name');
    else setScreen(night.state?.invisible ? 'quiet' : 'home');
  }, [s.promisesSeen, s.name, night]);

  const chooseShow = (chosen) => {
    update((prev) => store.startNight(prev, chosenRow(chosen)));
    setStack([]);
    // Someone who just came in through the promises goes on to pairing, as the name page used to send them.
    const fresh = justIn.current;
    justIn.current = false;
    setScreen(!s.name ? 'name' : fresh && !paired ? 'pair' : 'home');
  };
  // NOT HERE? ADD IT: the room is joined at once, as a typed one, and its card goes as the first fill once the room
  // has answered (below). The phone's place goes with it only rounded, only if it was found lately, and the card waits
  // in memory, never in the night's record (spec §2.5).
  const making = useRef(null);
  const makeVenue = (name, act) => {
    const venue = name.trim();
    const who = act.trim();
    const key = roomOf(venue);
    chooseShow({ id: null, room: key, venue, act: who, setlist: [], typed: true });
    making.current = { room: key, fields: { venue, ...(who ? { act: who } : {}), ...(placeNow ? roundPlace(placeNow) : {}) } };
  };
  // The first view from that room (not one still on the screen from the room before): the card goes unless someone
  // there made one first, and is never sent twice.
  useEffect(() => {
    const m = making.current;
    if (!view.me || !m || viewRoom.current !== m.room) return;
    if (!view.card) net.current?.send({ t: 'fill', ...m.fields });
    making.current = null;
  }, [view.me, view.card]);

  // ---------- drawing ----------

  const match = useMemo(() => shownMatch(view, keptWithout(night?.matches, blockedHere), matchId), [view, matchId, night, blockedHere]);
  // A PICK ONE is for its match only while the pick screen is up.
  useEffect(() => { if (screen !== 'pick' && pickFor) setPickFor(null); }, [screen, pickFor]);
  // A meeting answered elsewhere moves its screen on: found from the wrist to S11, ended (a block) home, quietly.
  useEffect(() => {
    const next = matchScreen(screen, match);
    if (next !== screen) setScreen(next);
  }, [screen, match]);

  const barHue = invisible ? null : armed;
  const barFor = {
    home: { label: armed ? 'OPEN ' + HUE[armed].label : 'TAP A CARD TO ARM', off: !armed, tap: () => armed && go(cardOf(armed).open), dot: waveDot && armed === 'hi' },
    beacon: { label: "WHO'S NEAR", tap: () => go('near'), dot: waveDot },
    near: { label: 'POCKET IT', tap: () => go('home') },
    pick: { label: "THAT'S MY PICK", off: !pickText.trim(), tap: savePick },
    wall: { label: 'POCKET IT', tap: () => go('home') },
    camera: { label: 'THE FLOOR', tap: () => go('floor') },
    floor: { label: 'POCKET IT', tap: () => go('home') },
    quiz: view.quiz?.done ? { label: 'FIND A TEAMMATE', tap: () => go('teams') } : undefined,
    teams: { label: 'POCKET IT', tap: () => go('home') },
  }[screen];

  // Someone asks to join a meeting this person is in: over any screen, until they answer (or it runs out).
  const joinAsk = view.joinAsks?.[0] ?? null;
  const admit = (say) => net.current?.send({ t: 'admit', join: joinAsk.id, say });
  const joinSheet = joinAsk ? {
    title: JOIN.title, sub: JOIN.sub(joinAsk.via, joinAsk.intent), close: 'NO',
    rows: [
      { icon: 'check_circle', label: JOIN.yes, sub: someone(joinAsk.band) + (joinAsk.pick ? ' · ' + joinAsk.pick : '') + '. ' + JOIN.yesSub, fg: 'var(--ok)', onTap: () => admit('yes') },
      { icon: 'cancel', label: JOIN.no, sub: JOIN.noSub, fg: 'var(--stop)', onTap: () => admit('no') },
    ],
  } : null;

  // The check, while there is one, over any screen: it asks about the number on the wrist.
  const checkSheet = check ? {
    title: PAIR_SAY.check(check), sub: PAIR_SAY.checkSub, close: 'NO',
    rows: [
      { icon: 'check_circle', label: 'YES', sub: 'my wristband shows ' + check + '.', fg: 'var(--ok)', onTap: () => answerCheck(true) },
      { icon: 'cancel', label: 'NO', sub: 'it shows something else, or nothing.', fg: 'var(--stop)', onTap: () => answerCheck(false) },
    ],
  } : null;

  // A meeting just finished: its own screens (the number, the person) give way to home.
  useEffect(() => {
    const id = finishedNow.current;
    if (!id || !match || match.id !== id || (screen !== 'match' && screen !== 'mate')) return;
    finishedNow.current = null;
    setStack([]);
    setScreen('home');
  }, [view.matches, match, screen]);   // eslint-disable-line react-hooks/exhaustive-deps

  // LET'S FINISH: an ask from the other side takes the screen until it is answered.
  const finishAsk = (view.matches || []).find((m) => m.finishAsked === 'them' && !m.finishedAt);
  const sayFinish = (m, word) => net.current?.send({ t: 'finish', match: m.id, say: word });

  let body = null;
  switch (screen) {
    case 'splash': body = <Splash onNext={afterSplash} />; break;
    case 'promises': body = <Promises name={s.name} onIn={(name) => { update((p) => ({ ...p, promisesSeen: true, name })); justIn.current = true; setScreen('venue'); }} onHow={howSheet}
      lang={langNow()} onLang={(lang) => setLooks({ lang })} />; break;
    case 'start': {
      const begun = (then) => () => { setStack([]); setScreen('home'); then?.(); };
      body = <Start cards={view.cards ?? []} busy={view.busy} onLook={begun()} onClose={begun()}
        onSong={() => { setStack(['home']); go('pick'); }}
        onHi={begun(() => { if (armed !== 'hi' && !arm('hi')) return; net.current?.send({ t: 'showFor', mins: 15 }); setCi(0); })}
        onTry={() => { setStack(['home']); setScreen('rehearse'); }}
        onDuo={() => { setStack(['home']); setScreen('duo'); }} />;
      break;
    }
    case 'rehearse':
      body = <Rehearse spot={(view.spots ?? [])[0] ?? 'by the bar'} pick={pick} onClose={() => { setStack([]); setScreen('home'); }}
        onHi={() => { setStack([]); setScreen('home'); if (armed !== 'hi' && !arm('hi')) return; net.current?.send({ t: 'showFor', mins: 15 }); setCi(0); }} />;
      break;
    case 'menu': body = <Menu groups={menuGroups()} onBack={back} help={inRoom ? { label: HELP.row, sub: team ? HELP.rowSub : REPORT.noTeamSub, onTap: helpSheet } : null} />; break;
    case 'recent': body = <Recent list={recent} onBack={back} />; break;
    case 'reports':
      body = <Reports list={view.reported ?? []} blocked={inRoom ? night?.state?.blocked ?? [] : []} onUndo={unblock} passed={inRoom ? passed ?? [] : []} onUnpass={unpass} onBack={back} onAsk={team ? askSheet : null} onMore={(id, text) => { net.current?.send({ t: 'reportMore', id, text }); did(REPORTS.added); }} />;
      break;
    case 'invite':
      body = <Invite url={inviteUrl(location.origin, inRoom ? room : null, shows)} venue={inRoom && shows?.some((x) => x.room === room) ? show?.venue : ''} onBack={back}
        onShare={() => shareWords({ text: tr(INVITE.words), url: inviteUrl(location.origin, inRoom ? room : null, shows) }).then((how) => {
          if (how === 'copied') say(INVITE.copied); else if (how === 'failed') say(INVITE.failed);
        })} />;
      break;
    case 'words': body = <BigWords onBack={back} />; break;
    case 'seen': body = <Seen view={view} pronoun={s.pronoun} tongues={s.tongues} ways={night?.state?.ways ?? []} onBack={back} onNotNow={notNow} onDropPick={dropPick} onUnclip={unclipSheet} />; break;
    case 'duo': body = <Duo duo={view.me?.duo ?? null} quiet={!!friendSilent} onHelp={team && !help ? helpSheet : null} spots={view.spots ?? []} failed={duoFailed} onBack={back}
      onSend={(m) => { setDuoFailed(0); if (!cannotShow()) net.current?.send({ t: 'duo', ...m }); }} />; break;
    case 'about': body = <About {...about} onBack={back} />; break;
    case 'howmeet': body = <HowMeet rows={meetRows} onBack={back} />; break;
    case 'settings': body = <Settings looks={s.looks} onChange={setLooks} onBack={back} calm={s.bandCalm}
      low={s.helpLow} onLow={(on) => { update((prev) => ({ ...prev, helpLow: on })); net.current?.say('helpLow', { t: 'helpLow', on }); }}
      noArea={s.noArea} onNoArea={(on) => { update((prev) => ({ ...prev, noArea: on })); net.current?.say('noArea', { t: 'noArea', on }); }}
      onCalm={(on) => { update((prev) => ({ ...prev, bandCalm: on })); net.current?.say('calm', { t: 'calm', on }); }} dim={s.bandDim} onDim={dimBand}
      slow={s.bandSlow} onSlow={(on) => { update((prev) => ({ ...prev, bandSlow: on })); net.current?.say('slow', { t: 'slow', on }); }}
      tell={inRoom ? tell : null} kept={s.kept} nights={store.keptHere(s).nights}
      onRemove={(k) => { if (k.night === store.tonightKey()) net.current?.send({ t: 'keep', match: k.id, on: false }); update((prev) => store.dropKept(prev, k)); say(KEEPS.removed); }}
      onDropNights={() => { update(store.dropNights); say(KEEPS.nightsGone); }} onErase={eraseSheet} />; break;
    case 'venue':
      body = <Venue shows={shows || []} lost={showsLost} loading={shows === null} chosen={night && !night.left && !nearbyAsked ? show : null} invited={invited} onChoose={chooseShow}
        onBack={night?.show && !night.left && s.name ? () => setScreen('home') : null}
        onNotAtShow={() => say('no problem. the app sits quiet until you are at one.')}
        here={placeNow} finding={finding} onFind={find} onMake={makeVenue} />;
      break;
    case 'name':
      body = <Name name={s.name} onBack={s.name ? back : () => setScreen('venue')}
        onDone={(name) => { update((p) => ({ ...p, name })); setStack([]); setScreen(!s.name && !paired ? 'pair' : 'home'); }} />;
      break;
    case 'pair': {
      const dropLink = () => { try { sessionStorage.removeItem('otb:pair-link'); } catch { /* private window */ } };
      body = <Pair error={pairError} initial={pairCode} pending={pairPending}
        onCode={(code) => { dropLink(); pairWith(code); }} onScan={() => go('scan')}
        onSkip={() => { dropLink(); setStack([]); setScreen('home'); }} onBack={stack.length ? back : null} onGuide={() => go('band-guide')} />;
      break;
    }
    case 'scan':
      body = <Scan onCode={(code) => { back(); pairWith(code); }} onType={back} onBack={back} />;
      break;
    case 'home':
      body = <Home cut={cutOff && inRoom ? { meet: lastKnownMeeting(view.me ? view.matches : null, keptWithout(night?.matches, blockedHere), now.getTime()) } : null} show={show} phase={phase} progress={show ? nightProgress(show, now) : null} line={line} armed={invisible ? null : armed} open={view.cards} resting={view.resting} onRest={say} ci={ci} setCi={setCi}
        until={view.me?.until} onShowFor={showFor} busy={view.busy} onTimes={hasTimes(show) ? timesSheet : null} onInfo={info.length || earlier.length || waits.length || handed.length ? infoSheet : null} quietSet={!!view.quietSet} back={view.me?.wristband?.back ?? null} onBack={unpair} asList={s.looks.list}
        help={helpShown} onHelp={helpSheet} onHelpOver={helpOver}
        notice={notice} onHideNotice={() => setNightState({ noticeHidden: notice.at })}
        band={bandShown} onBand={() => (paired ? bandSheet() : go('pair'))}
        onArm={(id) => (id === 'finish' ? go('finish') : arm(armed === id ? null : id))} onOpen={(id) => go(cardOf(id).open)} onHow={() => go('menu')} dot={waveDot ? 'hi' : null}
        focus={focusCard} onFocused={() => setFocusCard(null)}
        away={away} onNearby={() => { setNearbyAsked(true); go('venue'); }} onHere={() => { setNightState({ hereOk: show.room }); setAway(null); }} onCard={cardSheet} />;
      break;
    case 'beacon':
      body = paired
        ? <WristBeacon count={view.counts?.near ?? view.near.length} until={view.me?.until} onShowFor={showFor} onMenu={() => go('menu')} onStop={() => { arm(null); setStack([]); setScreen('home'); }} />
        : <Beacon count={view.counts?.near ?? view.near.length} dim={dim} until={view.me?.until} onShowFor={showFor} onMenu={() => go('menu')} onStop={() => { arm(null); setStack([]); setScreen('home'); }} />;
      break;
    case 'near':
      body = <Near watch={watchFor('hi')} onInvite={() => go('invite')} pick={pick} more={more('near', view.near.length)} near={steady(nearOrder.current, view.near)} offline={status === 'offline'} onBack={back}
        quietly={!!night?.state?.quietly} onQuietly={(on) => setNightState({ quietly: on })}
        onWave={(handle, quietly) => net.current?.send({ t: 'wave', handle, ...(quietly ? { quietly: true } : {}) })} onTakeBack={(handle) => net.current?.send({ t: 'takeBack', card: 'hi', handle })} onMore={personSheet} />;
      break;
    case 'pick': body = <Pick show={show} folded={s.looks.noSpoil} text={pickText} setText={setPickText} onBack={back} />; break;
    case 'wall':
      body = <Wall watch={watchFor('song')} more={more('wall', view.wall.length)} wall={view.wall} wanted={view.wanted} onTake={pickTrack} pick={pick} onDrop={dropPick} opener={opener} onBack={back} onChange={() => { setPickText(pick); go('pick'); }}
        onLike={(handle, on) => net.current?.send({ t: on ? 'like' : 'unlike', handle })} onMore={personSheet} />;
      break;
    case 'match':
      body = match ? (
        <Match match={match} number={match.number} held={!paired} onPick={() => { setPickFor(match.id); go('pick', { keepCard: true }); }}
          onMyWay={() => { if (!((match.meetAt ?? 0) > Date.now() + 2 * 60_000)) net.current?.send({ t: 'onWay', match: match.id }); say('on your way. ' + matchName(match) + ' has the same hint.'); go('mate', { replace: true }); }}
          onNotThis={() => notThis(match)} />
      ) : null;
      break;
    case 'camera':
      body = <Camera act={show?.act ? show.act.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : 'Tonight'} onAir={phase === 'SUPPORT' || phase === 'HEADLINE'}
        backTo={backTo} onBack={back} onSend={sendClip} onKeep={keepClip}
        onNotThis={() => { setBackTo(null); go('floor', { replace: true }); }} />;
      break;
    case 'floor': body = <Floor watch={watchFor('dance')} more={more('floor', view.floor.length)} floor={view.floor} mine={view.me?.clip} mineKind={view.me?.clipKind} room={room} saver={s.looks.saver} onBack={back} onTile={tileSheet} onUnclip={view.me?.clip || view.me?.backs ? unclipSheet : null} />; break;
    case 'quiz':
      body = <Quiz quiz={view.quiz} offline={status === 'offline'} onBack={back}
        onAnswer={(q, choice) => net.current?.send({ t: 'answer', q, choice })} onTeams={() => go('teams')} />;
      break;
    case 'teams':
      body = <Teams watch={watchFor('guess')} more={more('teams', (view.teams || []).length)} teams={view.teams || []} score={view.quiz?.score} onBack={back}
        onTeam={(handle) => net.current?.send({ t: 'team', handle })} onTakeBack={(handle) => net.current?.send({ t: 'takeBack', card: 'guess', handle })} onMore={personSheet} />;
      break;
    case 'mate':
      body = match ? (
        <Mate match={match} number={meetingOn(match, now.getTime()) ? match.number : null} held={!paired}
          show={show} spots={view.spots ?? [match.spot]} easy={view.easySpots} quieter={view.quieterSpots} staffed={view.staffedSpots}
          onFriend={() => tellFriend(match)} onWay={() => net.current?.send({ t: 'onWay', match: match.id })} onThere={() => net.current?.send({ t: 'there', match: match.id })} waited={waitedAlone(match, view.matches, now.getTime())} onCant={() => { sayFinish(match, 'cant'); did(FINISH.cantSaid); }} about={about}
          onAskMove={(at, spot) => net.current?.send({ t: 'move', match: match.id, at, spot })}
          onSayMove={(yes) => net.current?.send({ t: 'moveSay', match: match.id, ask: match.move?.id, yes })}
          talk={talkFor(view, match)} onNote={(text) => net.current?.send({ t: 'note', match: match.id, text })}
          onAgain={() => { if (!cannotShow()) net.current?.send({ t: 'again', match: match.id }); }} onWords={() => go('words')}
          onBack={back} onFound={() => sayFound(match)} onKeep={(on) => keep(match, on)} onTonight={() => go('tonight')}
          onSave={() => saveContact(tonightCard(match))}
          onMore={() => personSheet(match.id, matchName(match), true)} />
      ) : null;
      break;
    case 'tonight':
      body = <Tonight show={show} phase={phase} night={night} live={view.matches} kept={s.kept} name={s.name}
        onBack={back} onKeep={keep} onOpen={(m) => { setMatchId(m.id); go('mate'); }} onName={() => go('name')} onSettings={() => go('settings')} duo={view.me?.duo} onDuo={() => go('duo')} onPicture={saveNight}
        onSave={(m) => saveContact(m.night ? m : tonightCard(m))} />;
      break;
    case 'guide': body = <Practice view={view} onEnd={endPractice} onTest={() => net.current?.send({ t: 'testLight' })} />; break;
    case 'band-guide': body = <BandGuide onBack={back} onPractise={bandId ? startPractice : null} />; break;
    case 'quiet':
      body = <Quiet paired={paired} onBackOn={backOn} onBlock={quietBlock} onReport={quietReport} onLeft={leaveSheet}
        benched={!!view.me?.benched} help={helpShown} onHelp={helpSheet} onHelpOver={helpOver}
        onInfo={info.length || earlier.length || waits.length || handed.length ? infoSheet : null} onAsk={team ? askSheet : null} onTimes={hasTimes(show) ? timesSheet : null} />;
      break;
    case 'leaving': body = <Leaving offline={status !== 'live'} />; break;
    case 'finish': body = <Finish matches={view.matches} onBack={back} onAsk={(m) => sayFinish(m, 'ask')} />; break;
    default: body = null;
  }
  if (!body) body = <div className="scr"><Cta plain onClick={() => setScreen('home')}>BACK TO TONIGHT</Cta></div>;
  // The venue paused the app: over whatever needs other people. What is this person's own still opens.
  const paused = !!view.paused && !['splash', 'promises', 'venue', 'name', 'scan', 'pair', 'duo', 'tonight', 'reports', 'recent', 'settings', 'about', 'howmeet', 'leaving', 'guide'].includes(screen);
  if (paused) body = <PausedPage meeting={view.matches?.some((m) => !m.finishedAt && !m.foundAt)} help={helpShown} onHelp={helpSheet} onHelpOver={helpOver} onFriend={view.me?.duo && 'with' in view.me.duo ? () => go('duo') : null} />;
  if (!paused && finishAsk && !['splash', 'promises', 'venue', 'name', 'pair', 'scan', 'leaving', 'guide'].includes(screen)) {
    body = <Thanks match={finishAsk} onYes={() => { sayFinish(finishAsk, 'yes'); say(FINISH.done); }} onNo={() => sayFinish(finishAsk, 'no')} />;
  }

  // No space in the room: the door, over whatever needs the room. What is the phone's own still opens.
  const packed = status === 'full' && !view.me && !['splash', 'promises', 'venue', 'name', 'scan', 'tonight', 'settings', 'about', 'howmeet', 'leaving'].includes(screen);
  if (packed) body = <Packed help={helpShown} onHelp={helpSheet} onHelpOver={helpOver} onTonight={() => go('tonight')} onVenue={() => go('venue')} />;

  shownNow.current = paused ? 'paused' : packed ? 'packed' : finishAsk ? 'thanks' : screen;

  return (
    <div className={'app' + (invisible ? ' quiet' : '')}>
      <div ref={stageRef} className="stage">
        {body}
        {barFor && !invisible && !packed && !paused ? (
          <Bar label={barFor.label} hue={barFor.off ? null : barHue} off={barFor.off} dot={!!barFor.dot} onTap={barFor.tap}
            onTonight={() => go('tonight')} onNotNow={notNow} />
        ) : <div className="tail" />}
      </div>
      {view.notice?.loud && night?.state?.loudSeen !== view.notice.at ? <Loud notice={view.notice} onSeen={() => { setNightState({ loudSeen: view.notice.at }); net.current?.send({ t: 'loudSeen', at: view.notice.at }); }} /> : null}
      {checkSheet || joinSheet || sheet ? <Sheet sheet={checkSheet || joinSheet || sheet}
        onClose={checkSheet ? () => answerCheck(false) : joinSheet ? () => admit('no') : closeSheet} screenRef={stageRef} /> : null}
      {toast ? (
        <div className="toast" role="status" aria-live="polite" onClick={toast.action ? undefined : () => setToast(null)}>
          {/* A tap on it puts it away: it may stand over what was to be tapped. One that offers something stays its time. */}
          {toast.text}
          {toast.action ? <button type="button" className="act" style={toast.action.fg ? { color: toast.action.fg } : undefined} onClick={() => { setToast(null); toast.action.onTap(); }}>{toast.action.label}</button> : null}
        </div>
      ) : null}
    </div>
  );
}
