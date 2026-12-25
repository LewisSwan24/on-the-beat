import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BACK, FINISH_CARD, HUE, INFO, MENU, NO_SIGNAL, QUIET_SET, SHOW, BY_CLOCK, WHERE, deck as deckOf, hueVars, matchName, spotShort } from '../copy.js';
import { DEFAULT_TIMES, PHASES, hhmm, whereLine } from '../lib/phase.js';
import { whenSaid } from '../lib/meetplan.js';
import { wrongLine } from '../lib/where.js';
import { isReady, noticeText } from '../lib/notices.js';
import { HelpLine, Icon } from '../ui.jsx';
import { bandLine } from './Band.jsx';

const CARD_W = 244;
const STEP = 260;

const DanceGlyph = () => (
  <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M28 15a11.5 11.5 0 0 1 0 18" />
      <path d="M33.5 10.5a18.5 18.5 0 0 1 0 27" />
      <path d="M39 6a25.5 25.5 0 0 1 0 36" />
    </g>
    <g fill="currentColor">
      <circle cx="12" cy="33" r="6.2" />
      <rect x="15.9" y="9" width="2.6" height="24" rx="1.3" />
      <path d="M18.5 9 L27 12.2 L27 17.6 L18.5 14.4 Z" />
    </g>
  </svg>
);

/** What the venue's staff told everyone here, until this person puts it away. */
function Notice({ notice, onHide }) {
  return (
    <div className="notice" role="status">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="micro" style={{ color: 'var(--warn)' }}>FROM THE VENUE · {hhmm(notice.at)}</div>
        <div className="body notice-text" translate={isReady(noticeText(notice)) ? undefined : 'no'}>{noticeText(notice)}</div>
      </div>
      <button type="button" className="icon-btn" onClick={onHide} aria-label="Put the notice away">
        <Icon name="cancel" size={20} />
      </button>
    </div>
  );
}

/** The phone is far from the room it is in: asked, never assumed (venue cards spec §2.4). */
function Away({ away, show, onNearby, onHere }) {
  return (
    <div className="notice" role="status">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="body notice-text">{wrongLine(away, show)}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
          <button type="button" className="away-btn" onClick={onNearby}>{WHERE.seeNearby}</button>
          <button type="button" className="away-btn" onClick={onHere}>{WHERE.imHere}</button>
        </div>
      </div>
    </div>
  );
}

/** A made room's card with a field still empty: the act first, then the times. Null when there is nothing to add. */
const toAdd = (show) => {
  if (!show?.made) return null;
  if (!show.act) return WHERE.addAct;
  return Object.keys(DEFAULT_TIMES).some((k) => show[k]) ? null : WHERE.addTimes;
};

/** S3 — where the night is, and the cards open tonight, each arming one thing. `open`: their ids, or all of them;
 * `resting`: cards shown greyed beside them: a tap says why (onRest), and never arms. */
