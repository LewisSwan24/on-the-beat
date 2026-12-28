// ON THE BEAT — the staff page (docs/superpowers/specs/2026-09-28-staff-reports-design.md §4): a venue's team
// signs in with its passcode, sees reports as they come, marks them handled, and hears a new one after a tap.
// A device can be told of one with the page closed or asleep too: a notification, by Web Push
// (docs/superpowers/specs/2026-09-29-staff-push-design.md §1). It shares nothing with the app: all it keeps is
// tonight's sign-in, in this tab, or on this device once its notifications are on.

import { isOlder } from '../lib/build.js';
import { DrillPanel } from './DrillPanel.jsx';
import { HoldPanel } from './HoldPanel.jsx';
import { StandingPanel } from './StandingPanel.jsx';
import { standingList } from './standing.js';
import { LogPanel } from './LogPanel.jsx';
import { QuizPanel } from './QuizPanel.jsx';
import { readyList } from './ready.js';
import { ASK_REPLIES, REPLY_MAX, TEAM_REPLIES, isAsk, isReadyReply } from '../../relay/report-kinds.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { connectStaff } from './line.js';
import { REFUSED, byArea, callOf, calledOff, freshIds, isRepeated, isUrgent, leftOut, kindLine, openCards, shownBy, openCount, ordered, timeOf, titleFor, whereLine, whoLine } from './list.js';
import { NOTICE_TAG, NOTIFY_WORDS, fromB64u, sameKey, startState } from './notify.js';
import { LANGS, langNow, langTag, setLang, tr } from '../i18n/index.js';
import { READY_LOUD, READY_NOTICES, isReady, noticeToSend } from '../lib/notices.js';
import { holdScreen } from '../lib/device.js';
import { fiveOf, inOrder, shiftFrom } from '../lib/venue.js';
import { CARDS } from '../../relay/cards.js';
import { HANDED_MAX, HANDED_TEXT, INFO_MAX, INFO_TOPICS, WAIT_LEVELS, WAIT_PLACES, waitsNow } from '../../relay/venue-info.js';
import { TIME_NAMES } from '../lib/phase.js';

const SESSION = 'otb:staff';   // { venue, token }: in sessionStorage, or in localStorage once notifications are on
const storage = (name) => { try { return window[name] ?? null; } catch { return null; } };
/** Tonight's sign-in: the one kept on this device first, then this tab's. */
const readSession = () => {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const s = JSON.parse(storage(name)?.getItem(SESSION) ?? 'null');
      if (s) return s;
    } catch { /* nothing readable here */ }
  }
  return null;
};
/** Is the sign-in kept on this device, not only in this tab? */
const isKept = () => { try { return !!storage('localStorage')?.getItem(SESSION); } catch { return false; } };
/** Keeps `s` on the device when `kept`, else in this tab, and nowhere else. Null forgets it in both. */
const writeSession = (s, kept = false) => {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      if (s && (name === 'localStorage') === kept) storage(name)?.setItem(SESSION, JSON.stringify(s));
      else storage(name)?.removeItem(SESSION);
    } catch { /* no storage: signed in until this page closes */ }
  }
};

/** The language this device's staff page is read in, kept on the device: it is a choice, not a sign-in. */
const STAFF_LANG = 'otb:staff-lang';
export const staffLang = () => { try { return storage('localStorage')?.getItem(STAFF_LANG) ?? ''; } catch { return ''; } };
const keepStaffLang = (id) => { try { storage('localStorage')?.setItem(STAFF_LANG, id); } catch { /* for this page only */ } };

/** What this device's person goes by on the team, kept on the device until its sign-in ends. */
const STAFF_NAME = 'otb:staff-name';
const LOST_AFTER_MS = 5000;    // a line that comes back sooner is not worth a word
const LOST_CHIME_MS = 20_000;
const URGENT_ONLY = 'otb:staff-urgent';   // this device sounds and notifies for urgent reports only
const urgentOnly = () => { try { return storage('localStorage')?.getItem(URGENT_ONLY) === '1'; } catch { return false; } };
const keepUrgentOnly = (on) => { try { if (on) storage('localStorage')?.setItem(URGENT_ONLY, '1'); else storage('localStorage')?.removeItem(URGENT_ONLY); } catch { /* for this page only */ } };
const staffName = () => { try { return storage('localStorage')?.getItem(STAFF_NAME) ?? ''; } catch { return ''; } };
/** A name of chance for this device, kept until its sign-in ends: only the team's pages are ever sent it. */
const STAFF_DEVICE = 'otb:staff-device';
const deviceName = (anew) => {
  if (anew === true) { try { storage('localStorage')?.removeItem(STAFF_DEVICE); } catch { /* for this page only */ } }
  const made = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  try { const s = storage('localStorage'), had = s?.getItem(STAFF_DEVICE); if (had) return had; s?.setItem(STAFF_DEVICE, made); } catch { /* for this page only */ }
  return made;
};
const keepStaffName = (n) => { try { if (n) storage('localStorage')?.setItem(STAFF_NAME, n); else storage('localStorage')?.removeItem(STAFF_NAME); } catch { /* for this page only */ } };

/** Two short notes, to be heard across a bar. */
function chime(ctx) {
  const t = ctx.currentTime;
  [880, 1320].forEach((f, i) => {
    const at = t + i * 0.18;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.18);
  });
}

/** The staff worker's registration once it is active. It only shows notifications (public/staff-sw.js). */
function registerWorker() {
  return navigator.serviceWorker.register('/staff-sw.js', { scope: '/staff' }).then((reg) => (reg.active ? reg : new Promise((resolve) => {
    const w = reg.installing || reg.waiting;
    w?.addEventListener('statechange', () => { if (reg.active) resolve(reg); });
  })));
}

/**
 * FIRST SONG?'s answer: when the headline's first song starts, staff name it and every phone at the venue sees it,
 * with whether its person called it. A set-list track or typed words fill the field; nothing goes until NAME IT.
 */
function OpenerPanel({ opener, setlist, onName }) {
  const [text, setText] = useState('');
  // Naming it reaches every phone, and every wristband whose person called it sounds and flashes; taking it back
  // cannot unring that. So a name is asked about once, as closing a card is, and a change to the text is a new question.
  const [asking, setAsking] = useState(null);
  useEffect(() => setAsking(null), [opener?.at]);
  const tracks = Array.isArray(setlist) ? setlist : [];
  const choose = (t) => { setText(t); setAsking(null); };
  const ask = (e) => {
    e.preventDefault();
    if (text.trim()) setAsking(text.trim());
  };
  const name = () => {
    onName(asking);
    setAsking(null);
    setText('');
  };
  return (
    <section className="staff-opener" aria-label="First song">
      <div className="label">First song</div>
      <Said>{opener ? 'Named: ' + opener.track + '. Every phone sees it.' : ''}</Said>
      {opener ? (
        <div className="staff-line" style={{ justifyContent: 'space-between' }}>
          <span className="body">Named: <strong>{opener.track}</strong> <span className="small">at {timeOf(opener.at)}</span></span>
          <button type="button" className="btn-s" onClick={() => onName('')}>TAKE BACK</button>
        </div>
      ) : (
        <p className="small">When the headline's first song starts, name it here. Every phone at the venue sees the answer.</p>
      )}
      <form className="staff-form" onSubmit={ask}>
        {tracks.length ? (
          <div className="staff-tracks">
            {tracks.map((t) => (
              <button translate="no" key={t} type="button" className="btn-s" aria-pressed={text === t} onClick={() => choose(t)}>{t}</button>
            ))}
          </div>
        ) : null}
        <input className="staff-input" value={text} onChange={(e) => choose(e.target.value.slice(0, 60))}
          placeholder="or type the track" aria-label="The first song" autoComplete="off" />
        {asking ? (
          <span className="staff-line" role="group" aria-label={'Name ' + asking + ' as the first song?'}>
            <span className="small">Every phone sees <strong>{asking}</strong>, and the wristbands of whoever called it go off.</span>
            <button type="button" className="btn-s" onClick={name}>SAY IT</button>
            <button type="button" className="btn-s" onClick={() => setAsking(null)}>NOT YET</button>
          </span>
        ) : (
          <button type="submit" className="btn-s" disabled={!text.trim()}>{opener ? 'NAME IT INSTEAD' : 'NAME IT'}</button>
        )}
      </form>
    </section>
  );
}

const NOTICE_MAX = 140;

/**
 * A notice to every phone at the venue: a toast on each, a line on its Home screen until put away, and a line on its
 * Tonight. Only the latest stands; a new one goes at most every 20 seconds, and taking one down never waits.
 */
/**
 * What the relay took, said aloud: a screen reader hears that a notice went up, a time moved or the opener was named,
 * which the line beside the button only shows. Always rendered, so a change is announced; empty says nothing.
 */
const Said = ({ children }) => <span className="sr-only" role="status">{children}</span>;

function InChinese({ text, zh, onChange }) {
  if (!text.trim() || isReady(noticeToSend(text.trim()))) return null;   // a ready line is in both already
  return (
    <>
      <input className="staff-input" value={zh} lang="zh-Hans" onChange={(e) => onChange(e.target.value.slice(0, NOTICE_MAX))} aria-label="The same in Chinese" placeholder="The same in Chinese, if you can" autoComplete="off" />
      <span className="small">Phones that read Chinese show this one. Left empty, they show the line above as it is.</span>
    </>
  );
}

