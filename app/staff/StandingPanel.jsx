import { useState } from 'react';
import { CARDS } from '../../relay/cards.js';

const SAYS = {
  paused: 'The app is paused, since',
  quiet: 'Quiet set, until',
  quietNext: 'Quiet set, from',
  notice: 'On every phone:',
  plans: 'Notices waiting, the next at',
  cards: 'Cards closed:',
  cardsAt: 'These cards close at',
  openAt: 'Every card opens at',
  spots: 'Meeting spots closed:',
  seated: 'Tonight is set to seated.',
  back: 'Wristbands asked back:',
};

/** What the team has set that is still in force, and the way to each. */
export function StandingPanel({ list, timeOf, onGo }) {
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  return (
    <section className="staff-opener" aria-label="Where things stand">
      <div className="staff-line" style={{ justifyContent: 'space-between' }}>
        <span className="label">Where things stand</span>
        <span className="staff-line"><span className="small tnum">{list.length}</span>
          <button type="button" className="btn-s" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'HIDE' : 'SHOW'}</button></span>
      </div>
      {open ? (
        <ul className="staff-ready staff-standing">
          {list.map((x) => (
            <li key={x.id + (x.at ?? '')}>
              <span className="body">
                <span>{SAYS[x.id]}</span>
                {x.at ? <strong className="tnum"> {timeOf(x.at)}</strong> : null}
                {x.n > 1 ? <span className="small tnum" translate="no"> ({x.n})</span> : null}
                {x.cards?.length ? <> <strong>{x.cards.map((id) => CARDS.find((c) => c.id === id)?.label ?? id).join(', ')}</strong></> : null}
                {x.words ? <> <strong translate="no">{x.words}</strong></> : null}
              </span>
              <button type="button" className="btn-s" onClick={() => onGo(x.tab)}>GO</button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
