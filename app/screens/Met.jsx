import { useEffect, useState } from 'react';
import { ASK, BENCHED, BIG, BY_CLOCK, DUO, FINISH, HELP, HUE, INFO, JOIN, LOOK, MEET, NIGHT, PACKED, PAUSED, PLAN, REACH, TALK, hueVars, matchName, spotShort } from '../copy.js';
import { alsoLine, finishRows } from '../lib/group.js';
import { reducedMotion } from '../lib/device.js';
import { scoreText } from '../lib/guess.js';
import { FOUND_MINE, foundBoth, metCount, metItem } from '../lib/found.js';
import { PHASES, hhmm, phaseOf, timesOf } from '../lib/phase.js';
import { tonightKey } from '../lib/store.js';
import { Back, Cta, Ghost, HelpLine, Icon, More, Pill } from '../ui.jsx';
import { PRONOUNS } from '../../relay/ways.js';
import { AboutForm, Starter, TheirTongues, TheirWays, WhenWhere } from './Plan.jsx';
import { HoldUp, Talk } from './Talk.jsx';

/** S8 — you both said yes. Now a name, and where to meet. */
export function Match({ match, number, held, onMyWay, onNotThis, onPick }) {
  const later = (match.movedBy === 'seated' || match.movedBy === 'between') && match.meetAt > Date.now();
  const full = 'Meet ' + match.spot + '.';
  const [typed, setTyped] = useState(reducedMotion() ? full : '');
  useEffect(() => {
    if (reducedMotion()) { setTyped(full); return undefined; }
    setTyped('');
    let iv = null;
    const t = setTimeout(() => {
      const t0 = Date.now();
      iv = setInterval(() => {
        const i = Math.min(full.length, Math.round((Date.now() - t0) / 28));
        setTyped(full.slice(0, i));
        if (i >= full.length) clearInterval(iv);
      }, 28);
    }, 220);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, [full]);

  const name = matchName(match);
  return (
    <div className="scr" style={{ justifyContent: 'center', padding: '0 24px', animation: 'none' }}>
      {number ? (
        <div className="lede" style={{ marginBottom: 16, textAlign: 'center' }}>
          {MEET.look} <span style={{ font: 'var(--display-l)', color: (HUE[match.intent] || HUE.hi).c }}>{number}</span>
          {held ? <div className="small" style={{ marginTop: 6 }}>{MEET.held}</div> : null}
        </div>
      ) : null}
      <div className="match" style={hueVars(match.intent)}>
        <div className="h2">{match.with?.length ? 'You all said yes.' : 'You both said yes.'}</div>
        {PRONOUNS[match.pronoun] ? <div className="small" style={{ marginTop: 4 }}><span translate="no">{name}</span> · <span>{PRONOUNS[match.pronoun]}</span></div> : null}
        {alsoLine(match) ? <div className="small" style={{ marginTop: 4 }}>{alsoLine(match)}</div> : null}
        {match.intent === 'guess' ? (
          <div className="pair">
            <div>
              <span className="micro">you</span>
              <span className="body">{scoreText(match.yourScore)}</span>
            </div>
            <div>
              <span className="micro" style={{ color: 'var(--c)' }}>{name}</span>
              <span className="body">{scoreText(match.score)}</span>
            </div>
          </div>
        ) : (
          <div className="pair">
            <div>
              <span className="micro">you</span>
              {match.yourPick ? <span className="body">{match.yourPick}</span> : (
                <button type="button" onClick={onPick} style={{ alignSelf: 'flex-start', margin: '-6px -6px -6px 0', minHeight: 44, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, textAlign: 'left' }}>
                  <span className="body muted">not picked yet</span>
                  <span className="micro" style={{ color: 'var(--song)' }}>pick one ›</span>
                </button>
              )}
            </div>
            <div>
              <span className="micro" style={{ color: 'var(--c)' }}>{name}</span>
              <span className="body" style={{ color: match.pick ? '#fff' : 'var(--text-2)' }}>{match.pick || 'no pick yet'}</span>
            </div>
          </div>
        )}
        <div className="lede" style={{ marginTop: 20, minHeight: 52 }} aria-label={full}>
          <span aria-hidden="true">{typed}</span>
          {typed.length < full.length ? <span aria-hidden="true" className="caret" style={{ color: 'var(--c)' }}>▍</span> : null}
        </div>
        {match.find ? <div className="small" translate="no" style={{ marginTop: 4 }}>{match.find}</div> : null}
        {later ? <div className="small tnum" style={{ marginTop: 6 }}>{PLAN[match.movedBy](hhmm(match.meetAt))}</div> : null}
      </div>
      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Cta hue={match.intent} onClick={onMyWay}>{later ? PLAN.then : 'ON MY WAY'}</Cta>
        <Ghost onClick={onNotThis}>Not this one</Ghost>
      </div>
    </div>
  );
}

/** S11 — the person you met: found, and kept, only if you both say so. */
/** SAVE TO CONTACTS: the card is made on the phone and handed to it; nothing is sent. */
function SaveCard({ onSave, label, contact }) {
  const [copy, setCopy] = useState('copy');   // copy | copied | failed
  useEffect(() => {
    if (copy === 'copy') return undefined;
    const t = setTimeout(() => setCopy('copy'), 2500);
    return () => clearTimeout(t);
  }, [copy]);
  // A handle for some other app is no use as a phone's contact card: it can be copied as it stands.
  const take = () => Promise.resolve().then(() => navigator.clipboard.writeText(contact)).then(() => setCopy('copied'), () => setCopy('failed'));
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
    <button type="button" className="micro" aria-label={label} onClick={onSave}
      style={{ color: 'var(--ok)', minHeight: 44, padding: '0 4px', alignSelf: 'center', whiteSpace: 'nowrap' }}>
      SAVE TO CONTACTS
    </button>
    <button type="button" className="micro" aria-live="polite" onClick={take} style={{ color: 'var(--ok)', minHeight: 44, padding: '0 4px', whiteSpace: 'nowrap' }}>{REACH[copy]}</button>
    </span>
  );
}

