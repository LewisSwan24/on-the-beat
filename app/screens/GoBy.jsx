import { useState } from 'react';
import { GOBY } from '../copy.js';
import { nextClock } from '../lib/goby.js';
import { hhmm } from '../lib/phase.js';

/** TIME TO GO: one time tonight, for this person alone. `at` is the one that stands, or null. */
export function GoBy({ at, onSet }) {
  const [v, setV] = useState(at ? hhmm(at) : '');
  const next = nextClock(v);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (next) onSet(next); }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <label className="body" htmlFor="goby">{GOBY.when}</label>
      <div className="field"><input id="goby" type="time" value={v} onChange={(e) => setV(e.target.value)} required /></div>
      {v && !next ? <span className="small" role="status">{GOBY.far}</span> : null}
      <button type="submit" className="cta" disabled={!next} style={{ '--c': 'var(--hi)', '--g': 'transparent' }}>{GOBY.set}</button>
      {at ? <button type="button" className="ghost" onClick={() => onSet(null)}>{GOBY.off}</button> : null}
    </form>
  );
}
