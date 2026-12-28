// ON THE BEAT — which night a moment belongs to, at the venue.
//
// A night runs to 06:00: a gig that ends at one in the morning is still that
// evening's night. The relay ends a night at 06:00 in the venue's time zone
// (`nightTz`, an IANA name), which defaults to the relay machine's own. 06:00
// is read off the clock there, not counted from midnight: on the night the
// clocks change it is five hours after midnight, or seven.

const made = new Map();   // the time zone -> its formatter: making one costs far more than using it
const clockIn = (tz) => {
  if (!made.has(tz)) made.set(tz, new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }));
  return made.get(tz);
};

/** The night `ms` belongs to, as YYYY-MM-DD in `tz`: before 06:00 it is still the night before. */
export function nightOf(ms, tz) {
  const parts = clockIn(tz).formatToParts(new Date(ms));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day') - (get('hour') < 6 ? 1 : 0))).toISOString().slice(0, 10);
}
