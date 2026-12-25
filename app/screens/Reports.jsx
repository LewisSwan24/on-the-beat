import { useState } from 'react';
import { ASK, BLOCKED, LOW, PASSED, REPORTS, someone } from '../copy.js';
import { REPORT_KINDS, isAsk, isReadyReply } from '../../relay/report-kinds.js';
import { hhmm } from '../lib/phase.js';
import { Back } from '../ui.jsx';

/** Where a report has got to, in a few words. */
const stateOf = (r) => (r.okAt ? REPORTS.ok : r.handledAt ? REPORTS.handled : r.comingAt ? REPORTS.coming : r.taken ? REPORTS.taken : REPORTS.sent);

function One({ r, onMore }) {
  if (r.low) return <LowOne r={r} />;
  return <Whole r={r} onMore={onMore} />;
}

/** An ask for help kept off the screen: a question to the venue here as well, without its words. */
const LowOne = ({ r }) => (
  <section className="talk plan" aria-label={REPORTS.title}>
    <div className="h2"><span className="tnum">{hhmm(r.since ?? r.at)}</span> · <span>{LOW.row}</span></div>
    <div className="small">{r.handledAt ? REPORTS.answered : r.comingAt ? LOW.seen : LOW.sent}</div>
  </section>
);

function Whole({ r, onMore }) {
  const [v, setV] = useState('');
  const name = r.kind === 'question' ? REPORTS.asked : r.help ? REPORTS.help : r.kind ? REPORT_KINDS[r.kind].label : r.person ? REPORTS.person : REPORTS.other;
  return (
    <section className="talk plan" aria-label={REPORTS.title}>
      <div className="h2"><span className="tnum">{hhmm(r.since ?? r.at)}</span> · <span>{name}</span></div>
      {r.why ? <div className="body" translate="no">{r.why}</div> : null}
      {r.quoted ? <div className="small">{REPORTS.quoted}</div> : null}
      {(r.more ?? []).map((m) => <div key={m.at} className="body"><span className="small tnum">{hhmm(m.at)}</span> <span translate="no">{m.text}</span></div>)}
      <div className="small" style={{ color: r.handledAt ? 'var(--ok)' : undefined }}>{isAsk(r) && r.handledAt ? REPORTS.answered : stateOf(r)}</div>
      {r.reply ? <div className="body"><span>{REPORTS.reply}</span> <strong translate={isReadyReply(r.reply.text) ? undefined : 'no'}>{r.reply.text}</strong></div> : null}
      {r.canAdd ? (
        <form className="say" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onMore(r.id, v.trim()); setV(''); } }}>
          <div className="field"><input value={v} onChange={(e) => setV(e.target.value.slice(0, 200))} placeholder={REPORTS.add} aria-label={REPORTS.add} enterKeyHint="send" /></div>
          <button type="submit" className="send" disabled={!v.trim()}>{REPORTS.send}</button>
        </form>
      ) : null}
    </section>
  );
}

/** MY REPORTS: what this person told the venue's team tonight, what became of each, and room to add to one. */
export function Reports({ list, blocked = [], onUndo, passed = [], onUnpass, onMore, onAsk, onBack }) {
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{REPORTS.title}</h1>
      <span className="small" style={{ marginBottom: 14 }}>{REPORTS.sub}</span>
      <div className="scroll" style={{ paddingBottom: 26 }}>
        {onAsk ? <button type="button" className="chip" style={{ alignSelf: 'flex-start', marginBottom: 12 }} onClick={onAsk}>{ASK.title}</button> : null}
        {list.length ? [...list].reverse().map((r) => <One key={r.id} r={r} onMore={onMore} />) : <span className="body muted">{REPORTS.none}</span>}
        {blocked.length ? (
          <section style={{ marginTop: 26 }} aria-labelledby="blocked">
            <h2 id="blocked" className="h2" style={{ margin: 0 }}>{BLOCKED.title}</h2>
            <p className="small" style={{ margin: '4px 0 8px' }}>{BLOCKED.sub}</p>
            {blocked.map((x) => {
              const who = x.met ? BLOCKED.met : someone(x.band);
              return (
                <div key={x.handle} className="srow" style={{ alignItems: 'center', cursor: 'default' }}>
                  <span className="body" style={{ flex: 1 }}><span className="tnum">{hhmm(x.at)}</span> · <span>{who}</span></span>
                  <button type="button" className="btn-s" aria-label={BLOCKED.undoLabel(who)} onClick={() => onUndo(x.handle)}>{BLOCKED.undo}</button>
                </div>
              );
            })}
          </section>
        ) : null}
        {passed.length ? (
          <section style={{ marginTop: 26 }} aria-labelledby="passed">
            <h2 id="passed" className="h2" style={{ margin: 0 }}>{PASSED.title}</h2>
            <p className="small" style={{ margin: '4px 0 8px' }}>{PASSED.how}</p>
            {passed.map((x) => (
              <div key={x.handle} className="srow" style={{ alignItems: 'center', cursor: 'default' }}>
                <span className="body" style={{ flex: 1 }}><span className="tnum">{hhmm(x.at)}</span> · <span>{someone(x.band)}</span></span>
                <button type="button" className="btn-s" aria-label={PASSED.undoLabel(someone(x.band))} onClick={() => onUnpass(x.handle)}>{BLOCKED.undo}</button>
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </div>
  );
}