function NoticePanel({ notice, read, wait, onSend }) {
  const [text, setText] = useState('');
  const [zh, setZh] = useState('');
  const [loud, setLoud] = useState(false);
  const sent = useRef(null);
  // The field empties once the relay has the words: a notice sent too soon keeps them for another try.
  useEffect(() => {
    if (notice && notice.text === sent.current) { setText(''); setZh(''); setLoud(false); sent.current = null; }
  }, [notice]);
  const send = (e) => {
    e.preventDefault();
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t) return;
    sent.current = noticeToSend(t);
    onSend(sent.current, isReady(sent.current) ? '' : zh.trim(), loud);
  };
  return (
    <section className="staff-opener staff-notice" aria-label="Notice">
      <div className="label">Tell everyone here</div>
      <Said>{notice ? 'On every phone: ' + notice.text : ''}</Said>
      {notice ? (
        <div className="staff-line" style={{ justifyContent: 'space-between' }}>
          <span className="body">On every phone: <strong translate={isReady(notice.text) ? undefined : 'no'}>{notice.text}</strong>{notice.zh ? <> · <strong translate="no" lang="zh-Hans">{notice.zh}</strong></> : null} <span className="small">since {timeOf(notice.at)}</span></span>
          <button type="button" className="btn-s" onClick={() => onSend('')}>TAKE DOWN</button>
        </div>
      ) : (
        <p className="small">A short line every phone at the venue sees: a delay, a closed exit, the last train.</p>
      )}
      {notice?.loud && read ? <p className="body"><span>Phones that have read it:</span> <strong className="tnum">{countOf(read.read)}</strong> · <span>phones here:</span> <span className="tnum">{countOf(read.here)}</span></p> : null}
      {notice?.loud ? <p className="small staff-error">It fills the screen of everyone who arrives too, and holds back the notices planned for later. Take it down when it is over.</p> : null}
      <form className="staff-form" onSubmit={send}>
        <div className="staff-tracks">
          {(loud ? READY_LOUD : READY_NOTICES).map((t) => <button key={t} type="button" className="btn-s" aria-pressed={text === tr(t)} onClick={() => setText(tr(t))}>{t}</button>)}
        </div>
        <input className="staff-input" value={text} onChange={(e) => setText(e.target.value.slice(0, NOTICE_MAX))}
          placeholder="Headline is 20 minutes late" aria-label="The notice" autoComplete="off" />
        <InChinese text={text} zh={zh} onChange={setZh} />
        <label className="staff-line">
          <input type="checkbox" checked={loud} onChange={(e) => setLoud(e.target.checked)} />
          <span className="small"><strong>Important:</strong> <span>fills every phone until it is read, and gets through a quiet set. For safety only, and never instead of an announcement: not everyone has the app.</span></span>
        </label>
        <div className="staff-line" style={{ justifyContent: 'space-between' }}>
          <button type="submit" className="btn-s" disabled={!text.trim()}>{loud ? 'FILL EVERY PHONE' : notice ? 'SEND INSTEAD' : 'SEND TO EVERY PHONE'}</button>
          <span className="small tnum" aria-hidden="true">{text.length}/{NOTICE_MAX}</span>
        </div>
        {wait ? <p className="small staff-error" role="alert">One went out just now. Try again in {wait} s.</p> : null}
      </form>
    </section>
  );
}


/** The next time a clock on the wall reads `hhmm`, as ms. */
export function nextAt(hhmm, now = Date.now()) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** Notices written now that go out by themselves later tonight. */
function PlansPanel({ plans, full, onPlan, onDrop }) {
  const [text, setText] = useState('');
  const [zh, setZh] = useState('');
  const [at, setAt] = useState('');
  const add = (e) => {
    e.preventDefault();
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t || !at) return;
    if (onPlan(noticeToSend(t), nextAt(at), isReady(noticeToSend(t)) ? '' : zh.trim()) === false) return;
    setText('');
    setZh('');
    setAt('');
  };
  return (
    <section className="staff-opener staff-notice" aria-label="Notices for later">
      <div className="label">Notices for later</div>
      <p className="small">Write it now, and it goes to every phone at its time. Up to six wait at once.</p>
      {plans.map((p) => (
        <div key={p.id} className="staff-line" style={{ justifyContent: 'space-between' }}>
          <span className="body"><span className="staff-time">{timeOf(p.at)}</span> <strong translate={isReady(p.text) ? undefined : 'no'}>{p.text}</strong>{p.zh ? <> · <strong translate="no" lang="zh-Hans">{p.zh}</strong></> : null}</span>
          <button type="button" className="btn-s" onClick={() => onDrop(p.id)}>REMOVE</button>
        </div>
      ))}
      <form className="staff-form" onSubmit={add}>
        <input className="staff-input" value={text} onChange={(e) => setText(e.target.value.slice(0, NOTICE_MAX))}
          placeholder="Last drinks in 15 minutes" aria-label="The notice for later" autoComplete="off" />
        <InChinese text={text} zh={zh} onChange={setZh} />
        <div className="staff-line">
          <input className="staff-input staff-at tnum" type="time" value={at} onChange={(e) => setAt(e.target.value)} aria-label="When it goes out" />
          <button type="submit" className="btn-s" disabled={!text.trim() || !at || plans.length >= 6}>PLAN IT</button>
        </div>
        {full ? <p className="small staff-error" role="alert">That one was not kept. Six can wait at once, each within 12 hours.</p> : null}
      </form>
    </section>
  );
}

/** GOOD TO KNOW: one short line a topic, read by whoever looks. Each is saved on its own; an empty one is taken away. */
function InfoPanel({ info, onSave }) {
  const said = Object.fromEntries(info.map((x) => [x.topic, x.text]));
  const [draft, setDraft] = useState({});
  return (
    <section className="staff-opener staff-times" aria-label="Good to know">
      <div className="label">Good to know</div>
      <p className="small">What people ask you all night. It waits on every phone for whoever looks; nobody is called to it.</p>
      {Object.entries(INFO_TOPICS).map(([k, name]) => {
        const v = draft[k] ?? said[k] ?? '';
        const changed = v.trim() !== (said[k] ?? '');
        return (
          <form key={k} className="staff-info-row" onSubmit={(e) => { e.preventDefault(); if (changed && onSave(k, v.trim()) === false) return; setDraft((d) => { const { [k]: _, ...rest } = d; return rest; }); }}>
            <label className="body" htmlFor={'info-' + k}>{name}</label>
            <input id={'info-' + k} className="staff-input" value={v} autoComplete="off"
              onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value.slice(0, INFO_MAX) }))} />
            <button type="submit" className="btn-s" disabled={!changed}>SAVE</button>
          </form>
        );
      })}
    </section>
  );
}

