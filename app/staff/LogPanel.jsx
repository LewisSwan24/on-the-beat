import { useState } from 'react';
import { CARDS } from '../../relay/cards.js';
import { INFO_TOPICS, WAIT_PLACES } from '../../relay/venue-info.js';

const FIRST = 6;   // shown before SHOW ALL

const SAYS = {
  notice: 'Notice sent:',
  loud: 'Important notice sent:',
  late: 'Planned notice not sent, its time had passed:',
  noticeOff: 'Notice taken down.',
  times: 'The show’s times changed.',
  timesBack: 'The show’s times put back as listed.',
  opener: 'First song named:',
  openerOff: 'First song taken back.',
  closed: 'Cards closed:',
  open: 'All cards opened.',
  spots: 'Meeting spots changed.',
  quiz: 'Quiz put on the phones.',
  quizOff: 'Quiz taken off.',
  quiet: 'Quiet set started.',
  quietOff: 'Quiet set ended.',
  quietPlan: 'Quiet set planned.',
  paused: 'The app paused.',
  resumed: 'The app let go on.',
  seated: 'Tonight set to seated.',
  unseated: 'Tonight set to standing.',
  back: 'Wristbands asked back.',
  backOff: 'The ask for wristbands taken down.',
  info: 'Good to know changed:',
  waits: 'Waiting time said:',
  handed: 'Handed in:',
  handedBack: 'Something handed in was given back.',
  wipe: 'A reported person’s posts taken down.',
  off: 'Somebody taken off the app for tonight.',
  on: 'Somebody let back on the app.',
  signout: 'The other devices signed out.',
};

/** What a line is about: the venue's own words as they are, cards and topics by their names here. */
function About({ x }) {
  if (!x.text) return null;
  if (x.kind === 'closed') return <strong>{x.text.split(',').map((id) => CARDS.find((c) => c.id === id)?.label ?? id).join(', ')}</strong>;
  if (x.kind === 'waits') return <strong>{WAIT_PLACES[x.text] ?? x.text}</strong>;
  if (x.kind === 'info') return <strong>{INFO_TOPICS[x.text] ?? x.text}</strong>;
  return <strong translate="no">{x.text}</strong>;
}

/** What the team changed tonight and when, from any of its devices, so that two people on shift do not undo each other. */
export function LogPanel({ log, timeOf }) {
  const [all, setAll] = useState(false);
  const lines = [...log].reverse();
  return (
    <section className="staff-opener" aria-label="What the team did tonight">
      <div className="label">What the team did tonight</div>
      <p className="small">Every change made from this page, on any device. Reports keep their own times. It goes with the night.</p>
      {lines.length ? (
        <ul className="staff-log">
          {(all ? lines : lines.slice(0, FIRST)).map((x) => (
            <li key={x.id} className="small"><span className="staff-time">{timeOf(x.at)}</span> <span>{SAYS[x.kind] ?? x.kind}</span> <About x={x} /></li>
          ))}
        </ul>
      ) : <p className="small">Nothing yet.</p>}
      {lines.length > FIRST ? <button type="button" className="btn-s" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'SHOW FEWER' : 'SHOW ALL'}</button> : null}
    </section>
  );
}