export function Home({ cut = null, onTimes, show, phase, progress, line, armed, open, resting, onRest, ci: chosen, setCi, onArm, onOpen, onHow, band, onBand, notice, onHideNotice, help, onHelp, onHelpOver, dot, away, onNearby, onHere, onCard, focus, onFocused, until, onShowFor, busy, onInfo, quietSet, asList, back, onBack }) {
  const deck = useRef(null);
  const [w, setW] = useState(393);
  const [drag, setDrag] = useState({ on: false, dx: 0 });
  const down = useRef(null);
  const pi = Math.max(0, PHASES.indexOf(phase));
  const list = [...deckOf(show?.act, !!band, open, resting), FINISH_CARD];
  const ci = Math.min(chosen, list.length - 1);   // a card closed while it was the one in front
  // The card the wrist just lit: the carousel turns to it, once.
  useEffect(() => {
    if (!focus) return;
    const i = list.findIndex((c) => c.id === focus);
    if (i >= 0) setCi(i);
    onFocused?.();
  }, [focus]);   // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = deck.current;
    if (!el) return undefined;
    const fit = () => setW(el.clientWidth || 393);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [asList]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, .sheet-wrap')) return;   // typed in, or on a sheet above the cards
      if (e.key === 'ArrowRight') { e.preventDefault(); setCi(Math.min(list.length - 1, ci + 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setCi(Math.max(0, ci - 1)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ci, setCi, list.length]);

  // A tap must cause no re-render between pointerdown and pointerup: a
  // re-render swaps the node and the browser then fires no click at all.
  const onDown = (e) => { down.current = e.clientX; };
  const onMove = (e) => {
    if (down.current === null) return;
    const dx = (e.clientX - down.current) * 0.6;
    if (!drag.on && Math.abs(dx) < 6) return;
    setDrag({ on: true, dx });
  };
  const onUp = () => {
    if (down.current === null) return;
    down.current = null;
    if (!drag.on) return;
    let next = ci;
    if (drag.dx < -34) next = Math.min(list.length - 1, ci + 1);
    if (drag.dx > 34) next = Math.max(0, ci - 1);
    setDrag({ on: false, dx: 0 });
    setCi(next);
  };

  const x = (w - CARD_W) / 2 - ci * STEP + drag.dx;

  return (
    <div className="scr" style={{ padding: 0 }}>
      <div style={{ padding: '10px 0 0' }}>
        {/* Each phase fills its own fifth, over its own name, by the clock; no times given, nothing fills. */}
        <div className="phasebar"><i style={{ width: (progress ?? 0) * 100 + '%' }} /></div>
        <div className="phases">
          {PHASES.map((p, i) => <span key={p} className="micro" style={{ color: i === pi ? '#fff' : i < pi ? 'var(--text-2)' : 'var(--text-3)' }}>{p}</span>)}
        </div>
        {onTimes ? (
          <button type="button" className="nowline tnum" onClick={onTimes} aria-describedby="see-times"><span aria-live="polite">{line}</span> ›<span id="see-times" hidden>{BY_CLOCK.open}</span></button>
        ) : <div className="nowline tnum" aria-live="polite">{line}</div>}
        {show?.made && onCard ? (
          <button type="button" className="small where-btn" onClick={onCard}>
            {whereLine(show)}{toAdd(show) ? <> · <span className="add">{toAdd(show)}</span></> : null}
          </button>
        ) : whereLine(show) ? <div className="small where-line">{whereLine(show)}</div> : null}
        {cut ? (
          <div className="notice" role="status">
            <Icon name="wifi_off" size={20} color="var(--warn)" style={{ marginTop: 1 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="micro" style={{ color: 'var(--warn)' }}>{NO_SIGNAL.title}</div>
              {cut.meet ? (
                <>
                  <div className="small">{NO_SIGNAL.meet(matchName(cut.meet))}</div>
                  <div className="body notice-text"><strong className="tnum">{'MEET ' + cut.meet.number}</strong> · <span className="tnum">{whenSaid(cut.meet.meetAt)}</span> · <span>{spotShort(cut.meet.spot)}</span></div>
                </>
              ) : <div className="small">{NO_SIGNAL.sub}</div>}
            </div>
          </div>
        ) : null}
        {back ? (
          <div className="notice" role="status">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="micro" style={{ color: 'var(--warn)' }}>{BACK.title}</div>
              <div className="body notice-text">{back.where ? BACK.where(back.where) : BACK.any}</div>
            </div>
            <button type="button" className="btn-s" onClick={onBack}>{BACK.done}</button>
          </div>
        ) : null}
        {quietSet ? <span className="small quiet-set" role="status">{QUIET_SET.line}</span> : null}
        {onInfo ? <button type="button" className="small where-btn info-btn" onClick={onInfo}>{INFO.title} ›</button> : null}
        {away ? <Away away={away} show={show} onNearby={onNearby} onHere={onHere} /> : null}
        {help ? <HelpLine help={help} onHelp={onHelp} onOver={onHelpOver} /> : null}
        {notice ? <Notice notice={notice} onHide={onHideNotice} /> : null}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px 0' }}>
        <h1 className="h1">ON THE BEAT!</h1>
        <span style={{ display: 'flex', alignItems: 'center', marginRight: -10 }}>
          <button type="button" className="bandchip" onClick={onBand}
            aria-label={band ? ['Your wristband', bandLine(band)].filter(Boolean).join(', ') : 'Pair a wristband'}>
            {band ? <><Icon name="watch" size={18} color={band.live ? '#fff' : 'var(--text-3)'} />
              {band.off ? <span className="tnum" style={{ color: 'var(--text-3)' }}>OFF</span>
                : band.offline ? <span className="tnum" style={{ color: 'var(--warn)' }}>OFFLINE</span>
                : band.battery != null ? <span className="tnum">{band.battery}%</span> : null}</>
              : <span style={{ color: 'var(--text-3)' }}>pair</span>}
          </button>
          <button type="button" className="icon-btn" style={{ borderRadius: 14 }} onClick={onHow} aria-label={MENU.title}>
            <Icon name="more_horiz" size={24} />
          </button>
        </span>
      </div>

      {asList ? (
        <div className="cardlist">
          {list.map((c) => {
            const on = armed === c.id;
            return (
              <div key={c.id} className={'cardrow' + (on ? ' armed' : '') + (c.resting ? ' resting' : '')} style={hueVars(c.id)}>
                <button type="button" className="cardrow-main" aria-pressed={c.resting || c.id === 'finish' ? undefined : on}
                  onClick={() => (c.resting ? onRest(c.why) : onArm(c.id))}>
                  {c.icon ? <Icon name={c.icon} size={26} /> : <DanceGlyph />}
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className="h2">{on ? c.atitle : c.title}</span>
                    <span className="small">{on ? 'tap again to cancel' : c.resting ? 'tap to see why' : c.id === 'finish' ? 'tap to open' : 'tap to arm'}</span>
                    {!on && busy?.[c.id] ? <span className="small tnum">{SHOW.busy(busy[c.id])}</span> : null}
                  </span>
                  {dot === c.id ? <span className="wavedot" role="img" aria-label="someone waved" /> : null}
                </button>
                {on ? <button type="button" className="cardrow-open" aria-label={'Open ' + HUE[c.id].label} onClick={() => onOpen(c.id)}><span aria-hidden="true">›</span></button> : null}
              </div>
            );
          })}
          {armed && list.some((c) => c.id === armed) ? <ShowFor until={until} onPick={onShowFor} /> : null}
        </div>
      ) : <>
      <div ref={deck} className="deck" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="track" style={{ transform: `translateX(${x}px)`, transition: drag.on ? 'none' : 'transform 260ms 60ms cubic-bezier(.2,.8,.2,1)' }}>
          {list.map((c, i) => {
            const on = armed === c.id;
            const active = i === ci;
            return (
              <div key={c.id} className="slot" aria-hidden={!active} style={{ transform: `scale(${active ? 1 : 0.92})`, opacity: active ? 1 : 0.42 }}>
                <button type="button" className={'intent' + (on ? ' armed' : '') + (c.resting ? ' resting' : '')} style={hueVars(c.id)}
                  aria-pressed={c.resting ? undefined : on} tabIndex={active ? 0 : -1}
                  onClick={() => (!active ? setCi(i) : c.resting ? onRest(c.why) : onArm(c.id))}>
                  {dot === c.id ? <span className="wavedot" role="img" aria-label="someone waved" /> : null}
                  <span className="glyph">{c.icon ? <Icon name={c.icon} size={36} /> : <DanceGlyph />}</span>
                  <span className="name">{on ? c.atitle : c.title}</span>
                  <span className="lines">
                    <span className="idle" aria-hidden={on}>{c.idle.map((l) => <span key={l}>{l}</span>)}</span>
                    <span className="arm" aria-hidden={!on}>{c.armed.map((l) => <span key={l}>{l}</span>)}</span>
                  </span>
                  <span className="label hint">{on ? 'tap again to cancel' : c.resting ? 'tap to see why' : c.id === 'finish' ? 'tap to open' : 'tap to arm'}</span>
                </button>
                {on ? (
                  <button type="button" className="chev" style={{ color: HUE[c.id].c }} tabIndex={active ? 0 : -1}
                    aria-label={'Open ' + HUE[c.id].label} onClick={() => onOpen(c.id)}>
                    <span aria-hidden="true">›</span>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="dots">
        {list.map((c, i) => (
          <button key={c.id} type="button" aria-current={i === ci ? 'true' : undefined} aria-label={c.title} onClick={() => setCi(i)}>
            <i style={{ width: i === ci ? 20 : 6, background: i === ci ? (armed === c.id ? HUE[c.id].c : '#fff') : 'rgba(255,255,255,.22)' }} />
          </button>
        ))}
      </div>
      {armed && armed === list[ci].id ? <ShowFor until={until} onPick={onShowFor} />
        : busy?.[list[ci].id] ? <div className="small busy tnum">{SHOW.busy(busy[list[ci].id])}</div> : null}
      </>}
    </div>
  );
}

/** How long the card stays on: until its person stops it, or a while, after which it puts itself away. */
export function ShowFor({ until, onPick }) {
  return (
    <div className="showfor">
      <span className="micro" id="showfor">{SHOW.title}</span>
      <div role="group" aria-labelledby="showfor">
        <button type="button" className="chip" aria-pressed={!until} onClick={() => onPick(0)}>{SHOW.free}</button>
        {[15, 30, 60].map((n) => <button key={n} type="button" className="chip" onClick={() => onPick(n)}>{SHOW.mins(n)}</button>)}
      </div>
      <span className="small tnum" role="status">{until ? SHOW.until(hhmm(until)) : ''}</span>
    </div>
  );
}

/** The bar under a broadcasting screen: the record, the next step, and NOT NOW — always. */
export function Bar({ label, hue, off, dot, onTap, onTonight, onNotNow }) {
  return (
    <div className="bar">
      <button type="button" className="side" onClick={onTonight}>
        <Icon name="history" size={20} />
        <span>TONIGHT</span>
      </button>
      <button type="button" className={'cta' + (hue ? '' : ' idle')} style={hueVars(hue)} disabled={off} onClick={onTap}>
        {label}{dot ? <span className="wavedot" role="img" aria-label="someone waved" /> : null}
      </button>
      <button type="button" className="side" onClick={onNotNow}>
        <Icon name="visibility_off" size={20} />
        <span>NOT NOW</span>
      </button>
    </div>
  );
}