/** HANDED IN: lost things the team is holding, for guests to find under Good to know. */
function HandedPanel({ handed, onAdd, onDrop }) {
  const [v, setV] = useState('');
  const full = handed.length >= HANDED_MAX;
  return (
    <section className="staff-opener staff-board" aria-label="Handed in tonight">
      <div className="label">Handed in tonight</div>
      <p className="small">Guests see it under Good to know. Say what it is and no more: ask whoever comes for it what else they know about it. No names.</p>
      {handed.length ? (
        <ul>
          {[...handed].reverse().map((x) => (
            <li key={x.id} className="staff-line">
              <span className="body"><span className="staff-time">{timeOf(x.at)}</span> <span translate="no">{x.text}</span></span>
              <button type="button" className="btn-s" aria-label={'Given back: ' + x.text} onClick={() => onDrop(x.id)}>GIVEN BACK</button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (v.trim() && !full && onAdd(v.trim()) !== false) setV(''); }}>
        <input className="staff-input staff-team-note" value={v} maxLength={HANDED_TEXT} onChange={(e) => setV(e.target.value)} placeholder="A black jacket" aria-label="What was handed in" autoComplete="off" />
        <button type="submit" className="btn-s" disabled={!v.trim() || full}>ADD IT</button>
      </form>
      {full ? <p className="small" role="status">The list is full. Take one off first.</p> : null}
    </section>
  );
}

/** HOW LONG THE WAIT IS: one tap a place, seen by whoever looks. It goes after half an hour, so it is said again. */
function WaitsPanel({ waits, onSet }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const now = waitsNow(waits);
  return (
    <section className="staff-opener" aria-label="How long the wait is">
      <div className="label">How long the wait is</div>
      <p className="small">Seen under Good to know and on the poster. It goes after 30 minutes unless you say it again.</p>
      {Object.entries(WAIT_PLACES).map(([place, name]) => {
        const said = now.find((x) => x.place === place);
        return (
          <div key={place} className="staff-line" role="group" aria-label={name}>
            <span className="body" style={{ minWidth: 90 }}>{name}</span>
            {Object.entries(WAIT_LEVELS).map(([level, words]) => (
              <button key={level} type="button" className="btn-s" aria-pressed={said?.level === level} onClick={() => onSet(place, level)}>{words}</button>
            ))}
            {said ? <><span className="small tnum">{timeOf(said.at)}</span><button type="button" className="btn-s" onClick={() => onSet(place, '')}>CLEAR</button></> : null}
          </div>
        );
      })}
    </section>
  );
}

/** A count as the relay gives it: a number, or "under 5" where a number would point at people. */
const countOf = (c) => (c?.few ? 'under 5' : String(c?.n ?? 0));

/** The team's own board: lines for whoever is on next, tied to no report. No phone is ever sent one. */
function BoardPanel({ board, name, onName, onAdd, onDrop }) {
  const [v, setV] = useState('');
  const [who, setWho] = useState(name);
  useEffect(() => setWho(name), [name]);
  const add = (e) => {
    e.preventDefault();
    if (!v.trim()) return;
    if (who.trim() !== name) onName(who.trim());
    if (onAdd(v.trim(), who.trim()) !== false) setV('');   // not sent: the words stay to be sent again
  };
  return (
    <section className="staff-opener staff-board" aria-label="Team board">
      <div className="label">Team board</div>
      <p className="small">For the rest of the team, and whoever is on next. Guests never see it, and it goes with the night.</p>
      {board.length ? (
        <ul>
          {[...board].reverse().map((x) => (
            <li key={x.id} className="staff-line">
              <span className="body"><span className="staff-time">{timeOf(x.at)}</span> {x.by ? <strong translate="no">{x.by + ': '}</strong> : null}<span translate="no">{x.text}</span></span>
              <button type="button" className="btn-s" aria-label={'Take off the board: ' + x.text} onClick={() => onDrop(x.id)}>DONE</button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className="staff-line" onSubmit={add}>
        <input className="staff-input staff-at" value={who} onChange={(e) => setWho(e.target.value.slice(0, 16))} placeholder="your name on the team" aria-label="Your name on the team" autoComplete="off" />
        <input className="staff-input staff-team-note" value={v} onChange={(e) => setV(e.target.value.slice(0, 140))} placeholder="Tell the team" aria-label="A line for the team board" autoComplete="off" />
        <button type="submit" className="btn-s" disabled={!v.trim()}>PUT IT UP</button>
      </form>
    </section>
  );
}

/** A seated night: new meetings are for the break or after the show, by tonight's times. */
/** PAUSE THE APP: for an emergency, or a show that stopped. Two taps, since it takes everyone off everything at once. */
function PausePanel({ paused, onSet }) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [paused?.at]);
  return (
    <section className="staff-opener" aria-label="Pause the app">
      <div className="label">Pause the app</div>
      <p className="small">For an emergency, or a show that has stopped. Every phone says so and tells people not to go to a meeting spot. Nobody is on a list and no new meeting begins. Asking for help, reporting and blocking still work.</p>
      <div className="staff-line">
        {paused ? <button type="button" className="btn-s" onClick={() => onSet(false)}>LET IT GO ON</button>
          : sure ? <><button type="button" className="btn-s" onClick={() => onSet(true)}>YES, PAUSE IT FOR EVERYONE</button><button type="button" className="btn-s" onClick={() => setSure(false)}>CANCEL</button></>
            : <button type="button" className="btn-s" onClick={() => setSure(true)}>PAUSE IT</button>}
        {paused ? <span className="small">Send an important notice too, so that people know what to do.</span> : null}
      </div>
    </section>
  );
}

function SeatedPanel({ on, onSet }) {
  return (
    <section className="staff-opener" aria-label="Seated show">
      <div className="label">Seated show</div>
      <p className="small">When it is on, people who match are told to meet at the break or after the show, not in the middle of a song. It goes by tonight's times.</p>
      <div className="staff-line">
        <span className="body">{on ? 'On for tonight.' : 'Off: people meet straight away.'}</span>
        <button type="button" className="btn-s" aria-pressed={on} onClick={() => onSet(!on)}>{on ? 'TURN IT OFF' : 'TURN IT ON'}</button>
      </div>
    </section>
  );
}

const MARKER_NAMES = { bar: 'Marker at the bar:', stage: 'Marker by the stage:', back: 'Marker out the back:' };

/** Getting the wristbands back: everyone wearing one is asked, on their wrist and on their phone, until it is unpaired. */
function BackPanel({ wristbands, onAsk }) {
  const [where, setWhere] = useState('');
  const { on, low, lost, back, markers = [] } = wristbands;
  return (
    <section className="staff-opener" aria-label="Wristbands">
      <div className="label">Wristbands</div>
      <p className="small"><span>On people now:</span> <span className="tnum">{countOf(on)}</span></p>
      {low?.few || low?.n || lost?.few || lost?.n ? (
        <p className="small"><span>Running low:</span> <span className="tnum">{countOf(low)}</span> · <span>Not heard from for two minutes:</span> <span className="tnum">{countOf(lost)}</span></p>
      ) : null}
      {markers.length ? (
        <ul className="staff-markers small" aria-label="Area markers">
          {markers.map((m) => (
            <li key={m.area}><strong>{MARKER_NAMES[m.area]}</strong> <span className={m.state === 'ok' ? undefined : 'staff-error'}>{m.state === 'ok' ? 'heard clearly' : m.state === 'faint' ? 'heard, but too faint to name the area. Is something in front of it?' : 'not heard since ' + timeOf(m.at) + '. Is it plugged in?'}</span></li>
          ))}
        </ul>
      ) : null}
      {back ? (
        <div className="staff-line">
          <span className="body">Asked for them back at {timeOf(back.at)}.{back.where ? <> <strong translate="no">{back.where}</strong></> : null}</span>
          <button type="button" className="btn-s" onClick={() => onAsk(null)}>STOP ASKING</button>
        </div>
      ) : (
        <form className="staff-form" onSubmit={(e) => { e.preventDefault(); if (onAsk(where.trim()) !== false) setWhere(''); }}>
          <input className="staff-input" value={where} maxLength={60} onChange={(e) => setWhere(e.target.value)} placeholder="Where to hand them in, if it matters" aria-label="Where to hand them in" autoComplete="off" />
          <button type="submit" className="btn-s">ASK FOR THEM BACK</button>
        </form>
      )}
    </section>
  );
}

/** Where people meet: a spot shut for tonight, and which are step-free. The last one open stays open. */
function PlacesPanel({ places, onSet, onFind }) {
  const { all, shut, easy, quieter = [], staffed = [], find = {} } = places;
  const [draft, setDraft] = useState({});
  const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  return (
    <section className="staff-opener staff-cards" aria-label="Meeting spots">
      <div className="label">Meeting spots</div>
      <p className="small">Close one that is roped off or too full: anyone on their way there is sent to another. Mark the step-free ones, the ones away from the speakers, and the ones your team can see from where it stands, for guests who ask for them. A line on how to find each one goes to the people meeting there.</p>
      {all.map((x) => {
        const isShut = shut.includes(x);
        const last = !isShut && all.length - shut.length === 1;
        return (
          <div key={x} className="staff-line staff-place">
            <span className="body">{x.split(' — ')[0]}</span>
            <button type="button" className="btn-s" aria-pressed={easy.includes(x)} onClick={() => onSet(shut, flip(easy, x), quieter, staffed)}>STEP-FREE</button>
            <button type="button" className="btn-s" aria-pressed={quieter.includes(x)} onClick={() => onSet(shut, easy, flip(quieter, x), staffed)}>QUIETER</button>
            <button type="button" className="btn-s" aria-pressed={staffed.includes(x)} onClick={() => onSet(shut, easy, quieter, flip(staffed, x))}>STAFF CAN SEE IT</button>
            <button type="button" className="btn-s" disabled={last} onClick={() => onSet(flip(shut, x), easy, quieter, staffed)}>{isShut ? 'OPEN' : 'CLOSE'}</button>
            <form className="staff-line staff-find" onSubmit={(e) => { e.preventDefault(); if (onFind(x, (draft[x] ?? '').trim()) !== false) setDraft(({ [x]: _, ...rest }) => rest); }}>
              <input className="staff-input" value={draft[x] ?? find[x] ?? ''} onChange={(e) => setDraft({ ...draft, [x]: e.target.value.slice(0, INFO_MAX) })}
                placeholder="How to find it" aria-label={'How to find it: ' + x.split(' — ')[0]} autoComplete="off" />
              {draft[x] !== undefined && draft[x].trim() !== (find[x] ?? '') ? <button type="submit" className="btn-s">SAVE</button> : null}
            </form>
          </div>
        );
      })}
    </section>
  );
}

/** A quiet set: no phone buzzes and every wristband is dim, steady and silent, until it runs out or staff end it. */
function QuietPanel({ till, next, onSet, onPlan }) {
  const [at, setAt] = useState('');
  const [mins, setMins] = useState(30);
  return (
    <section className="staff-opener" aria-label="Quiet set">
      <div className="label">Quiet set</div>
      <p className="small">For a seated or acoustic set: phones stop buzzing, and wristbands go dim and silent. Help still gets through.</p>
      <div className="staff-line">
        {till ? (
          <>
            <span className="body">Quiet until {timeOf(till)}.</span>
            <button type="button" className="btn-s" onClick={() => onSet(0)}>END IT NOW</button>
          </>
        ) : [30, 60, 90].map((n) => <button key={n} type="button" className="btn-s" onClick={() => onSet(n)}>{n + ' MIN'}</button>)}
      </div>
      {next ? (
        <div className="staff-line">
          <span className="body">Planned for {timeOf(next.at)}, {next.mins} minutes.</span>
          <button type="button" className="btn-s" onClick={() => onPlan(0, 0)}>DROP IT</button>
        </div>
      ) : (
        <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (at && onPlan(mins, nextAt(at)) !== false) setAt(''); }}>
          <span className="small">Or start it later:</span>
          <input className="staff-input staff-at tnum" type="time" value={at} onChange={(e) => setAt(e.target.value)} aria-label="When the quiet set starts" />
          <select className="staff-input staff-at" value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="How long the quiet set lasts">
            {[30, 60, 90].map((n) => <option key={n} value={n}>{n + ' MIN'}</option>)}
          </select>
          <button type="submit" className="btn-s" disabled={!at}>PLAN IT</button>
        </form>
      )}
    </section>
  );
}

/** How many devices are signed in here tonight, and a way to sign the others out: a phone left on a bar, a shift gone home. */
function DevicesLine({ n, onOthers }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="staff-line staff-note">
      <span className="small">{'Devices signed in here tonight: ' + n + '.'}</span>
      {sure ? (
        <>
          <span className="small staff-error" role="status">Everyone else needs the passcode again, and gets no alerts until then.</span>
          <button type="button" className="btn-s" onClick={() => { setSure(false); onOthers(); }}>SIGN THEM OUT</button>
          <button type="button" className="btn-s" onClick={() => setSure(false)}>CANCEL</button>
        </>
      ) : <button type="button" className="btn-s" onClick={() => setSure(true)}>SIGN OUT THE OTHERS</button>}
    </div>
  );
}

const READY = {
  notify: 'This device shows notifications when it is asleep.',
  alert: 'The alert has been tried tonight.',
  times: 'The show’s five times are in.',
  info: 'Good to know: water, toilets, first aid and the rest are written.',
  easy: 'At least one meeting spot is marked step-free.',
  markers: 'Every area marker is heard clearly.',
};

/** BEFORE DOORS (ready.js): open until it is all done or somebody closes it, and there to open again. */
function ReadyPanel({ list, onGo }) {
  const done = list.filter((x) => x.done).length;
  const [open, setOpen] = useState(done < list.length);
  return (
    <section className="staff-opener" aria-label="Before doors">
      <div className="staff-line" style={{ justifyContent: 'space-between' }}>
        <span className="label">Before doors</span>
        <span className="staff-line"><span className="small tnum">{done}/{list.length}</span>
          <button type="button" className="btn-s" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'HIDE' : 'SHOW'}</button></span>
      </div>
      {open ? (
        <ul className="staff-ready">
          {list.map((x) => (
            <li key={x.id} className={x.done ? 'done' : undefined}>
              <span className="tick" role="img" aria-label={x.done ? 'done' : 'not yet'}>{x.done ? '✓' : ''}</span>
              <span className="small"><span>{READY[x.id]}</span>{x.of && !x.done ? <span className="tnum" translate="no"> {x.n}/{x.of}</span> : null}</span>
              {x.tab && !x.done ? <button type="button" className="btn-s" onClick={() => onGo(x.tab)}>GO</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** How the room is doing: counts only, never who. */
function PulsePanel({ pulse }) {
  const cells = [['Here now', pulse.here], ...CARDS.map((c) => [c.label, pulse.cards?.[c.id]]), ['Matched', pulse.matched], ['Found each other', pulse.found]];
  return (
    <section className="staff-opener staff-pulse" aria-label="Tonight in numbers">
      <div className="label">Tonight in numbers</div>
      <dl className="staff-counts">
        {cells.map(([name, c]) => <div key={name}><dt className="small">{name}</dt><dd className="tnum">{countOf(c)}</dd></div>)}
      </dl>
      {pulse.full ? <p className="small staff-error" role="status">The room is full at {pulse.full}. New phones wait at the door and are let in as people leave.</p> : null}
      {pulse.help?.asked ? (
        <p className="small tnum"><span>{'Asks for help: ' + pulse.help.asked + ', answered: ' + pulse.help.answered + '.'}</span>
          {pulse.help.wait !== undefined ? <> <span>{pulse.help.wait < 60 ? 'Usually in under a minute.' : 'Usually in about ' + Math.round(pulse.help.wait / 60) + ' min.'}</span></> : null}</p>
      ) : null}
      <p className="small">People, not names. A count under 5 is never shown as a number.</p>
    </section>
  );
}

/** Taking down what someone reported has put up, asked once: a smaller step than taking them off the app. */
function WipeButton({ report, onWipe }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(false), [report.wipedAt]);
  if (!asking) {
    return (
      <span className="staff-line">
        <button type="button" className="btn-s" onClick={() => setAsking(true)}>TAKE DOWN THEIR POSTS</button>
        {report.wipedAt ? <span className="small">Taken down at {timeOf(report.wipedAt)}.</span> : null}
      </span>
    );
  }
  return (
    <span className="staff-line" role="group" aria-label="Take down what they posted?">
      <span className="small">Their song, clip and messages go. They stay in the room, are told the venue did it, and can post again.</span>
      <button type="button" className="btn-s" onClick={onWipe}>TAKE IT DOWN</button>
      <button type="button" className="btn-s" onClick={() => setAsking(false)}>LEAVE IT UP</button>
    </span>
  );
}

/** Taking someone reported off the app for tonight, asked once; and letting them back on. */
function BenchButton({ report, onBench }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(false), [report.benched]);
  if (report.benched) return <button type="button" className="btn-s" onClick={() => onBench(false)}>LET THEM BACK ON</button>;
  if (!asking) return <button type="button" className="btn-s" onClick={() => setAsking(true)}>TAKE OFF THE APP</button>;
  return (
    <span className="staff-line" role="group" aria-label="Take them off the app for tonight?">
      <span className="small">They go dark, leave their meetings and are told the venue did it. They are not told who reported.</span>
      <button type="button" className="btn-s" onClick={() => onBench(true)}>TAKE THEM OFF</button>
      <button type="button" className="btn-s" onClick={() => setAsking(false)}>KEEP</button>
    </span>
  );
}

/**
 * Who is on the way to somebody who asked for help. Each says it for themselves, so that a second tap in the same moment adds
 * one and never takes the first one's word back, and nobody has to guess whether it was the other who went.
 */
const LONG_MS = 5 * 60_000;
const STEADY_MS = 700;   // cards that have just moved take no tap for this long
function GoingButtons({ report, device, name, onName, onSay }) {
  const [ask, setAsk] = useState(null);   // { what: 'me' or 'all', said }: what is about to be taken back, and what stood when it was asked
  const [, tick] = useState(0);
  const going = report.going ?? [], mine = going.some((g) => g.who === device), others = going.filter((g) => g.who !== device);
  const said = going.map((g) => g.who).join() + report.comingAt;
  const asking = ask?.said === said ? ask.what : null, setAsking = (what) => setAsk(what && { what, said });
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  return (
    <>
      {mine ? <p className="body">You are on the way.</p> : null}
      {mine && !name ? <NameForm name="" button="TELL THE TEAM" onSubmit={(n) => { onName(n); onSay({ on: true, by: n }); }} /> : null}
      {others.map((g) => <p key={g.who} className="body">{g.by ? <strong translate="no">{g.by}</strong> : <span>Somebody on another device</span>} <span>{'is on the way, since ' + timeOf(g.at) + '.'}</span></p>)}
      {report.comingAt && Date.now() - report.comingAt > LONG_MS ? <p className="small staff-error">That is more than 5 minutes ago and it is not handled yet. Make sure that somebody got there.</p> : null}
      {asking ? (
        <div className="staff-line" role="group" aria-label="Take back that somebody is on the way?">
          <span className="small">{asking === 'all' ? 'Only if you are sure: they are told that nobody is on the way now.' : others.length ? 'Somebody else is still on the way, so they are told nothing.' : 'They are told that nobody is on the way now.'}</span>
          <button type="button" className="btn-s" onClick={() => setAsking(null)}>LEAVE IT</button>
          <button type="button" className="btn-s" onClick={() => onSay({ on: false, ...(asking === 'all' ? { all: true } : {}) })}>{asking === 'all' ? 'YES, NOBODY IS GOING' : 'YES, I’M NOT GOING'}</button>
        </div>
      ) : mine ? <button type="button" className="btn-s" onClick={() => setAsking('me')}>NOT COMING AFTER ALL</button>
        : <button type="button" className="btn-s" onClick={() => onSay({ on: true })}>{report.comingAt ? 'I’M GOING TOO' : 'ON THE WAY'}</button>}
      {!asking && !mine && report.comingAt ? <button type="button" className="btn-s" onClick={() => setAsking('all')}>NOBODY IS GOING</button> : null}
    </>
  );
}

/** Who on the team has a report: taken with a name kept on this device, or let go. From somebody else only after a question. */
function TakeButton({ report, name, onName, onTake: take }) {
  const was = report.takenBy ?? '';
  const [ask, setAsk] = useState(null);   // who had it when the question was opened
  const asking = ask === was, setAsking = (on) => setAsk(on ? was : null);
  const onTake = (by) => take(by, was);
  if (was && was !== name) {
    return (
      <span className="staff-line">
        <span className="small"><strong translate="no">{was}</strong> has this.</span>
        {!asking ? <button type="button" className="btn-s" onClick={() => setAsking(true)}>CHANGE</button> : (
          <span className="staff-line" role="group" aria-label="Take it over?">
            <span className="small">Speak with them first, so that one of you goes.</span>
            <button type="button" className="btn-s" onClick={() => setAsking(false)}>LEAVE IT</button>
            {name ? <button type="button" className="btn-s" onClick={() => onTake(name)}>TAKE IT OVER</button> : <NameForm name="" button="TAKE IT OVER" onSubmit={(n) => { onName(n); onTake(n); }} />}
            <button type="button" className="btn-s" onClick={() => onTake('')}>NOBODY HAS THIS</button>
          </span>
        )}
      </span>
    );
  }
  if (report.takenBy) {
    return (
      <span className="staff-line">
        <span className="small"><strong translate="no">{report.takenBy}</strong> has this.</span>
        <button type="button" className="btn-s" onClick={() => onTake('')}>LET IT GO</button>
      </span>
    );
  }
  if (!asking) return <button type="button" className="btn-s" onClick={() => (name ? onTake(name) : setAsking(true))}>I’VE GOT THIS</button>;
  return <NameForm name={name} button="TAKE IT" focus onSubmit={(n) => { onName(n); setAsking(false); onTake(n); }} />;
}

/** What somebody goes by on the team, asked for where it is first needed. */
function NameForm({ name, button, focus = false, onSubmit }) {
  const [v, setV] = useState(name);
  return (
    <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim()); }}>
      <input className="staff-input staff-at" value={v} autoFocus={focus} onChange={(e) => setV(e.target.value.slice(0, 16))} placeholder="your name on the team" aria-label="Your name on the team" autoComplete="off" />
      <button type="submit" className="btn-s" disabled={!v.trim()}>{button}</button>
    </form>
  );
}

/** The team's own words on a report, for whoever has the page next. Seen by staff only, and gone with the night. */
function TeamNote({ report, onSave }) {
  const [v, setV] = useState(null);
  if (v === null) {
    return report.note ? (
      <div className="staff-line">
        <span className="small staff-team-note"><strong>Team note:</strong> <span translate="no">{report.note}</span></span>
        <button type="button" className="btn-s" onClick={() => setV(report.note)}>EDIT</button>
      </div>
    ) : <button type="button" className="btn-s staff-add-note" onClick={() => setV('')}>ADD A NOTE</button>;
  }
  return (
    <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (onSave(v.trim()) !== false) setV(null); }}>
      <input className="staff-input staff-team-note" value={v} autoFocus autoComplete="off" onChange={(e) => setV(e.target.value.slice(0, 140))}
        placeholder="only the team sees this" aria-label="A note for the team" />
      <button type="submit" className="btn-s">SAVE</button>
      <button type="button" className="btn-s" onClick={() => setV(null)}>CANCEL</button>
    </form>
  );
}

/** A line back to someone who asked for help, or to whoever made a report, who is still not named: ready, or the team's own. */
function ReplyBox({ report, onSend }) {
  const [v, setV] = useState('');
  const [open, setOpen] = useState(!!report.help || isAsk(report));
  if (!open) {
    return (
      <div className="staff-line">
        <button type="button" className="btn-s" onClick={() => setOpen(true)}>WRITE BACK</button>
        <span className="small">{report.reply ? <><span>You told them at {timeOf(report.reply.at)}:</span> <strong translate={isReadyReply(report.reply.text) ? undefined : 'no'}>{report.reply.text}</strong></> : 'to whoever reported it. you are not told who.'}</span>
      </div>
    );
  }
  return (
    <div className="staff-form">
      {report.reply ? <p className="small"><span>You told them at {timeOf(report.reply.at)}:</span> <strong translate={isReadyReply(report.reply.text) ? undefined : 'no'}>{report.reply.text}</strong></p> : null}
      <div className="staff-tracks">{(isAsk(report) ? ASK_REPLIES : TEAM_REPLIES).map((t) => <button key={t} type="button" className="btn-s" onClick={() => onSend(t)}>{t}</button>)}</div>
      <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (!v.trim() || onSend(v.trim()) !== false) setV(''); }}>
        <input className="staff-input staff-team-note" value={v} maxLength={REPLY_MAX} onChange={(e) => setV(e.target.value)} placeholder="Write to them" aria-label={report.help ? 'Write to the person who asked for help' : 'Write to whoever reported it'} autoComplete="off" />
        <button type="submit" className="btn-s" disabled={!v.trim()}>SEND</button>
      </form>
    </div>
  );
}

/** The staff page's three parts. Someone asking for help stands above them all, whichever is open. */
const TABS = [['reports', 'REPORTS'], ['show', 'THE SHOW'], ['room', 'THE ROOM']];


/**
 * Tonight's times, moved: every phone's phase bar and countdowns follow. A row's −5 and +5 move it and everything after
 * it, as a late start does; nothing goes until SAVE TIMES, and BACK AS LISTED undoes all of it.
 */
/**
 * Tonight's cards: staff close one the night has no room for, and open it again. Closing asks once, since whoever is
 * showing it goes off; the last open card cannot be closed.
 */
function CardPlans({ plans, shut, quiz, onPlan, onDrop }) {
  const [at, setAt] = useState('');
  const [cards, setCards] = useState(shut);
  const flip = (id) => setCards(cards.includes(id) ? cards.filter((x) => x !== id) : [...cards, id]);
  const left = openCards(CARDS.map((c) => c.id), cards, quiz).length;
  const names = (ids) => CARDS.filter((c) => ids.includes(c.id)).map((c) => c.label).join(', ');
  return (
    <>
      <p className="small">Or for later tonight: tap the cards to be closed from a time on. None tapped opens them all.</p>
      {plans.map((p) => (
        <div key={p.at} className="staff-line" style={{ justifyContent: 'space-between' }}>
          <span className="body"><span className="staff-time">{timeOf(p.at)}</span> {p.cards.length ? <><span>Close</span> <strong>{names(p.cards)}</strong></> : <strong>All open</strong>}</span>
          <button type="button" className="btn-s" onClick={() => onDrop(p.at)}>REMOVE</button>
        </div>
      ))}
      <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (at && left && onPlan(cards, nextAt(at)) !== false) setAt(''); }}>
        <input className="staff-input staff-at tnum" type="time" value={at} onChange={(e) => setAt(e.target.value)} aria-label="From when" />
        {CARDS.map((c) => <button key={c.id} type="button" className="btn-s" aria-pressed={cards.includes(c.id)} onClick={() => flip(c.id)}>{c.label}</button>)}
        <button type="submit" className="btn-s" disabled={!at || !left || plans.length >= 4}>PLAN IT</button>
      </form>
    </>
  );
}

