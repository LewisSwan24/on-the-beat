import { LANGS, langNow, langTag, lineIn } from '../i18n/index.js';
import { useEffect, useState } from 'react';
import { BIG, HUE, TALK } from '../copy.js';
import { holdScreen, reducedMotion } from '../lib/device.js';
import { hushAloud, sayAloud, voiceFor, whenVoices } from '../lib/aloud.js';
import { NOTE_MAX } from '../lib/talk.js';
import { hhmm } from '../lib/phase.js';
import { Back } from '../ui.jsx';

const BIG_MAX = 80;

/** Between MEET and FOUND: a few words to the people you met about where you are — a ready line, or your own. */
export function Talk({ talk, hue, onSend }) {
  const [text, setText] = useState('');
  const send = (said) => {
    const t = said.trim();
    if (!t) return;
    onSend(t.slice(0, NOTE_MAX));
    setText('');
  };
  return (
    <section className="talk" style={{ '--c': (HUE[hue] || HUE.hi).c }} aria-label={TALK.title}>
      <div className="h2">{TALK.title}</div>
      <div className="small" style={{ marginTop: 2 }}>{TALK.sub}</div>
      {talk.notes.length ? (
        <ol className="notes" aria-live="polite">
          {talk.notes.map((n) => (
            <li key={n.at + n.text} className={n.mine ? 'mine' : ''}>
              <span className="micro">{n.mine ? TALK.you : n.name} · {hhmm(n.at)}</span>
              <span className="body" translate={TALK.ready.includes(n.text) ? undefined : 'no'}>{n.text}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="ready">
        {TALK.ready.map((line) => (
          <button key={line} type="button" className="chip" onClick={() => send(line)}>{line}</button>
        ))}
      </div>
      <form className="say" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <div className="field">
          <input value={text} onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX))} maxLength={NOTE_MAX}
            placeholder={TALK.placeholder} aria-label={TALK.placeholder} enterKeyHint="send" />
        </div>
        <button type="submit" className="send" disabled={!text.trim()}>{TALK.send}</button>
      </form>
    </section>
  );
}

/** A line on the whole screen, `ours` in the language the reader picked and anything else as it was typed. A tap puts it down. */
export function Shown({ text, ours, read, onDown }) {
  useEffect(() => holdScreen(), []);
  const [, setVoices] = useState(0);
  useEffect(() => whenVoices(() => setVoices((n) => n + 1)), []);
  useEffect(() => hushAloud, []);   // put down, it stops talking
  // The longer the words, the smaller they are set, so that all of them are on the screen.
  const n = [...text].length;
  const size = n <= 12 ? 'xl' : n <= 30 ? 'l' : 'm';
  const spoken = ours ? read : /\p{Script=Han}/u.test(text) ? (langNow() === 'hant' ? 'hant' : 'zh') : 'en';
  const words = lineIn(ours ? read : 'en', text);
  return (
    <>
      <button type="button" className="bigwords" data-size={size} onClick={onDown}>
        <span className="said" role="status" translate="no" lang={ours ? langTag(read) : undefined}>{words}</span>
        <span className="micro">{BIG.down}</span>
      </button>
      {voiceFor(spoken) ? <button type="button" className="aloud" onClick={() => sayAloud(words, spoken)}>{BIG.aloud}</button> : null}
    </>
  );
}

/** Words as big as the phone can show them: a ready line, or the person's own. Nothing leaves the phone. */
export function BigWords({ onBack }) {
  const [text, setText] = useState('');
  const [up, setUp] = useState('');
  const [read, setRead] = useState(langNow());   // the language the other person reads, for the ready lines
  if (up) return <Shown text={up} ours={BIG.ready.includes(up)} read={read} onDown={() => setUp('')} />;
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{BIG.title}</h1>
      <span className="small" style={{ marginBottom: 14 }}>{BIG.sub}</span>
      <div className="scroll" style={{ gap: 10, paddingBottom: 26 }}>
        <div className="ready" role="group" aria-label={BIG.read}>
          <span className="micro" style={{ alignSelf: 'center' }}>{BIG.read}</span>
          {LANGS.map(([id, name]) => <button key={id} type="button" className="chip" translate="no" aria-pressed={read === id} onClick={() => setRead(id)}>{name}</button>)}
        </div>
        {BIG.ready.map((line) => <button key={line} type="button" className="startrow" style={{ '--c': 'var(--line-2)' }} onClick={() => setUp(line)}><span className="h2">{line}</span></button>)}
        <form className="say" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setUp(text.trim()); }}>
          <div className="field">
            <input value={text} maxLength={BIG_MAX} onChange={(e) => setText(e.target.value)} placeholder={BIG.placeholder} aria-label={BIG.placeholder} enterKeyHint="done" />
          </div>
          <button type="submit" className="send" disabled={!text.trim()}>{BIG.show}</button>
        </form>
      </div>
    </div>
  );
}

/** The number, as big as the phone can show it, in the card's colour: held up over a crowd. */
export function HoldUp({ number, hue, onClose }) {
  useEffect(() => holdScreen(), []);
  const h = HUE[hue] || HUE.hi;
  return (
    <button type="button" className={'holdup' + (reducedMotion() ? '' : ' pulse')} onClick={onClose}
      style={{ '--c': h.c, '--g': h.g }} aria-label={'Meeting number ' + number + '. ' + TALK.holdUpSub}>
      <span className="n tnum">{number}</span>
      <span className="micro">{TALK.holdUpSub}</span>
    </button>
  );
}