export function Mate({ match, number, held, talk, show, spots, easy, quieter, staffed, about, onAskMove, onFriend, onWay, onThere, waited, onCant, onSayMove, onBack, onMore, onFound, onKeep, onTonight, onSave, onNote, onAgain, onWords }) {
  const name = matchName(match);
  const hue = HUE[match.intent] || HUE.hi;
  const [up, setUp] = useState(false);
  const off = match.cant && !match.foundAt;   // called off before they found each other
  return (
    <div className="scr">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Back onClick={onBack} />
        <More className="" onClick={onMore} />
      </div>
      <div className="mate">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="dot" aria-hidden="true" style={{ width: 10, height: 10, '--c': hue.c, '--g': hue.g }} />
          <h1 className="h1">{name}</h1>
          {PRONOUNS[match.pronoun] ? <span className="small">{PRONOUNS[match.pronoun]}</span> : null}
        </div>
        {match.pick ? <div style={{ marginTop: 16 }}><Pill track={match.pick} /></div> : null}
        <div className="small" style={{ marginTop: 16, color: hue.c }}>{hue.label}</div>
        <div className="small tnum" style={{ marginTop: 4 }}>{off ? <>matched at {hhmm(match.at)}. you did not get to meet.</>
          : match.foundAt ? <>met at {hhmm(match.foundAt)}, {spotShort(match.spot)}</> : <>matched at {hhmm(match.at)}</>}</div>
        {!off && !match.finishedAt && alsoLine(match) ? <div className="small" style={{ marginTop: 4 }}>{alsoLine(match)}</div> : null}
      </div>
      {number ? (
        <div className="lede" style={{ marginBottom: 14 }}>
          {MEET.look} <span style={{ font: 'var(--display-l)', color: hue.c }}>{number}</span>
          {held ? <div className="small" style={{ marginTop: 6 }}>{MEET.held}</div> : null}
          <button type="button" className="micro holdup-open" style={{ color: hue.c }} onClick={() => setUp(true)}>{TALK.holdUp}</button>
        </div>
      ) : null}
      {!number && !match.finishedAt && !match.foundAt && !match.noMore && (match.meetAt ?? match.at) < Date.now() ? (
        <div className="lede" style={{ marginBottom: 14 }}>
          <span className="body">{MEET.out}</span>
          <div className="ready"><button type="button" className="chip on" onClick={onAgain}>{MEET.again}</button></div>
          <span className="small">{MEET.againSub}</span>
        </div>
      ) : null}
      {match.finishedAt ? null : <button type="button" className="micro holdup-open" onClick={onWords}>{BIG.title}</button>}
      {up && number ? <HoldUp number={number} hue={match.intent} onClose={() => setUp(false)} /> : null}
      {match.foundAt ? (
        <div className="small tnum" style={{ marginBottom: 14, color: 'var(--ok)' }}>{foundBoth(match.foundAt)}</div>
      ) : off ? null : match.found ? (
        <div className="small" style={{ marginBottom: 14 }}>{FOUND_MINE}</div>
      ) : (
        <div style={{ marginBottom: 14 }}><Cta hue={match.intent} onClick={onFound}>WE FOUND EACH OTHER</Cta></div>
      )}
      {match.finishedAt ? null : <TheirWays ways={match.ways} name={name} />}
      {match.finishedAt ? null : <TheirTongues list={match.tongues} mine={about.tongues} name={name} />}
      {match.finishedAt || match.foundAt ? null : (
        <>
          <WhenWhere key={match.id + (match.movedAt ?? '')} match={match} show={show} spots={spots} easy={easy} quieter={quieter} staffed={staffed} onAsk={onAskMove} onSay={onSayMove} onFriend={onFriend} onWay={onWay} onThere={onThere} waited={waited} onCant={onCant} />
          {match.look ? <section className="talk plan"><div className="body">{LOOK.theirs} <strong translate="no">{name}</strong>: <strong translate="no">{match.look}</strong></div></section> : null}
          <AboutForm short {...about} />
        </>
      )}
      {talk ? <Talk talk={talk} hue={match.intent} onSend={onNote} /> : null}
      {match.finishedAt ? null : <Starter match={match} />}
      {off && !match.kept ? null : <div className="keep">
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span className="h2">Keep after tonight</span>
          <span className="small">Only if you both do.</span>
        </span>
        <button type="button" className="switch" role="switch" aria-checked={!!match.kept} aria-label="Keep after tonight" onClick={() => onKeep(!match.kept)}>
          <span className="rail"><span className="knob" /></span>
        </button>
      </div>}
      {match.keptByBoth && match.contact ? (
        <div className="reach">
          <Icon name="favorite" size={20} color="var(--ok)" />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="micro" style={{ color: 'var(--ok)' }}>you both kept it</span>
            <span className="v">{match.contact}</span>
          </span>
          <SaveCard contact={match.contact} onSave={onSave} label={'Save ' + name + ' to your contacts'} />
        </div>
      ) : match.keptByBoth ? (
        <div className="small" style={{ marginTop: 10 }}>{REACH.none}</div>
      ) : match.kept ? (
        <div className="small" style={{ marginTop: 10 }}>kept on your side. they won't know unless they keep it too.</div>
      ) : null}
      <div style={{ marginTop: 'auto', paddingBottom: 26 }}>
        <Cta plain onClick={onTonight}>BACK TO TONIGHT</Cta>
      </div>
    </div>
  );
}