function CardsPanel({ closed, quiz, plans, onSet, onPlan, onDrop }) {
  const shut = closed?.cards ?? [];
  const [asking, setAsking] = useState(null);
  // Another screen opening or closing a card meanwhile is a new question: asking again is a tap away.
  useEffect(() => setAsking(null), [closed?.at]);
  const set = (cards) => { setAsking(null); onSet(cards); };
  // LET'S GUESS with no quiz tonight is shut all night, and counts as shut: never every card.
  const stillOpen = openCards(CARDS.map((c) => c.id), shut, quiz).length;
  return (
    <section className="staff-opener staff-cards" aria-label="Tonight's cards">
      <div className="label">Tonight's cards</div>
      <p className="small">{closed ? 'Closed at ' + timeOf(closed.at) + '. Phones lay out only the open ones.' : 'All open. Close one the night has no room for.'}</p>
      <Said>{closed ? 'Closed tonight: ' + CARDS.filter((c) => shut.includes(c.id)).map((c) => c.label).join(', ') + '.' : ''}</Said>
      {CARDS.map((c) => {
        const isShut = shut.includes(c.id);
        if (c.id === 'guess' && !quiz && !isShut) {
          return (
            <div key={c.id} className="staff-line staff-card-row">
              <span className="body">{c.label}</span>
              <span className="small">no quiz tonight</span>
            </div>
          );
        }
        return (
          <div key={c.id} className="staff-line staff-card-row">
            <span className="body">{c.label}</span>
            <span className="small">{isShut ? 'closed tonight' : 'open'}</span>
            {isShut ? (
              <button type="button" className="btn-s" onClick={() => set(shut.filter((id) => id !== c.id))}>OPEN</button>
            ) : asking === c.id && stillOpen > 1 ? (
              <span className="staff-line" role="group" aria-label={'Close ' + c.label + '?'}>
                <span className="small">Whoever shows it goes off.</span>
                <button type="button" className="btn-s" onClick={() => set([...shut, c.id])}>CLOSE IT</button>
                <button type="button" className="btn-s" onClick={() => setAsking(null)}>KEEP</button>
              </span>
            ) : (
              <button type="button" className="btn-s" disabled={stillOpen <= 1} onClick={() => setAsking(c.id)}
                aria-label={'Close ' + c.label + ' for tonight'}>CLOSE</button>
            )}
          </div>
        );
      })}
      <CardPlans key={shut.join()} plans={plans} shut={shut} quiz={quiz} onPlan={onPlan} onDrop={onDrop} />
    </section>
  );
}

