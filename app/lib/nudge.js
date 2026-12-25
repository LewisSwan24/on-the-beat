// Two things a phone says by itself about the show, from the times it was given and its own clock: the break is on, for
// someone with nothing on, and the headline is about to start. Each once a night, and neither where no times were given.

import { hasTimes, minsTo, phaseOf } from './phase.js';

const SOON_MINS = 5;

/** 'break', 'headline' or null. `said` is what tonight has already said; `idle` is nothing on, and not in NOT NOW. */
export function nudgeNow({ show, date, said = [], idle }) {
  if (!hasTimes(show)) return null;
  const phase = phaseOf(show, date);
  if (show.headline && !said.includes('headline')) {
    const left = minsTo(show, 'headline', date);
    if (left > 0 && left <= SOON_MINS) return 'headline';
  }
  // Not in the last ten minutes of it: there is no time left to meet anyone.
  if (show.break && phase === 'BREAK' && idle && !said.includes('break') && minsTo(show, 'headline', date) > 10) return 'break';
  return null;
}