const matchLine = (m) => {
  const name = matchName(m);
  if (m.cant && !m.foundAt) return 'did not get to meet ' + (m.name ? name : name.toLowerCase());
  if (m.intent === 'song') return 'matched with ' + name + (m.pick ? ' over ' + m.pick : '');
  if (m.intent === 'dance') return 'danced with ' + (m.name ? name : name.toLowerCase());
  if (m.intent === 'guess') return 'teamed up with ' + name + (m.yourScore && m.score ? ', ' + scoreText(m.yourScore) + ' and ' + scoreText(m.score) : '');
  return 'said hi to ' + name;
};

/** S12 — tonight, as this phone remembers it. */
export function Tonight({ show, phase, night, live, kept, name, onBack, onKeep, onOpen, onName, onSave, onSettings, duo, onDuo, onPicture }) {
  const pi = Math.max(0, PHASES.indexOf(phase));
  const stored = Object.values(night?.matches || {});
  const items = [
    ...(night?.events || []).map((e) => ({ at: e.at, text: e.text })),
    // A meeting found by both is met, when it was found; a match never found keeps its own line.
    ...stored.map((m) => metItem(m) || { at: m.at, text: matchLine(m) }),
  ];
  if (phase === 'AFTER') {
    const end = new Date();
    const { end: endMins } = timesOf(show);
    end.setHours(Math.floor(endMins / 60) % 24, endMins % 60, 0, 0);
    if (end - Date.now() > 12 * 3600_000) end.setDate(end.getDate() - 1);   // looked at after midnight: the show ended yesterday
    if (end.getTime() <= Date.now()) items.push({ at: end.getTime(), text: 'lights up' });
  }
  items.sort((a, b) => a.at - b.at);
  const byPhase = PHASES.map((p) => items.filter((it) => phaseOf(show, new Date(it.at)) === p));
  const keptCount = stored.filter((m) => m.kept).length;
  const keepable = live.filter((m) => !m.cant || m.foundAt || m.kept);   // a meeting called off is nobody met
  const earlier = kept.filter((k) => k.night !== tonightKey());

  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 3px' }}>Tonight</h1>
      <div className="tnum" aria-live="polite" style={{ font: 'var(--num)', color: 'var(--text-2)', marginBottom: 18 }}>
        {metCount(stored)} met · {keptCount} kept
      </div>
      <div className="scroll" style={{ gap: 0 }}>
        {PHASES.map((p, i) => {
          const reached = i <= pi;
          const its = reached ? byPhase[i] : [];
          return (
            <div key={p} className="moment">
              <span className="rail">
                <i style={{ background: reached ? '#fff' : 'rgba(255,255,255,.18)' }} />
                <b style={{ minHeight: reached && its.length > 1 ? 34 : 14 }} />
              </span>
              <span className="items">
                <span className="label" style={{ color: reached ? '#fff' : 'var(--text-2)' }}>{p}</span>
                {its.map((it) => <span key={it.at + it.text} className="body muted tnum">{hhmm(it.at)} · {it.text}</span>)}
              </span>
            </div>
          );
        })}

        {phase === 'AFTER' ? (
          <div className="keeps">
            <div className="h2">Keep anyone?</div>
            <div className="small" style={{ marginTop: 4 }}>only if you both do. nothing is shared otherwise.</div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {keepable.length === 0 ? <span className="small" style={{ paddingTop: 8 }}>nobody to keep tonight — that's fine too.</span> : null}
              {keepable.map((m) => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="keeprow" style={{ flex: 1, minWidth: 0 }} aria-pressed={!!m.kept} onClick={() => onKeep(m, !m.kept)}>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: (HUE[m.intent] || HUE.hi).c }} />
                  <span style={{ flex: 1, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <span className="body">{matchName(m)}</span>
                    {m.keptByBoth && m.contact ? <span className="small" style={{ color: 'var(--ok)', overflowWrap: 'anywhere' }}>{m.contact}</span> : null}
                  </span>
                  <span className="micro" style={{ color: m.kept ? 'var(--ok)' : 'var(--text-3)' }}>{m.keptByBoth ? 'BOTH KEPT' : m.kept ? 'KEPT' : 'KEEP'}</span>
                </button>
                {m.keptByBoth && m.contact ? <SaveCard contact={m.contact} onSave={() => onSave(m)} label={'Save ' + matchName(m) + ' to your contacts'} /> : null}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="small" style={{ padding: '2px 0 18px' }}>the night's still on — this fills up as you go.</div>
        )}

        {live.length && phase !== 'AFTER' ? (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 6 }}>
            {live.map((m) => (
              <button key={m.id} type="button" className="qrow" onClick={() => onOpen(m)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: (HUE[m.intent] || HUE.hi).c }} />
                  <span style={{ color: '#fff' }}>{matchName(m)}</span>
                </span>
                <Icon name="chevron_right" size={18} color="var(--text-3)" />
              </button>
            ))}
          </div>
        ) : null}

        {earlier.length ? (
          <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="label">kept from other nights</span>
            {earlier.map((k) => (
              <div key={k.night + k.id} className="row" style={{ gap: 4, padding: '12px 16px' }}>
                <span className="body">{k.name || 'someone'}</span>
                <span className="small" style={{ color: 'var(--ok)', overflowWrap: 'anywhere', userSelect: 'all' }}>{k.contact}</span>
                <span className="small">{k.night}{k.venue ? ' · ' + k.venue : ''}</span>
                {k.contact ? <span style={{ alignSelf: 'flex-start' }}><SaveCard contact={k.contact} onSave={() => onSave(k)} label={'Save ' + (k.name || 'them') + ' to your contacts'} /></span> : null}
              </div>
            ))}
          </div>
        ) : null}

        <button type="button" className="qrow" style={{ marginTop: 18 }} onClick={onName}>
          <span>Matches call you <span translate="no" style={{ color: '#fff' }}>{name || '—'}</span></span>
          <span className="micro">CHANGE</span>
        </button>
        {onPicture ? (
          <button type="button" className="qrow" onClick={onPicture}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'left' }}><span>{NIGHT.save}</span><span className="small">{NIGHT.sub}</span></span>
            <Icon name="chevron_right" size={18} color="var(--text-3)" />
          </button>
        ) : null}
        {onDuo ? (
          <button type="button" className="qrow" onClick={onDuo}>
            <span>{duo && 'with' in duo ? DUO.row(duo.with || DUO.someone) : DUO.title}</span>
            <Icon name="chevron_right" size={18} color="var(--text-3)" />
          </button>
        ) : null}
        <button type="button" className="qrow" style={{ marginBottom: 20 }} onClick={onSettings}>
          <span>Settings</span>
          <Icon name="chevron_right" size={18} color="var(--text-3)" />
        </button>
      </div>
    </div>
  );
}