function TimesPanel({ times, listed, onSet }) {
  const now = times ? fiveOf(times) : fiveOf(listed);
  // A draft remembers which times it was made from, so a move from another staff screen meanwhile is said, not lost.
  const [draft, setDraftFive] = useState(null);
  const setDraft = (five) => setDraftFive((d) => five && { five, from: d ? d.from : times?.at ?? null });
  const shown = draft?.five || now;
  const movedMeanwhile = draft && draft.from !== (times?.at ?? null);
  const changed = Object.keys(TIME_NAMES).some((k) => shown[k] !== now[k]);
  const ok = inOrder(shown);
  const save = (e) => {
    e.preventDefault();
    if (!changed || !ok) return;
    onSet(shown);
    setDraft(null);
  };
  return (
    <section className="staff-opener staff-times" aria-label="Show times">
      <div className="label">Show times</div>
      <p className="small">{times ? 'Moved at ' + timeOf(times.at) + '. Every phone shows these.' : 'As listed. Move them if the night runs late.'}</p>
      <Said>{times ? 'Times moved. Every phone shows them.' : ''}</Said>
      <form className="staff-form" onSubmit={save}>
        {Object.entries(TIME_NAMES).map(([k, name]) => (
          <div key={k} className="staff-time-row">
            <label className="body" htmlFor={'time-' + k}>{name}</label>
            <input id={'time-' + k} className="staff-input tnum" type="time" value={shown[k]} required
              onChange={(e) => setDraft({ ...shown, [k]: e.target.value })} />
            <button type="button" className="btn-s" aria-label={name + ' and after, 5 minutes earlier'}
              onClick={() => setDraft(shiftFrom(shown, k, -5))}>−5</button>
            <button type="button" className="btn-s" aria-label={name + ' and after, 5 minutes later'}
              onClick={() => setDraft(shiftFrom(shown, k, 5))}>+5</button>
          </div>
        ))}
        {!ok ? <p className="small staff-error" role="alert">Each time has to come after the one above it.</p> : null}
        {movedMeanwhile ? (
          <p className="small staff-error" role="alert">
            {times ? 'Another screen moved the times at ' + timeOf(times.at) + '.' : 'Another screen put the times back as listed.'} SAVE
            TIMES puts these instead; UNDO shows theirs.
          </p>
        ) : null}
        <div className="staff-line">
          <button type="submit" className="btn-s" disabled={!changed || !ok}>SAVE TIMES</button>
          {draft ? <button type="button" className="btn-s" onClick={() => setDraft(null)}>UNDO</button> : null}
          {times && !draft ? <button type="button" className="btn-s" onClick={() => onSet(null)}>BACK AS LISTED</button> : null}
        </div>
      </form>
    </section>
  );
}

