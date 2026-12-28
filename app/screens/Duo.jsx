import { useEffect, useState } from 'react';
import { DUO, HELP, spotShort } from '../copy.js';
import { hhmm } from '../lib/phase.js';
import { Back, Cta, Ghost } from '../ui.jsx';

const LETTERS = /[^A-Z]/g;

/** Two who came together: link two phones by four letters and a number both can see, or end it. */
export function Duo({ duo, spots = [], quiet, failed, onHelp, onBack, onSend }) {
  const [v, setV] = useState('');
  useEffect(() => { if (failed) setV(''); }, [failed]);
  const linked = duo && 'with' in duo;
  const type = (e) => { e.preventDefault(); if (v.length === 4) onSend({ do: 'type', code: v }); };
  return (
    <div className="scr">
      <Back onClick={onBack} />
      {linked ? (
        <>
          <h1 className="h1" style={{ margin: '6px 0 6px' }}>{DUO.on(duo.with || DUO.someone)}</h1>
          <span className="body muted">{duo.here ? DUO.how : DUO.away}</span>
          {quiet ? (
            <div className="notice help" role="status">
              <span style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
                <span className="body">{DUO.quiet(duo.with || DUO.someone)}</span>
                <span className="small">{DUO.quietSub}</span>
                {onHelp ? <button type="button" className="away-btn" onClick={onHelp}>{HELP.outHelp}</button> : null}
              </span>
            </div>
          ) : null}
          {duo.here ? (
            <section className="set" aria-label={DUO.words}>
              <span className="h2">{DUO.words}</span>
              <span className="small">{DUO.wordsSub}</span>
              {duo.word ? (
                <div className="notice" role="status" style={{ marginInline: 0 }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className="body">{DUO.heard[duo.word.word](duo.with || DUO.someone)}</span>
                    {duo.word.band ? <span className="small">{DUO.at(duo.word.band)}</span> : null}
                    <span className="small tnum" translate="no">{hhmm(duo.word.at)}</span>
                  </span>
                </div>
              ) : null}
              <div className="set-row">
                {Object.entries(DUO.say).map(([word, label]) => <button key={word} type="button" className="chip" onClick={() => onSend({ do: 'word', word })}>{label}</button>)}
              </div>
              {duo.said ? <span className="small"><span>{DUO.say[duo.said.word]}</span> · <span className="tnum">{DUO.saidAt(hhmm(duo.said.at))}</span></span> : null}
            </section>
          ) : null}
          {spots.length || duo.point ? (
            <section className="set" aria-label={DUO.point}>
              <span className="h2">{DUO.point}</span>
              <span className="small">{DUO.pointSub}</span>
              <div className="set-row">
                {[...new Set([...spots, ...(duo.point ? [duo.point] : [])])].map((x) => (
                  <button key={x} type="button" className="chip" aria-pressed={duo.point === x} onClick={() => onSend({ do: 'point', spot: duo.point === x ? '' : x })}>{spotShort(x)}</button>
                ))}
              </div>
              {duo.find ? <span className="small" translate="no">{duo.find}</span> : null}
            </section>
          ) : null}
          <div style={{ marginTop: 'auto', paddingBottom: 26 }}><Ghost onClick={() => onSend({ do: 'end' })}>{DUO.end}</Ghost></div>
        </>
      ) : duo?.ask ? (
        <>
          <h1 className="h1" style={{ margin: '6px 0 6px' }}>{duo.mine ? DUO.checkMine : DUO.checkWait}</h1>
          <span className="body muted">{duo.mine ? DUO.checkSub : DUO.checkWaitSub}</span>
          <div className="duonum tnum" role="status">{duo.number}</div>
          <div style={{ marginTop: 'auto', paddingBottom: 26, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {duo.mine ? <Cta hue="hi" onClick={() => onSend({ do: 'yes', ask: duo.ask })}>{DUO.yes}</Cta> : null}
            <Ghost onClick={() => onSend({ do: 'no', ask: duo.ask })}>{duo.mine ? DUO.no : DUO.stop}</Ghost>
          </div>
        </>
      ) : (
        <>
          <h1 className="h1" style={{ margin: '6px 0 6px' }}>{DUO.title}</h1>
          <span className="body muted">{DUO.sub}</span>
          <span className="small" style={{ marginTop: 6 }}>{DUO.how}</span>
          <div className="set">
            <span className="h2">{DUO.mine}</span>
            {duo?.code ? (
              <>
                <span className="duocode" translate="no" role="status">{duo.code}</span>
                <span className="small tnum">{DUO.until(hhmm(duo.until))}</span>
              </>
            ) : <button type="button" className="btn-s" style={{ alignSelf: 'flex-start' }} onClick={() => onSend({ do: 'code' })}>{DUO.get}</button>}
          </div>
          <form className="set" onSubmit={type}>
            <label className="h2" htmlFor="duo-code">{DUO.theirs}</label>
            <div className="field">
              <input id="duo-code" value={v} autoCapitalize="characters" autoComplete="off" spellCheck={false} enterKeyHint="done"
                onChange={(e) => setV(e.target.value.toUpperCase().replace(LETTERS, '').slice(0, 4))} />
            </div>
            {failed ? <span className="small" role="alert" style={{ color: 'var(--warn)' }}>{DUO.bad}</span> : null}
            <button type="submit" className="btn-s" style={{ alignSelf: 'flex-start' }} disabled={v.length !== 4}>{DUO.link}</button>
          </form>
        </>
      )}
    </div>
  );
}
