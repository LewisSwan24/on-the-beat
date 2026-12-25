import { useState } from 'react';
import { LANGS, langNow } from '../i18n/index.js';
import { Shown } from '../screens/Talk.jsx';

const WORDS_MAX = 80;

/** What somebody on the team most needs to say to a guest who cannot hear them, or reads another language. */
export const TEAM_LINES = [
  'I’m with the venue team. Are you okay?',
  'What do you need? Type it here.',
  'First aid is on the way. I’ll stay with you.',
  'Come with me. It is quieter over there.',
  'Would you like someone to walk you out?',
  'Please move back a little. Thank you.',
];

/** SHOW A GUEST: a line on the whole of this screen, held up. Nothing of it is sent or kept. */
export function HoldPanel() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [up, setUp] = useState('');
  const [read, setRead] = useState(langNow());
  if (up) return <Shown text={up} ours={TEAM_LINES.includes(up)} read={read} onDown={() => setUp('')} />;
  return (
    <section className="staff-opener" aria-label="Show a guest">
      <div className="staff-line" style={{ justifyContent: 'space-between' }}>
        <span className="label">Show a guest</span>
        <button type="button" className="btn-s" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'HIDE' : 'SHOW'}</button>
      </div>
      <p className="small">Words on the whole screen, for a guest who can’t hear you or reads another language. Nothing is sent.</p>
      {open ? (
        <>
          <div className="staff-line" role="group" aria-label="They read">
            <span className="small">They read</span>
            {LANGS.map(([id, name]) => <button key={id} type="button" className="btn-s" translate="no" aria-pressed={read === id} onClick={() => setRead(id)}>{name}</button>)}
          </div>
          <div className="staff-tracks">{TEAM_LINES.map((x) => <button key={x} type="button" className="btn-s" onClick={() => setUp(x)}>{x}</button>)}</div>
          <form className="staff-line" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setUp(text.trim()); }}>
            <input className="staff-input staff-team-note" value={text} maxLength={WORDS_MAX} onChange={(e) => setText(e.target.value)} placeholder="Your words, or theirs" aria-label="Your words, or theirs" autoComplete="off" />
            <button type="submit" className="btn-s" disabled={!text.trim()}>SHOW IT</button>
          </form>
        </>
      ) : null}
    </section>
  );
}
