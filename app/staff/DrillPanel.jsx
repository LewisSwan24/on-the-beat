import { useState } from 'react';

/**
 * Three made-up asks to answer before doors, for somebody new to this page. All of it is on this screen: nothing is sent,
 * nobody's phone changes, and the real reports stay where they are above and below it. Each step names a button that
 * the page has, says what to do, and then what the guest's phone would say.
 */
const CASES = [
  {
    id: 'help', head: 'Someone needs help', where: 'now near the bar', why: 'I feel dizzy.',
    steps: [
      { say: 'It comes up in red above everything, on every staff device here, with a sound. First take it, so nobody else sets off too.', tap: 'I’VE GOT THIS', then: 'The team sees who has it.' },
      { say: 'Tell them you are coming before you walk.', tap: 'ON THE WAY', then: 'Their phone says: Someone is on the way.' },
      { say: 'You can write to them while you look for them. Their screen says they asked, so you know who it is.', tap: 'SEND', text: 'Stay by the bar, I have a blue shirt.', then: 'It is on their phone now. Nobody else sees it.' },
      { say: 'Only when they are okay, and not before.', tap: 'HANDLED', then: 'Their phone says it is dealt with, and that they can ask again.' },
    ],
  },
  {
    id: 'low', head: 'Someone needs help', where: 'now near the stage', why: 'He keeps following me.',
    red: 'They asked without it showing: somebody near them may be the reason. Walk over as if by chance, and do not say that they asked.',
    steps: [
      { say: 'The red line matters most here. Their phone hides that they asked, because whoever stands beside them could see it. Take it.', tap: 'I’VE GOT THIS', then: 'The team sees who has it.' },
      { say: 'Say that you are coming. Their phone does not buzz.', tap: 'ON THE WAY', then: 'Their phone says only: Question seen.' },
      { say: 'Walk past as you would anyway, with nothing in your hand that shows this page. Talk about something ordinary, such as a ticket check, and get them a few steps away before you ask anything. Close it only when they are okay.', tap: 'HANDLED', then: 'The line about a question goes from their screen. Nothing else changes on it.' },
    ],
  },
  {
    id: 'person', head: 'About someone · P-12 · reported once by 1 person', where: 'now near the stage', why: 'Will not leave me alone.',
    steps: [
      { say: 'Nobody here has a name, only a number for tonight, and you are not told who reported them. Take it, and go and look first.', tap: 'I’VE GOT THIS', then: 'The team sees who has it.' },
      { say: 'Add a note of what you saw, for whoever is on next.', tap: 'SAVE', text: 'Spoke to them at the stage, 21:40.', then: 'Only the team sees notes. They go at six in the morning.' },
      { say: 'If it goes on, take them off the app for tonight. They can be let back on.', tap: 'TAKE OFF THE APP', then: 'They are hidden, their meetings end, and their phone says the venue team did it.' },
      { say: 'Then close it.', tap: 'HANDLED', then: 'Whoever reported it sees that the team has dealt with it.' },
    ],
  },
];

export function DrillPanel() {
  const [at, setAt] = useState(null);   // { of, step, done }: which case, how far, and whether the right one was just tapped
  if (!at) {
    return (
      <section className="staff-opener" aria-label="Practise">
        <div className="staff-line" style={{ justifyContent: 'space-between' }}>
          <span className="label">Practise</span>
          <button type="button" className="btn-s" onClick={() => setAt({ of: 0, step: 0, done: false })}>START</button>
        </div>
        <p className="small">New to this page? Answer three made-up asks, one step at a time. Nothing is sent.</p>
      </section>
    );
  }
  const c = CASES[at.of];
  const step = c.steps[at.step];
  const last = at.step === c.steps.length - 1;
  const end = last && at.of === CASES.length - 1;
  const next = () => setAt(end ? null : last ? { of: at.of + 1, step: 0, done: false } : { ...at, step: at.step + 1, done: false });
  return (
    <section className="staff-opener staff-drill" aria-label="Practise">
      <div className="staff-line" style={{ justifyContent: 'space-between' }}>
        <span className="staff-kind">PRACTICE, NOT REAL</span>
        <button type="button" className="btn-s" onClick={() => setAt(null)}>STOP</button>
      </div>
      <div className="h2">{c.head}</div>
      <div className="small">{c.where}</div>
      <p className="staff-why body">{c.why}</p>
      {c.red ? <p className="body staff-error">{c.red}</p> : null}
      <p className="body">{step.say}</p>
      {step.text ? <p className="staff-why body">{step.text}</p> : null}
      <div role="status">{at.done ? <p className="small">{step.then}</p> : null}</div>
      <div className="staff-line">
        <button key={at.of + '-' + at.step + at.done} type="button" className="btn-s" autoFocus onClick={at.done ? next : () => setAt({ ...at, done: true })}>
          {at.done ? (end ? 'DONE' : 'NEXT') : step.tap}
        </button>
        <span className="small tnum" translate="no">{CASES.slice(0, at.of).reduce((n, x) => n + x.steps.length, 0) + at.step + 1}/{CASES.reduce((n, x) => n + x.steps.length, 0)}</span>
      </div>
    </section>
  );
}