/** S13 — invisible. Nothing is broadcasting, and it stays that way until you say. */
export function Quiet({ paired, onBackOn, onBlock, onReport, onLeft, benched, help, onHelp, onHelpOver, onInfo, onAsk, onTimes }) {
  const rows = [
    ...(help ? [] : [{ label: HELP.row, onTap: onHelp }]),
    // Being hidden is from the other guests: what the venue says, and its team, are still there.
    ...(onInfo ? [{ label: INFO.title, onTap: onInfo }] : []),
    ...(onTimes ? [{ label: BY_CLOCK.title, onTap: onTimes }] : []),
    ...(onAsk ? [{ label: ASK.title, onTap: onAsk }] : []),
    { label: 'Block someone', onTap: onBlock },
    { label: 'Report something', onTap: onReport },
    { label: "I've left the venue", onTap: onLeft },
  ];
  return (
    <div className="scr tall">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
        <Icon name="visibility_off" size={40} color="#6E6D77" style={{ marginBottom: 8 }} />
        <h1 className="h1">{benched ? BENCHED.title : "You're invisible."}</h1>
        <span className="lede muted">{benched ? BENCHED.sub : 'Nothing is broadcasting.'}</span>
        {benched ? <span className="lede muted">{BENCHED.talk}</span>
          : paired ? <span className="lede muted">Your wristband is dark too. Hold its side button to come back.</span> : null}
        {help ? <HelpLine help={help} onHelp={onHelp} onOver={onHelpOver} /> : null}
      </div>
      {benched ? null : (
        <div style={{ paddingBottom: 12 }}>
          <Cta plain onClick={onBackOn}>TURN BACK ON</Cta>
        </div>
      )}
      <div style={{ paddingBottom: 26 }}>
        {rows.map((r) => (
          <button key={r.label} type="button" className="qrow" onClick={r.onTap}>
            <span>{r.label}</span>
            <Icon name="chevron_right" size={18} color="var(--text-3)" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** "I've left", carried until the relay has heard it (spec §2). */
export function Leaving({ offline }) {
  return (
    <div className="scr tall">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
        <Icon name="logout" size={40} color="#6E6D77" style={{ marginBottom: 8 }} />
        <h1 className="h1">Leaving…</h1>
        <span className="lede muted">{offline ? 'You’ll be taken out as soon as there’s signal.' : 'Taking you out of the room.'}</span>
      </div>
    </div>
  );
}

/** The venue's team paused the app: nothing here to do but what they say, get help, or find the friend they came with. */
export function PausedPage({ meeting, help, onHelp, onHelpOver, onFriend }) {
  return (
    <div className="scr tall">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }} role="status">
        <Icon name="cancel" size={40} color="var(--warn)" style={{ marginBottom: 8 }} />
        <h1 className="h1">{PAUSED.title}</h1>
        <span className="lede">{PAUSED.sub}</span>
        {meeting ? <span className="body muted">{PAUSED.meeting}</span> : null}
        <span className="body muted">{PAUSED.back}</span>
        {help ? <HelpLine help={help} onHelp={onHelp} onOver={onHelpOver} /> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: 20 }}>
        {onFriend ? <Cta plain onClick={onFriend}>{PAUSED.friend}</Cta> : null}
        {help ? null : <button type="button" className="ghost" style={{ color: 'var(--stop)' }} onClick={onHelp}>{HELP.row}</button>}
      </div>
    </div>
  );
}

/** The room holds as many as it can: the phone waits at the door and asks again by itself. */
export function Packed({ help, onHelp, onHelpOver, onTonight, onVenue }) {
  return (
    <div className="scr tall">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }} role="status">
        <Icon name="groups" size={40} color="var(--song)" style={{ marginBottom: 8 }} />
        <h1 className="h1">{PACKED.title}</h1>
        <span className="lede muted">{PACKED.sub}</span>
        {help ? <HelpLine help={help} onHelp={onHelp} onOver={onHelpOver} /> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: 20 }}>
        {help ? null : <button type="button" className="ghost" style={{ color: 'var(--stop)' }} onClick={onHelp}>{HELP.row}</button>}
        <Cta plain onClick={onTonight}>{PACKED.tonight}</Cta>
        <button type="button" className="ghost" onClick={onVenue}>{PACKED.venue}</button>
      </div>
    </div>
  );
}

