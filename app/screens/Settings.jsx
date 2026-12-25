import { useEffect, useState } from 'react';
import { CHECKIN, KEEPS, NUDGE, SETTINGS, TELL } from '../copy.js';
import { BUZZ } from '../lib/buzzes.js';
import { canBuzz, tryBuzz } from '../lib/device.js';
import { LANGS, langNow } from '../i18n/index.js';
import { voiceFor, whenVoices } from '../lib/aloud.js';
import { TEXT } from '../lib/looks.js';
import { Back } from '../ui.jsx';

/** A few choices side by side, one of them on. */
function Choice({ title, sub, options, value, onPick, raw }) {
  return (
    <div className="set" role="group" aria-label={title}>
      <span className="h2">{title}</span>
      {sub ? <span className="small">{sub}</span> : null}
      <div className="set-row">
        {options.map(([id, label]) => (
          <button key={id} type="button" className="chip" aria-pressed={value === id} translate={raw ? 'no' : undefined} onClick={() => onPick(id)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ title, sub, on, onFlip }) {
  return (
    <div className="set set-toggle">
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span className="h2">{title}</span>
        <span className="small">{sub}</span>
      </span>
      <button type="button" className="switch" role="switch" aria-checked={on} aria-label={title} onClick={() => onFlip(!on)}>
        <span className="rail"><span className="knob" /></span>
      </button>
    </div>
  );
}

/** Some of the settings under one heading, so that a long list can be found the way through, by eye or by ear. */
const Part = ({ title, children }) => (
  <section className="setpart" aria-label={title}>
    <h2 className="label">{title}</h2>
    {children}
  </section>
);

/** Told while the phone is asleep: a switch where this browser can, or why it cannot. */
function TellMe({ tell }) {
  const can = ['off', 'on', 'asking'].includes(tell.state);
  if (can) return <Toggle title={TELL.title} sub={TELL.sub} on={tell.state === 'on'} onFlip={tell.flip} />;
  return (
    <div className="set">
      <span className="h2">{TELL.title}</span>
      <span className="small">{TELL[tell.state]}</span>
    </div>
  );
}

/** How the app looks and feels on this phone. Every choice takes at once, and stays on this phone. */
export function Settings({ looks, onChange, onBack, calm, onCalm, low, onLow, noArea, onNoArea, slow, onSlow, dim, onDim, tell, kept, nights, onRemove, onDropNights, onErase }) {
  const w = SETTINGS;
  const [, voicesIn] = useState(0);   // some phones list their voices only after a while
  useEffect(() => whenVoices(() => voicesIn((n) => n + 1)), []);
  const canSay = looks.speak || !!voiceFor(langNow());
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{w.title}</h1>
      <span className="small" style={{ marginBottom: 6 }}>{w.sub}</span>
      <div className="scroll" style={{ gap: 0, paddingBottom: 26 }}>
        <Part title={w.parts.read}>
          <Choice title={w.lang} sub={w.langSub} options={LANGS} raw value={langNow()} onPick={(lang) => onChange({ lang })} />
          <Choice title={w.text} options={TEXT} value={looks.text} onPick={(text) => onChange({ text })} />
          <Toggle title={w.easy} sub={w.easySub} on={looks.easy} onFlip={(easy) => onChange({ easy })} />
          <Toggle title={w.contrast} sub={w.contrastSub} on={looks.contrast} onFlip={(contrast) => onChange({ contrast })} />
          <Toggle title={w.list} sub={w.listSub} on={looks.list} onFlip={(list) => onChange({ list })} />
          <Toggle title={w.longer} sub={w.longerSub} on={looks.longer} onFlip={(longer) => onChange({ longer })} />
        </Part>
        <Part title={w.parts.feel}>
          {canSay ? <Toggle title={w.speak} sub={w.speakSub} on={looks.speak} onFlip={(speak) => onChange({ speak })} /> : null}
          <Toggle title={w.still} sub={w.stillSub} on={looks.still} onFlip={(still) => onChange({ still })} />
          <Toggle title={w.buzz} sub={w.buzzSub} on={looks.buzz} onFlip={(buzz) => onChange({ buzz })} />
          {canBuzz() ? (
            <section className="set" aria-label={w.feel}>
              <span className="h2">{w.feel}</span>
              <span className="small">{w.feelSub}</span>
              <div className="kinds">{Object.keys(BUZZ).map((k) => <button key={k} type="button" className="chip" onClick={() => tryBuzz(k)}>{w.feels[k]}</button>)}</div>
            </section>
          ) : null}
          <Toggle title={w.flash} sub={w.flashSub} on={looks.flash} onFlip={(flash) => onChange({ flash })} />
          <Toggle title={w.saver} sub={w.saverSub} on={looks.saver} onFlip={(saver) => onChange({ saver })} />
        </Part>
        <Part title={w.parts.told}>
          {tell ? <TellMe tell={tell} /> : null}
          <Toggle title={NUDGE.setting} sub={NUDGE.settingSub} on={looks.nudge} onFlip={(nudge) => onChange({ nudge })} />
          <Toggle title={w.spoil} sub={w.spoilSub} on={looks.noSpoil} onFlip={(noSpoil) => onChange({ noSpoil })} />
          <Toggle title={w.hush} sub={w.hushSub} on={looks.hush} onFlip={(hush) => onChange({ hush })} />
          <Toggle title={CHECKIN.setting} sub={CHECKIN.settingSub} on={looks.checkIn} onFlip={(checkIn) => onChange({ checkIn })} />
        </Part>
        <Part title={w.parts.own}>
          <Toggle title={w.low} sub={w.lowSub} on={low} onFlip={onLow} />
          <Toggle title={w.noArea} sub={w.noAreaSub} on={noArea} onFlip={onNoArea} />
        </Part>
        <Part title={w.parts.band}>
          <Toggle title={w.calm} sub={w.calmSub} on={calm} onFlip={onCalm} />
          <Toggle title={w.slow} sub={w.slowSub} on={slow} onFlip={onSlow} />
          <Toggle title={w.dim} sub={w.dimSub} on={dim} onFlip={onDim} />
        </Part>
        <section className="set" aria-label={KEEPS.title}>
          <span className="h2">{KEEPS.title}</span>
          <span className="small">{KEEPS.sub}</span>
          <span className="body">{KEEPS.contacts}</span>
          {kept.length ? kept.map((k) => (
            <div key={k.night + k.id} className="keepline">
              <span className="body" translate="no">{k.name || k.contact}</span>
              <button type="button" className="btn-s" aria-label={KEEPS.removeLabel(k.name || k.contact)} onClick={() => onRemove(k)}>{KEEPS.remove}</button>
            </div>
          )) : <span className="small">{KEEPS.none}</span>}
          {nights ? (
            <div className="keepline">
              <span className="body tnum">{KEEPS.nights(nights)}</span>
              <button type="button" className="btn-s" onClick={onDropNights}>{KEEPS.dropNights}</button>
            </div>
          ) : null}
          <span className="small">{KEEPS.allSub}</span>
          <button type="button" className="btn-s" style={{ alignSelf: 'flex-start', '--c': 'var(--stop)', '--f': 'var(--stop)' }} onClick={onErase}>{KEEPS.all}</button>
        </section>
      </div>
    </div>
  );
}
