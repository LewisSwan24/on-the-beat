// TIME TO GO: the time somebody set for themself to leave by, for a last train or a lift home. Their phone keeps it for the
// night and says it to the relay, which calls their wristband or their sleeping phone when it comes. Nobody else is told.

export const GO_AHEAD_MS = 12 * 3600_000;   // the furthest off one can be: this is about tonight

/** The next moment the clock reads "22:40" after `now`, or null when that is not a time, or is not tonight. */
export function nextClock(clock, now = Date.now()) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock ?? '');
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  const d = new Date(now);
  d.setHours(+m[1], +m[2], 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);   // the clock's next day: not always 24 hours
  const at = d.getTime();
  return at - now <= GO_AHEAD_MS ? at : null;
}