/** LET'S FINISH: the meetings tonight that are not finished yet, newest first, each with its ask and what came of it. */
export function Finish({ matches, onBack, onAsk }) {
  // One row a meeting: three or four of you are one meeting, and finishing it takes only you out.
  const open = finishRows(matches);
  const hue = HUE.finish;
  return (
    <div className="scr">
      <div style={{ display: 'flex', alignItems: 'center' }}><Back onClick={onBack} /></div>
      <h1 className="h1" style={{ marginTop: 8, color: hue.c }}>{FINISH.title}</h1>
      <div className="small" style={{ marginTop: 8, marginBottom: 18 }}>{FINISH.sub}</div>
      {open.length ? open.map((r) => {
        const m = r.match;
        const name = r.many || r.names.length > 1 ? r.names.join(' and ') : matchName(m);
        return (
          <div key={r.key} className="keep" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, marginBottom: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="dot" aria-hidden="true" style={{ width: 10, height: 10, '--c': (HUE[m.intent] || hue).c, '--g': (HUE[m.intent] || hue).g }} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="h2">{name}</span>
                <span className="small" style={{ color: (HUE[m.intent] || hue).c }}>{(HUE[m.intent] || hue).label}</span>
              </span>
              <span className="small tnum">met at {hhmm(m.at)}</span>
            </span>
            {r.done ? <span className="small" style={{ color: 'var(--ok)' }}>{FINISH.done}</span>
              : r.many ? (
                <>
                  <span className="small">{JOIN.leaveSub}</span>
                  <Cta hue="finish" onClick={() => onAsk(m)}>{FINISH.ask}</Cta>
                </>
              )
              : m.finishAsked === 'you' ? <span className="small">{FINISH.waiting(name)}</span>
              : (
                <>
                  {m.notYetAt ? <span className="small">{FINISH.notYet(name)}</span> : null}
                  <Cta hue="finish" onClick={() => onAsk(m)}>{FINISH.ask}</Cta>
                </>
              )}
          </div>
        );
      }) : <div className="lede muted">{FINISH.none}</div>}
    </div>
  );
}

/** The other side of LET'S FINISH: the one who was asked says finish, or not yet. */
export function Thanks({ match, onYes, onNo }) {
  const hue = HUE.finish;
  return (
    <div className="scr tall">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
        <span className="micro" style={{ color: hue.c }}>{FINISH.thanksWho(matchName(match))}</span>
        <h1 className="h1">{FINISH.thanksTitle}</h1>
        <span className="lede">{FINISH.thanksSub}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 26 }}>
        <Cta hue="finish" onClick={onYes}>{FINISH.yes}</Cta>
        <Cta plain onClick={onNo}>{FINISH.no}</Cta>
      </div>
    </div>
  );
}
