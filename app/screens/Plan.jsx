import { useState } from 'react';
import { PRONOUNS, TONGUES, TONGUES_MAX, WAYS, WAYS_MAX } from '../../relay/ways.js';
import { ABOUT, FRIEND, HELPS, LOOK, PLAN, PRONOUN, STARTERS, TONGUE, matchName, spotShort } from '../copy.js';
import { hhmm } from '../lib/phase.js';
import { starterFor, whenSaid, whens } from '../lib/meetplan.js';

/** When and where a meeting is, an ask to change it, and the answer to one. */
export function WhenWhere({ match, show, spots, easy = [], quieter = [], staffed = [], onAsk, onSay, onFriend, onWay, onThere, waited = 0, onCant }) {
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState([]);   // worked out once as the choice opens, so a picked time does not slide away
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState(match.spot);
  const line = (when, where) => <span className="body"><span className="tnum">{whenSaid(when)}</span> · <span>{spotShort(where)}</span></span>;
  const start = () => { setTimes(whens(show)); setAt(0); setSpot(match.spot); setOpen(true); };
  const same = spot === match.spot && at === 0 && !match.meetAt;
  return (
    <section className="talk plan" aria-label={PLAN.title}>
      <div className="h2">{PLAN.title}</div>
      {line(match.meetAt, match.spot)}
      {match.find ? <span className="body"><span>{PLAN.find}</span> <span translate="no">{match.find}</span></span> : null}
      {easy.includes(match.spot) ? <span className="small">{PLAN.stepFree}</span> : null}
      {staffed.includes(match.spot) ? <span className="small">{PLAN.staffed}</span> : null}
      {quieter.includes(match.spot) ? <span className="small">{PLAN.quieter}</span> : null}
      {(match.movedBy === 'seated' || match.movedBy === 'between') && match.meetAt > Date.now() ? <span className="small tnum">{PLAN[match.movedBy](hhmm(match.meetAt))}</span> : null}
      {match.meetAt > Date.now() ? <span className="small">{PLAN.later}</span> : null}
      {match.away ? <span className="small" role="status">{PLAN.away(matchName(match))}</span> : null}
      {match.there ? <span className="body" role="status"><strong>{PLAN.theyWait(matchName(match), hhmm(match.there))}</strong></span> : match.onWay ? <span className="body" role="status">{PLAN.theyCome(matchName(match), hhmm(match.onWay))}</span> : null}
      {waited && !open ? (
        <div className="ask" role="status">
          <span className="body tnum">{PLAN.waited(waited)}</span>
          <div className="ready"><button type="button" className="chip" onClick={onCant}>{PLAN.waitedOff}</button></div>
          <span className="small">{PLAN.waitedSub}</span>
        </div>
      ) : null}
      {match.iAmThere ? <span className="small">{PLAN.toldThere}</span> : match.iAmOnWay ? <span className="small">{PLAN.told}</span> : null}
      {match.move ? (
        <div className="ask" role="status">
          <span className="small">{match.move.mine || match.move.answered ? PLAN.waiting : PLAN.asks(match.move.by || match.name)}</span>
          {line(match.move.when, match.move.spot)}
          <div className="ready">
            {match.move.mine ? <button type="button" className="chip" onClick={() => onSay(false)}>{PLAN.takeBack}</button>
              : match.move.answered ? null : (
                <>
                  <button type="button" className="chip on" onClick={() => onSay(true)}>{PLAN.yes}</button>
                  <button type="button" className="chip" onClick={() => onSay(false)}>{PLAN.no}</button>
                </>
              )}
          </div>
        </div>
      ) : open ? (
        <>
          <span className="micro" id="plan-when">{PLAN.when}</span>
          <div className="ready" role="group" aria-labelledby="plan-when">
            {times.map((w) => <button key={w.label} type="button" className="chip" aria-pressed={at === w.at} onClick={() => setAt(w.at)}>{w.label}</button>)}
          </div>
          <span className="micro" id="plan-where">{PLAN.where}</span>
          <div className="ready" role="group" aria-labelledby="plan-where">
            {spots.map((x) => <button key={x} type="button" className="chip" aria-pressed={spot === x} onClick={() => setSpot(x)}><span>{spotShort(x)}</span>{easy.includes(x) ? <> · <span>{PLAN.stepFree}</span></> : null}{quieter.includes(x) ? <> · <span>{PLAN.quieter}</span></> : null}{staffed.includes(x) ? <> · <span>{PLAN.staffed}</span></> : null}</button>)}
          </div>
          <span className="small">{PLAN.sub}</span>
          <div className="ready">
            <button type="button" className="chip on" disabled={same} onClick={() => { onAsk(at, spot); setOpen(false); }}>{PLAN.ask}</button>
            <button type="button" className="chip" onClick={() => setOpen(false)}>{PLAN.cancel}</button>
          </div>
        </>
      ) : (
        <>
          <div className="ready">
            <button type="button" className="chip" onClick={start}>{PLAN.change}</button>
            {!match.iAmOnWay && (match.meetAt ?? 0) < Date.now() + 20 * 60_000 ? <button type="button" className="chip on" onClick={onWay}>{PLAN.onWay}</button> : null}
            {match.iAmOnWay && !match.iAmThere ? <button type="button" className="chip on" onClick={onThere}>{PLAN.there}</button> : null}
            {onFriend ? <button type="button" className="chip" aria-describedby="tell-friend" onClick={onFriend}>{FRIEND.tell}</button> : null}
          </div>
          {onFriend ? <span className="small" id="tell-friend">{FRIEND.sub}</span> : null}
        </>
      )}
    </section>
  );
}