export default function Staff() {
  const [shows, setShows] = useState([]);
  const [session, setSession] = useState(readSession);
  const [venue, setVenue] = useState(() => readSession()?.venue || '');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('connecting');
  const [lost, setLost] = useState(0);   // since when this page has not reached the relay, once that is worth saying
  const [reports, setReports] = useState(null);
  const [opener, setOpener] = useState(undefined);   // FIRST SONG?'s answer as the relay holds it: undefined until told
  const [notice, setNotice] = useState(undefined);   // the notice standing, as the relay holds it: undefined until told
  const [noticeWait, setNoticeWait] = useState(0);   // seconds before a new one may go, once one was sent too soon
  const [times, setTimes] = useState(undefined);     // tonight's times as moved, null as listed: undefined until told
  const [quiz, setQuiz] = useState(true);   // whether tonight's show has a quiz: LET'S GUESS is shut all night without one
  const [closed, setClosed] = useState(undefined);   // the cards closed tonight ({ cards, at }), null for none: undefined until told
  const [plans, setPlans] = useState(undefined);     // notices waiting for their time: undefined until told
  const [planFull, setPlanFull] = useState(false);   // the relay did not keep the last one
  const [pulse, setPulse] = useState(null);
  const [tab, setTab] = useState('reports');
  // Arrow keys go along the tabs, as they do in any row of them.
  const turnTab = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex(([id]) => id === tab) + by + TABS.length) % TABS.length][0];
    setTab(next);
    document.getElementById('tabof-' + next)?.focus();
  };
  const toDo = (reports ?? []).filter((r) => !r.help && !r.handledAt).length;
  const [showing, setShowing] = useState('all');   // which reports the list shows
  const [board, setBoard] = useState(undefined);
  const [unsure, setUnsure] = useState(null);   // { at, words }: what was tapped as the line went, and may not have been sent
  const [older, setOlder] = useState(false);   // a newer build of this page is out
  const [cardPlans, setCardPlans] = useState([]);   // [{ cards, at }]: closed from then on
  const [log, setLog] = useState([]);   // what the team changed tonight
  const [loudRead, setLoudRead] = useState(null);   // { read, here }: how many put the important notice away, as counts
  const [paused, setPaused] = useState(undefined);   // { at } while the app is paused here
  const [seated, setSeated] = useState(undefined);
  const [wristbands, setWristbands] = useState(null);
  const [places, setPlaces] = useState(undefined);
  const [quietTill, setQuietTill] = useState(undefined);
  const [quietNext, setQuietNext] = useState(null);
  const [keeping, setKeeping] = useState(null);   // { lost, since }: tonight's memory is gone, or is not being saved
  const [lostSeen, setLostSeen] = useState(0);
  const [awake, setAwake] = useState(false);   // this screen kept on, for a tablet at the desk
  useEffect(() => (awake ? holdScreen() : undefined), [awake]);
  const [written, setWritten] = useState(null);   // the questions staff wrote; null where the show has its own
  const [devices, setDevices] = useState(0);   // how many are signed in here tonight
  const [tried, setTried] = useState(null);   // the last test alert: { at, devices }
  const [handed, setHanded] = useState(null);   // [{ id, text, at }]
  const [waits, setWaits] = useState(null);   // [{ place, level, at }]
  const [info, setInfo] = useState(undefined);       // GOOD TO KNOW, as the relay holds it: undefined until told
  const [lang, setLanguage] = useState(langNow);
  const [teamName, setTeamName] = useState(staffName);
  const nameMe = (n) => { keepStaffName(n); setTeamName(n); };
  const [device, setDevice] = useState(deviceName);   // what this page calls itself beside the others, for ON THE WAY
  const [onlyUrgent, setOnlyUrgent] = useState(urgentOnly);
  const only = useRef(onlyUrgent);
  only.current = onlyUrgent;
  const [flash, setFlash] = useState(0);
  const [hearing, setHearing] = useState(false);
  const [notify, setNotify] = useState(() => startState({
    secure: window.isSecureContext, sw: 'serviceWorker' in navigator, push: 'PushManager' in window,
    standalone: navigator.standalone, permission: window.Notification?.permission,
  }));
  const [reg, setReg] = useState(null);        // the staff worker's registration, once active
  const [pushKey, setPushKey] = useState('');   // the relay's public key, from its sign-in answer
  const waiting = useRef(false);   // a passcode is on its way
  waiting.current = pending;
  const line = useRef(null);
  const sessionRef = useRef(session);
  const regRef = useRef(null);
  const seen = useRef(null);    // the ids of the last list, or null before the first
  const audio = useRef(null);

  const loadShows = useCallback(() => {
    fetch('/api/shows').then((r) => r.json()).then((list) => {
      const all = Array.isArray(list) ? list : [];
      setShows(all);
      setVenue((v) => v || all[0]?.id || '');
    }).catch(() => {});
  }, []);
  // With the page, and with the line if there was no signal then.
  const noShows = useRef(true);
  noShows.current = !shows.length;
  useEffect(loadShows, [loadShows]);
  useEffect(() => { if (status === 'live' && noShows.current) loadShows(); }, [status, loadShows]);

  // On screen, the list is in front of them: this device's report notifications go.
  const clearNotices = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    for (const tag of [NOTICE_TAG, NOTICE_TAG + '-test']) regRef.current?.getNotifications({ tag }).then((all) => all.forEach((n) => n.close())).catch(() => {});
  }, []);

  const onMessage = useCallback((m) => {
    if (m.t === 'staff') {
      setPending(false);
      if (m.ok) {
        const s = { venue: m.venue, token: m.token };
        writeSession(s, isKept());
        sessionRef.current = s;
        setSession(s);
        setPushKey(typeof m.push === 'string' ? m.push : '');
        setError('');
        setCode('');
        return;
      }
      // Signed out by a fault, not by anybody: a tablet nobody is looking at says so by sound.
      if (m.why === 'lost' && sessionRef.current && audio.current?.state === 'running') chime(audio.current);
      writeSession(null);
      nameMe('');
      setDevice(deviceName(true));   // whoever signs in here next is not on the way to anybody
      sessionRef.current = null;
      seen.current = null;
      setSession(null);
      setReports(null);
      setCode('');
      setError(REFUSED[m.why] || REFUSED['bad staff']);
      return;
    }
    if (m.t === 'push') {
      // Taken: the sign-in is kept on the device until 06:00, so a tap on a notification finds it signed in.
      if (m.ok && sessionRef.current) writeSession(sessionRef.current, true);
      setNotify(m.ok ? 'on' : 'refused');
      return;
    }
    if (m.t === 'keeping') { setKeeping(m.keeping && typeof m.keeping === 'object' ? m.keeping : null); return; }
    if (m.t === 'opener') {
      setOpener(m.opener && typeof m.opener.track === 'string' ? m.opener : null);
      return;
    }
    if (m.t === 'notice') {
      setNotice(m.notice && typeof m.notice.text === 'string' ? m.notice : null);
      setNoticeWait(Number.isInteger(m.wait) && m.wait > 0 ? m.wait : 0);
      return;
    }
    if (m.t === 'quiz') {
      setQuiz(m.quiz !== false);
      return;
    }
    if (m.t === 'closed') {
      setClosed(m.closed && Array.isArray(m.closed.cards) ? m.closed : null);
      return;
    }
    if (m.t === 'plans') {
      setPlans(Array.isArray(m.plans) ? m.plans : []);
      setPlanFull(false);
      return;
    }
    if (m.t === 'quietSet') { setQuietTill(Number.isFinite(m.quietSet) ? m.quietSet : null); return; }
    if (m.t === 'build') { setOlder(isOlder(m)); return; }
    if (m.t === 'cardPlans') { setCardPlans(Array.isArray(m.cardPlans) ? m.cardPlans : []); return; }
    if (m.t === 'log') { setLog(Array.isArray(m.log) ? m.log : []); return; }
    if (m.t === 'board') { setBoard(Array.isArray(m.board) ? m.board : []); return; }
    if (m.t === 'quietNext') { setQuietNext(Number.isFinite(m.quietNext?.at) ? m.quietNext : null); return; }
    if (m.t === 'tryAlert') {
      setTried({ at: m.at, devices: m.devices });
      setFlash((n) => n + 1);
      if (audio.current?.state === 'running') chime(audio.current);
      return;
    }
    if (m.t === 'written') { setWritten(Array.isArray(m.written) ? m.written : null); return; }
    if (m.t === 'devices') { setDevices(Number.isInteger(m.devices) ? m.devices : 0); return; }
    if (m.t === 'loudRead') { setLoudRead(m.loudRead?.read ? m.loudRead : null); return; }
    if (m.t === 'paused') { setPaused(Number.isFinite(m.paused?.at) ? m.paused : null); return; }
    if (m.t === 'seated') { setSeated(m.seated === true); return; }
    if (m.t === 'wristbands') { setWristbands(m.wristbands?.on ? m.wristbands : null); return; }
    if (m.t === 'places') { setPlaces(Array.isArray(m.places?.all) ? m.places : undefined); return; }
    if (m.t === 'handed') { setHanded(Array.isArray(m.handed) ? m.handed : []); return; }
    if (m.t === 'waits') { setWaits(Array.isArray(m.waits) ? m.waits : []); return; }
    if (m.t === 'info') { setInfo(Array.isArray(m.info) ? m.info : []); return; }
    if (m.t === 'plan') { setPlanFull(m.ok === false); return; }
    if (m.t === 'pulse') { setPulse(m.pulse && typeof m.pulse === 'object' ? m.pulse : null); return; }
    if (m.t === 'times') {
      setTimes(m.times && typeof m.times === 'object' ? m.times : null);
      // The venue list names moved times, so once they are back as listed it is asked again for the listed ones.
      if (!m.times) loadShows();
      return;
    }
    if (m.t === 'reports' && Array.isArray(m.reports)) {
      const fresh = freshIds(seen.current, m.reports);
      seen.current = new Set(m.reports.map(callOf));
      setReports(m.reports);
      clearNotices();
      if (fresh.length) {
        setFlash((n) => n + 1);
        const heard = !only.current || m.reports.some((r) => fresh.includes(r.id) && isUrgent(r));
        if (heard && audio.current?.state === 'running') chime(audio.current);
      }
    }
  }, [clearNotices]);

  useEffect(() => {
    if (status === 'live') { setLost(0); return undefined; }
    const at = Date.now();
    const t = setTimeout(() => setLost((was) => was || at), LOST_AFTER_MS);
    // A tablet nobody is looking at says it once by sound too, since it would sound for nothing else now.
    const loud = setTimeout(() => { if (sessionRef.current && audio.current?.state === 'running') chime(audio.current); }, LOST_CHIME_MS);
    return () => { clearTimeout(t); clearTimeout(loud); };
  }, [status === 'live']);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const l = connectStaff({
      onOpen: () => {
        const s = sessionRef.current;
        if (s) l.send({ t: 'staff', venue: s.venue, token: s.token });
      },
      onMessage,
      onUnsure: (list) => setUnsure({ at: Date.now(), words: list.map((m) => m.text).filter((t) => typeof t === 'string' && t.trim()) }),
      onStatus: (s) => {
        setStatus(s);
        if (s !== 'live' && waiting.current) { setPending(false); setError('The line dropped before an answer came. Send the passcode again.'); }
      },
    });
    // A tap that cannot be sent says so at once: staff must not take it as done.
    line.current = { ...l, send: (m) => { const ok = l.send(m); if (!ok) setLost((at) => at || Date.now()); return ok; } };
    return () => l.close();
  }, [onMessage]);

  // A browser plays sound only after a tap on the page: the first one opens it.
  useEffect(() => {
    const unlock = () => {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audio.current) {
          audio.current = new Ctx();
          // A call, or a locked screen, can take the sound away again: said, and the next tap brings it back.
          audio.current.onstatechange = () => setHearing(audio.current.state === 'running');
        }
        audio.current.resume().then(() => setHearing(audio.current.state === 'running')).catch(() => {});
      } catch { /* no sound here */ }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    // Back on screen, some browsers let it go on with no tap.
    const back = () => { if (document.visibilityState === 'visible' && audio.current && audio.current.state !== 'running') audio.current.resume().catch(() => {}); };
    document.addEventListener('visibilitychange', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // The staff worker, on every load where the browser has one.
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return undefined;
    let gone = false;
    registerWorker().then((r) => { if (!gone) { regRef.current = r; setReg(r); } }).catch(() => {});
    return () => { gone = true; };
  }, []);

  useEffect(() => {
    document.addEventListener('visibilitychange', clearNotices);
    return () => document.removeEventListener('visibilitychange', clearNotices);
  }, [clearNotices]);

  // Its notifications are in the language the page is read in, from the next one on.
  const said = useRef(lang);
  useEffect(() => {
    if (said.current === lang) return;
    said.current = lang;
    if (notify === 'on') reg?.pushManager.getSubscription().then((sub) => { if (sub) offer(sub); }).catch(() => {});
  }, [lang]);   // eslint-disable-line react-hooks/exhaustive-deps

  const flipUrgent = (on) => {
    keepUrgentOnly(on);
    setOnlyUrgent(on);
    only.current = on;
    if (notify === 'on') reg?.pushManager.getSubscription().then((sub) => { if (sub) offer(sub); }).catch(() => {});
  };

  /** Hands this device's subscription to the relay; its answer says whether they are on. */
  const offer = useCallback((sub) => {
    if (line.current?.send({ t: 'push', sub: sub.toJSON(), lang: langNow(), ...(only.current ? { urgent: true } : {}) })) setNotify((n) => (n === 'on' ? n : 'asking'));
  }, []);

  // Every sign-in turns notifications on by itself where they were on before: the browser's subscription, made
  // again if it was made under another key, goes to the relay with no tap.
  useEffect(() => {
    if (!session || !pushKey || !reg || window.Notification?.permission !== 'granted') return undefined;
    let gone = false;
    (async () => {
      let sub = await reg.pushManager.getSubscription();
      if (sub && !sameKey(sub, pushKey)) {
        await sub.unsubscribe().catch(() => {});
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(pushKey) });
      if (!gone) offer(sub);
    })().catch(() => { if (!gone) setNotify('off'); });
    return () => { gone = true; };
  }, [session, pushKey, reg, offer]);

  const label = (id) => {
    const s = shows.find((x) => x.id === id);
    return s ? s.venue + ' · ' + s.act : id;
  };
  const open = reports ? openCount(reports) : 0;
  useEffect(() => {
    document.title = session ? titleFor(label(session.venue), open) : 'Staff · On The Beat';
  });

  const signIn = (e) => {
    e.preventDefault();
    if (!venue || !code || pending) return;
    setError('');
    if (!line.current?.send({ t: 'staff', venue, code })) { setError('Not connected yet. Try again in a moment.'); return; }
    setPending(true);
  };
  const notifyThis = () => {
    if (!reg || !pushKey) return;
    setNotify('asking');
    // iOS takes a permission request only from a tap: subscribe() comes before anything is awaited.
    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(pushKey) }).then(offer).catch(() => {
      const p = window.Notification?.permission;
      setNotify(p === 'denied' ? 'blocked' : p === 'granted' ? 'refused' : 'off');
    });
  };
  const signOut = async () => {
    line.current?.send({ t: 'signout' });
    // The browser's subscription goes too, so a sign-out the relay never hears still stops the pushes.
    const sub = await reg?.pushManager.getSubscription().catch(() => null);
    await Promise.race([sub?.unsubscribe().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    writeSession(null);
    keepStaffName('');   // whoever signs in next is somebody else
    location.reload();
  };
  // A card that comes or goes moves the others under the finger: for a moment no card takes a tap, or it would be said of
  // somebody else that they are being helped.
  const order = reports ? [...calledOff(reports).map((r) => 'ok' + r.id), ...reports.filter((r) => r.help && !r.handledAt).map((r) => r.id)].join() : '';
  const moved = useRef({ order, at: 0 });
  if (moved.current.order !== order) moved.current = { order, at: moved.current.order ? Date.now() : 0 };
  const steady = (e) => { if (Date.now() - moved.current.at < STEADY_MS) { e.preventDefault(); e.stopPropagation(); } };
  const mark = (r) => line.current?.send({ t: 'handled', id: r.id, on: !r.handledAt });
  const out = reports ? leftOut(reports, showing, teamName) : { n: 0 };   // what the filter keeps from this list
  const langs = (
    <span className="langs" role="group" aria-label="Language">
      {LANGS.map(([id, name]) => (
        <button key={id} type="button" translate="no" lang={langTag(id)} aria-pressed={lang === id}
          onClick={() => { keepStaffLang(id); setLang(id); setLanguage(id); }}>{name}</button>
      ))}
    </span>
  );

  if (session) {
    return (
      <main className="staff">
        <header key={flash} className={'staff-top' + (flash ? ' flash' : '')}>
          <div style={{ minWidth: 0 }}>
            <h1 className="h2">{label(session.venue)}</h1>
            <div className="small">
              {reports ? open + ' open' : 'signing in…'} · {status === 'live' ? 'live' : 'reconnecting…'}
            </div>
            {keeping?.since ? <div className="small staff-error">Not being saved</div> : null}
          </div>
          <span className="staff-line">{langs}<button type="button" className="btn-s" onClick={signOut}>SIGN OUT</button></span>
          {lost ? (
            <div className="staff-lost" role="alert">
              <strong>{'Not connected since ' + timeOf(lost) + '.'}</strong> <span>New reports are not shown here, and nothing you tap is sent. Check this device’s signal, and use another one meanwhile.</span>
            </div>
          ) : null}
          {paused ? (
            <div className="staff-lost" role="status">
              <strong>{'The app is paused since ' + timeOf(paused.at) + '.'}</strong> <span>Every phone here says so.</span>{' '}
              <button type="button" className="btn-s" style={{ color: '#000', borderColor: '#000' }} onClick={() => line.current?.send({ t: 'pause', on: false })}>LET IT GO ON</button>
            </div>
          ) : null}
          {unsure ? (
            <div className="staff-lost" role="alert">
              <strong>{'What you did at ' + timeOf(unsure.at) + ' may not have been sent.'}</strong> <span>Look below before you do it again.</span>
              {unsure.words.map((t, i) => <p key={i} translate="no" style={{ margin: '6px 0 0' }}>{t}</p>)}
              <button type="button" className="btn-s" style={{ marginTop: 8, color: '#000', borderColor: '#000' }} onClick={() => setUnsure(null)}>OK</button>
            </div>
          ) : null}
          {older && !lost ? (
            <div className="staff-line" role="status">
              <span className="small">There is a newer version of this page. You stay signed in.</span>
              <button type="button" className="btn-s" onClick={() => location.reload()}>LOAD IT</button>
            </div>
          ) : null}
        </header>
        {/* Not in the bar, which stays: on a small phone these two covered two thirds of the screen. */}
        {keeping?.lost && lostSeen !== keeping.lost ? (
          <div className="staff-lost" role="alert">
            <strong>{'The app started again at ' + timeOf(keeping.lost) + ' without tonight’s memory.'}</strong> <span>Reports from before that are not listed. Phones that are open send their asks for help again by themselves. Walk the room once for anyone whose phone is off.</span>
            <button type="button" className="btn-s" style={{ marginTop: 8, color: '#000', borderColor: '#000' }} onClick={() => setLostSeen(keeping.lost)}>OK</button>
          </div>
        ) : null}
        {keeping?.since ? (
          <div className="staff-lost" role="alert">
            <strong>{'Tonight has not been saved since ' + timeOf(keeping.since) + '.'}</strong> <span>Everything works. If the app starts again before this line goes, the reports here are lost: write down what is still open.</span>
          </div>
        ) : null}
        {/* Before anything there is to set up: on a phone it was below the first screen. */}
        {reports ? calledOff(reports).map((r) => (
          <div key={'ok-' + r.id} className="staff-report" role="status">
            <div className="staff-line"><span className="staff-time">{timeOf(r.okAt)}</span><span className="h2">They say they are OK now</span></div>
            {(r.going ?? []).filter((g) => g.who !== device).map((g) => <p key={g.who} className="body">{g.by ? <strong translate="no">{g.by}</strong> : <span>Somebody on another device</span>} <span>was on the way to them.</span></p>)}
            {!r.going?.length || r.going.some((g) => g.who === device) ? <p className="body">You were on the way to them. If something seems wrong, go and look all the same.</p> : null}
            {r.low ? <p className="body staff-error">They had asked without it showing: somebody near them may have made them say so.</p> : null}
            <div className="small">{r.fromNow === 'left' ? 'Their phone is out of reach now. They may still be here.' : 'now ' + r.fromNow}</div>
          </div>
        )) : null}
        {reports ? reports.filter((r) => r.help && !r.handledAt).map((r) => (
          <article key={r.id} className="staff-report help" role="alert" onClickCapture={steady}>
            <div className="staff-line">
              <span className="staff-time">{timeOf(r.at)}</span>
              <span className="h2">Someone needs help</span>
              {kindLine(r) ? <span className="body">{kindLine(r)}</span> : null}
            </div>
            <div className="body">{r.fromNow === 'left' ? 'Their phone is out of reach now. They may still be here.' : 'now ' + r.fromNow}</div>
            {r.fromNow === 'left' && r.fromLast ? <div className="body">{'last ' + r.fromLast}</div> : null}
            {r.fromThen && r.fromThen !== r.fromNow ? <div className="small">{'asked from ' + r.fromThen}</div> : null}
            {r.why ? <p className="staff-why body" translate="no">{r.why}</p> : null}
            {r.wordsAt ? <p className="small staff-error">{'Changed by them at ' + timeOf(r.wordsAt) + '.'}</p> : null}
            {r.again && !r.comingAt && !r.takenBy ? <p className="small staff-error">Nobody has answered yet.</p> : null}
            {r.low ? <p className="body staff-error">They asked without it showing: somebody near them may be the reason. Walk over as if by chance, and do not say that they asked.</p> : null}
            <p className="small">{r.comingAt && r.low ? 'Since ' + timeOf(r.comingAt) + ' their screen says “question seen”.' : r.comingAt ? 'They were told at ' + timeOf(r.comingAt) + ' that someone is on the way.' : r.low ? 'Their screen says only “question sent”.' : 'Their screen says they asked. Look for them there.'}</p>
            {r.low ? <p className="small">What you write stays closed on their phone until they tap it.</p> : null}
            <div className="staff-line">
              <GoingButtons report={r} device={device} name={teamName} onName={nameMe} onSay={(m) => line.current?.send({ t: 'coming', id: r.id, who: device, by: teamName, ...m })} />
              <button type="button" className="btn-s" onClick={() => mark(r)}>HANDLED</button>
              <TakeButton report={r} name={teamName} onName={nameMe} onTake={(by, was) => line.current?.send({ t: 'take', id: r.id, by, was })} />
            </div>
            {r.fromNow === 'left' ? <p className="small">What you write now reaches them only if their phone comes back.</p> : null}
            <ReplyBox report={r} onSend={(text) => line.current?.send({ t: 'reply', id: r.id, text })} />
            <TeamNote report={r} onSave={(text) => line.current?.send({ t: 'note', id: r.id, text })} />
          </article>
        )) : null}
        {!hearing ? <p className={'staff-note small' + (audio.current ? ' staff-error' : '')} role="status">{audio.current ? 'This device has stopped sounding. Tap anywhere to hear new reports again.' : 'Tap anywhere to hear new reports.'}</p> : null}
        {notify === 'off' ? (
          <button type="button" className="btn-s staff-notify" onClick={notifyThis} disabled={!reg || !pushKey}>{NOTIFY_WORDS.off}</button>
        ) : <p className="staff-note small">{NOTIFY_WORDS[notify]}</p>}
        <label className="staff-line staff-note"><input type="checkbox" checked={onlyUrgent} onChange={(e) => flipUrgent(e.target.checked)} /><span className="small">Sound and notify this device for urgent reports only. If every device here says so, they are all still notified of every report.</span></label>
        <p className="staff-note small">
          <span>Poster for a screen here:</span>{' '}
          {[['', 'English'], ['?lang=zh', '简体'], ['?lang=hant', '繁體'], ['?lang=both', 'both in turn']].map(([q, name]) => (
            <a key={name} className="staff-link" href={'/poster/' + encodeURIComponent(session.venue) + q} target="_blank" rel="noreferrer">{name}</a>
          ))}
          <br /><span>Sheets to print, in English and Chinese:</span>{' '}
          <a className="staff-link" href={'/poster/' + encodeURIComponent(session.venue) + '?sheet=join'} target="_blank" rel="noreferrer">for the doors</a>{' '}
          <a className="staff-link" href={'/poster/' + encodeURIComponent(session.venue) + '?sheet=help'} target="_blank" rel="noreferrer">for the toilets: getting help</a>{' '}
          <a className="staff-link" href={'/poster/' + encodeURIComponent(session.venue) + '?sheet=band'} target="_blank" rel="noreferrer">where wristbands are lent</a>{' '}
          <a className="staff-link" href={'/poster/' + encodeURIComponent(session.venue) + '?sheet=cards'} target="_blank" rel="noreferrer">ten cards to hand out</a>
        </p>
        <div className="staff-line staff-note">
          <button type="button" className="btn-s" onClick={() => line.current?.send({ t: 'tryAlert' })}>TRY THE ALERT</button>
          <span className="small" role="status">{tried ? <><span>Sent at {timeOf(tried.at)} to every staff page open here.</span> <span>Devices with notifications on: {tried.devices}.</span></>
            : 'Before doors: every staff device here should flash, sound and show a notification.'}</span>
        </div>
        {navigator.wakeLock ? (
          <label className="staff-line staff-note"><input type="checkbox" checked={awake} onChange={(e) => setAwake(e.target.checked)} /><span className="small">Keep this screen on while the page is open.</span></label>
        ) : null}
        {devices > 1 ? <DevicesLine n={devices} onOthers={() => line.current?.send({ t: 'signoutOthers' })} /> : null}
        {reports && info !== undefined ? <ReadyPanel list={readyList({ notify, tried, show: shows.find((s) => s.id === session.venue), times, info, places, wristbands })} onGo={setTab} /> : null}
        <StandingPanel list={standingList({ paused, notice, quietTill, quietNext, seated, closed, cardPlans, places, plans, wristbands })} timeOf={timeOf} onGo={setTab} />
        <div className="staff-tabs" role="tablist" aria-label="Staff page" onKeyDown={turnTab}>
          {TABS.map(([id, name]) => (
            <button key={id} type="button" role="tab" id={'tabof-' + id} aria-controls={'tab-' + id} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
              <span>{name}</span>{id === 'reports' && toDo ? <span className="staff-todo tnum">{toDo}</span> : null}
            </button>
          ))}
        </div>
        <div className="staff-tab" role="tabpanel" id="tab-reports" aria-labelledby="tabof-reports" hidden={tab !== 'reports'}>
        {board !== undefined ? (
          <BoardPanel board={board} name={teamName} onName={nameMe}
            onAdd={(text, by) => line.current?.send({ t: 'board', text, by })} onDrop={(id) => line.current?.send({ t: 'board', drop: id })} />
        ) : null}
        <HoldPanel />
        <DrillPanel />
        {reports && !reports.length ? <p className="staff-note small">No reports tonight.</p> : null}
        {reports && reports.length > 3 ? (
          <div className="staff-line" role="group" aria-label="Which reports to show">
            {[['all', 'ALL'], ['open', 'TO DO'], ...(teamName ? [['mine', 'MINE']] : [])].map(([id, name]) => (
              <button key={id} type="button" className="btn-s" aria-pressed={showing === id} onClick={() => setShowing(id)}>{name}</button>
            ))}
            {showing.startsWith('P-') ? <button type="button" className="btn-s" aria-pressed="true" onClick={() => setShowing('all')}>{showing + ' ×'}</button> : null}
            {byArea(reports).map(([area, n]) => (
              <button key={area} type="button" className="btn-s" aria-pressed={showing === 'at:' + area} onClick={() => setShowing(showing === 'at:' + area ? 'all' : 'at:' + area)}><span>{area}</span> <span className="tnum">{n}</span></button>
            ))}
          </div>
        ) : null}
        {out.n ? (
          <div className="staff-line staff-note" role="status">
            <span className={'small' + (out.urgent ? ' staff-error' : '')}><span>{out.n === 1 ? '1 open report is not in this list.' : out.n + ' open reports are not in this list.'}</span>{out.urgent ? <> <strong>{out.n === 1 ? 'It cannot wait.' : 'One of them cannot wait.'}</strong></> : null}</span>
            <button type="button" className="btn-s" onClick={() => setShowing('all')}>SHOW ALL</button>
          </div>
        ) : null}
        {reports ? shownBy(ordered(reports), showing, teamName).filter((r) => !r.help || r.handledAt).map((r) => (
          <article key={r.id} className={'staff-report' + (r.handledAt ? ' done' : '')}>
            <div className="staff-line">
              <span className="staff-time">{timeOf(r.at)}</span>
              <span className="body">{whoLine(r)}</span>
              {kindLine(r) ? <span className="staff-kind">{kindLine(r)}</span> : null}
              {isRepeated(r) && !r.handledAt ? <span className="staff-kind">more than one person</span> : null}
              {r.again && !r.handledAt && !r.takenBy && !r.reply ? <span className="small staff-error">Nobody has taken this yet.</span> : null}
            </div>
            <div className="small">{whereLine(r)}</div>
            {r.help && r.okAt ? <p className="small">{'They said at ' + timeOf(r.okAt) + ' that they are OK now.'}</p> : null}
            {r.why ? <p className="staff-why body" translate="no">{r.why}</p> : null}
            {r.wrote ? (
              <div className="staff-wrote">
                <span className="small">What they wrote to the person who reported them, who chose to show it:</span>
                {r.wrote.map((m) => <p key={m.at} className="staff-why body"><span className="staff-time">{timeOf(m.at)}</span> <span translate="no">{m.text}</span></p>)}
              </div>
            ) : null}
            {(r.more ?? []).map((m) => <p key={m.at} className="staff-why body"><span className="staff-time">{timeOf(m.at)}</span> <span translate="no">{m.text}</span></p>)}
            <div className="staff-line">
              <button type="button" className="btn-s" onClick={() => mark(r)}>{r.handledAt ? 'REOPEN' : 'HANDLED'}</button>
              {r.handledAt ? null : <TakeButton report={r} name={teamName} onName={nameMe} onTake={(by, was) => line.current?.send({ t: 'take', id: r.id, by, was })} />}
              {r.about && r.times > 1 && showing !== r.about ? <button type="button" className="btn-s" onClick={() => setShowing(r.about)}>ALL ABOUT THEM</button> : null}
              {r.about ? <WipeButton report={r} onWipe={() => line.current?.send({ t: 'wipe', id: r.id })} /> : null}
              {r.about ? <BenchButton report={r} onBench={(on) => line.current?.send({ t: 'bench', id: r.id, on })} /> : null}
            </div>
            {!r.handledAt ? <ReplyBox report={r} onSend={(text) => line.current?.send({ t: 'reply', id: r.id, text })} /> : null}
            <TeamNote report={r} onSave={(text) => line.current?.send({ t: 'note', id: r.id, text })} />
          </article>
        )) : null}
        </div>
        <div className="staff-tab" role="tabpanel" id="tab-show" aria-labelledby="tabof-show" hidden={tab !== 'show'}>
        {paused !== undefined ? <PausePanel paused={paused} onSet={(on) => line.current?.send({ t: 'pause', on })} /> : null}
        {notice !== undefined ? (
          <NoticePanel notice={notice} read={loudRead} wait={noticeWait}
            onSend={(text, zh, loud) => { setNoticeWait(0); line.current?.send({ t: 'notice', text, ...(zh ? { zh } : {}), ...(loud ? { loud: true } : {}) }); }} />
        ) : null}
        {plans !== undefined ? (
          <PlansPanel plans={plans} full={planFull}
            onPlan={(text, at, zh) => line.current?.send({ t: 'plan', text, at, ...(zh ? { zh } : {}) })} onDrop={(id) => line.current?.send({ t: 'plan', drop: id })} />
        ) : null}
        {times !== undefined ? (
          <TimesPanel times={times} listed={shows.find((x) => x.id === session.venue)}
            onSet={(next) => line.current?.send({ t: 'times', times: next })} />
        ) : null}
        {opener !== undefined ? (
          <OpenerPanel opener={opener} setlist={shows.find((x) => x.id === session.venue)?.setlist}
            onName={(track) => line.current?.send({ t: 'opener', track })} />
        ) : null}
        {written ? <QuizPanel key={session.venue} venue={session.venue} kept={written} onSet={(list) => line.current?.send({ t: 'written', list })} /> : null}
        </div>
        <div className="staff-tab" role="tabpanel" id="tab-room" aria-labelledby="tabof-room" hidden={tab !== 'room'}>
        {pulse ? <PulsePanel pulse={pulse} /> : null}
        {quietTill !== undefined ? <QuietPanel till={quietTill} next={quietNext} onSet={(mins) => line.current?.send({ t: 'quietSet', mins })}
          onPlan={(mins, at) => line.current?.send({ t: 'quietSet', mins, at })} /> : null}
        {seated !== undefined ? <SeatedPanel on={seated} onSet={(on) => line.current?.send({ t: 'seated', on })} /> : null}
        {closed !== undefined ? (
          <CardsPanel closed={closed} quiz={quiz} plans={cardPlans} onSet={(cards) => line.current?.send({ t: 'closed', cards })}
            onPlan={(cards, at) => line.current?.send({ t: 'cardPlan', cards, at })} onDrop={(at) => line.current?.send({ t: 'cardPlan', drop: true, at })} />
        ) : null}
        {places ? <PlacesPanel places={places} onSet={(shut, easy, quieter, staffed) => line.current?.send({ t: 'places', shut, easy, quieter, staffed })} onFind={(spot, text) => line.current?.send({ t: 'find', spot, text })} /> : null}
        {waits ? <WaitsPanel waits={waits} onSet={(place, level) => line.current?.send({ t: 'wait', place, level })} /> : null}
        {handed ? <HandedPanel handed={handed} onAdd={(text) => line.current?.send({ t: 'handed', text })} onDrop={(id) => line.current?.send({ t: 'handed', drop: id })} /> : null}
        {info !== undefined ? <InfoPanel info={info} onSave={(topic, text) => line.current?.send({ t: 'info', topic, text })} /> : null}
        {wristbands ? <BackPanel wristbands={wristbands} onAsk={(where) => line.current?.send({ t: 'bandsBack', where })} /> : null}
        <LogPanel log={log} timeOf={timeOf} />
        </div>
      </main>
    );
  }

  return (
    <main className="staff staff-in">
      <div className="staff-line" style={{ justifyContent: 'space-between' }}><h1 className="h1">Staff</h1>{langs}</div>
      <p className="small">Reports from people at your venue, as they come in. Names, contacts and who reported are never shown.</p>
      <form className="staff-form" onSubmit={signIn}>
        <label className="label" htmlFor="venue">Venue</label>
        {shows.length ? (
          <select id="venue" className="staff-input" value={venue} onChange={(e) => setVenue(e.target.value)}>
            {shows.map((s) => <option key={s.id} value={s.id}>{s.venue + ' · ' + s.act}</option>)}
          </select>
        ) : (
          <input id="venue" className="staff-input" value={venue} onChange={(e) => setVenue(e.target.value)}
            placeholder="the venue's show id" autoComplete="off" />
        )}
        <label className="label" htmlFor="code">Passcode</label>
        <input id="code" className="staff-input" type="password" value={code} autoComplete="current-password"
          onChange={(e) => setCode(e.target.value.slice(0, 200))} />
        {error ? <p className="staff-error small" role="alert">{error}</p> : null}
        {lost ? <p className="staff-error small" role="status">Not connected. This page goes on trying by itself.</p> : null}
        <button type="submit" className="cta" style={{ '--c': 'var(--hi)', '--g': 'transparent' }}
          disabled={!venue || !code || pending || status !== 'live'}>
          {pending ? 'SIGNING IN…' : 'SIGN IN'}
        </button>
      </form>
    </main>
  );
}
