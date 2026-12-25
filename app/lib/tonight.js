// What is still to come tonight, and what has been, in one list by the clock: the show's five times as the venue gave or
// moved them, this person's own meetings, and when a card they put up for a while goes off. Nothing in it is new: it is
// gathered from what the phone already shows in other places.

import { PHASES, hasTimes, hhmm, timesOf } from './phase.js';

const KEYS = ['doors', 'support', 'break', 'headline', 'end'];

/** [{ at, clock, kind, ... }] by time. A show with no times gives none of its own. `past` marks what has begun. */
export function tonightList({ show, moved, matches = [], until = null, goBy = null, date = new Date() }) {
  const rows = [];
  const day = new Date(date);
  if (day.getHours() < 6) day.setDate(day.getDate() - 1);   // the small hours are the evening before's
  day.setHours(0, 0, 0, 0);
  if (hasTimes(show)) {
    const mins = timesOf(show);
    for (const [i, k] of KEYS.entries()) {
      if (!show[k]) continue;   // one the venue did not give is not made up here
      const d = new Date(day);
      d.setMinutes(mins[k]);
      rows.push({ at: d.getTime(), clock: show[k], kind: 'show', name: k === 'end' ? 'ENDS' : PHASES[i], moved: !!moved });
    }
  }
  for (const m of matches) {
    if (m.meetAt && !m.foundAt && !m.finishedAt && m.meetAt > date.getTime()) rows.push({ at: m.meetAt, clock: hhmm(m.meetAt), kind: 'meet', match: m });
  }
  if (until && until > date.getTime()) rows.push({ at: until, clock: hhmm(until), kind: 'card' });
  if (goBy && goBy > date.getTime()) rows.push({ at: goBy, clock: hhmm(goBy), kind: 'go' });
  return rows.sort((a, b) => a.at - b.at).map((r) => ({ ...r, past: r.at <= date.getTime() }));
}