/** A few ready answers to have on or off, `max` of them at most. */
function Picks({ title, sub, from, mine, max, raw, onPick }) {
  const full = mine.length >= max;
  return (
    <div className="part" role="group" aria-label={title}>
      <span className="body"><strong>{title}</strong></span>
      {sub ? <span className="small">{sub}</span> : null}
      <div className="ready">
        {Object.entries(from).map(([id, words]) => {
          const on = mine.includes(id);
          return (
            <button key={id} type="button" className="chip" translate={raw ? 'no' : undefined} aria-pressed={on} disabled={!on && full && max > 1}
              onClick={() => onPick(on ? mine.filter((x) => x !== id) : max > 1 ? [...mine, id] : [id])}>{words}</button>
          );
        })}
      </div>
      {full && max > 1 ? <span className="small" role="status">{ABOUT.full}</span> : null}
    </div>
  );
}

/**
 * ABOUT ME, one form: how they spot you, your pronouns, your languages and what helps you. The first and the last are
 * tonight's, so they are asked for only in a venue (`onLook` and `onWays` are null outside one). With `short`, as on a
 * meeting, how they spot you comes first and the rest opens under it.
 */
export function AboutForm({ short, look, onLook, pronoun, onPronoun, tongues, onTongues, ways, onWays }) {
  const [v, setV] = useState(look || '');
  const [open, setOpen] = useState(!short);
  return (
    <section className="talk plan about" aria-label={ABOUT.title}>
      {short ? <><div className="h2">{ABOUT.title}</div><div className="small">{ABOUT.sub}</div></> : null}
      {onLook ? (
        <div className="part" role="group" aria-label={LOOK.title}>
          <span className="body"><strong>{LOOK.title}</strong></span>
          <span className="small">{LOOK.sub}</span>
          <form className="say" onSubmit={(e) => { e.preventDefault(); onLook(v.trim()); }}>
            <div className="field">
              <input value={v} onChange={(e) => setV(e.target.value.slice(0, 40))} placeholder={LOOK.placeholder} aria-label={LOOK.title} enterKeyHint="done" />
            </div>
            <button type="submit" className="send" disabled={v.trim() === (look || '')}>{LOOK.save}</button>
          </form>
        </div>
      ) : null}
      {open ? (
        <>
          <Picks title={PRONOUN.title} from={PRONOUNS} mine={pronoun ? [pronoun] : []} max={1} onPick={([is]) => onPronoun(is ?? null)} />
          <Picks title={TONGUE.title} sub={TONGUE.sub} from={TONGUES} raw mine={tongues} max={TONGUES_MAX} onPick={onTongues} />
          {onWays ? <Picks title={HELPS.title} sub={HELPS.sub} from={WAYS} mine={ways} max={WAYS_MAX} onPick={onWays} /> : null}
        </>
      ) : <div className="ready"><button type="button" className="chip" aria-expanded={false} onClick={() => setOpen(true)}>{ABOUT.more}</button></div>}
    </section>
  );
}

/** The languages the other person said, the shared ones first. */
export function TheirTongues({ list, mine, name }) {
  const theirs = (list ?? []).filter((k) => TONGUES[k]);
  if (!theirs.length) return null;
  const both = theirs.filter((k) => mine.includes(k));
  return (
    <section className="talk plan" aria-label={TONGUE.theirs(name)}>
      <div className="small">{TONGUE.theirs(name)}</div>
      {[...both, ...theirs.filter((k) => !both.includes(k))].map((k) => <div key={k} className="body"><span translate="no">{TONGUES[k]}</span>{both.includes(k) ? <> · <span className="small">{TONGUE.both}</span></> : null}</div>)}
    </section>
  );
}

/** What the other person said helps them, in this phone's own language. */
export function TheirWays({ ways, name }) {
  const lines = (ways ?? []).filter((k) => WAYS[k]);
  if (!lines.length) return null;
  return (
    <section className="talk plan" aria-label={HELPS.theirs(name)}>
      <div className="small">{HELPS.theirs(name)}</div>
      {lines.map((k) => <div key={k} className="body">{WAYS[k]}</div>)}
    </section>
  );
}

/** One question to start with, the same on both phones. */
export function Starter({ match }) {
  const [turn, setTurn] = useState(0);
  const list = STARTERS[match.intent] ?? STARTERS.hi;
  return (
    <section className="talk plan" aria-label={STARTERS.title}>
      <div className="h2">{STARTERS.title}</div>
      <div className="lede" aria-live="polite">{starterFor(match, list, turn)}</div>
      {turn === 0 ? <div className="small">{STARTERS.sub}</div> : null}
      <div className="ready"><button type="button" className="chip" onClick={() => setTurn(turn + 1)}>{STARTERS.next}</button></div>
    </section>
  );
}
