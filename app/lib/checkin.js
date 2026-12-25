// Two things a phone says by itself about a meeting, from its own clock: that one set for later is due, and, a while after
// two people found each other, whether all is well. Both are this phone's own: the relay is asked nothing, told nothing.

const MIN = 60_000;
export const CHECK_AFTER_MS = 15 * MIN;
const CHECK_UNTIL_MS = 75 * MIN;    // looked at later than this, the moment is over
const DUE_EARLY_MS = 2 * MIN;       // as the number comes back (relay/band.js meetingOpen)
const DUE_LATE_MS = 5 * MIN;

const newest = (list, at) => [...list].sort((a, b) => at(b) - at(a))[0] ?? null;

/** The meeting set for later whose time is here, not yet said (`said` holds id@time), or null. */
export const dueMeeting = (matches, said, now) => newest(matches.filter((m) => m.meetAt && !m.foundAt && !m.finishedAt
  && now >= m.meetAt - DUE_EARLY_MS && now < m.meetAt + DUE_LATE_MS && m.movedAt && m.meetAt > m.movedAt + DUE_EARLY_MS
  && !said.includes(dueKey(m))), (m) => m.meetAt);
export const dueKey = (m) => (m.group ?? m.id) + '@' + m.meetAt;

const LAPSED_MS = 15 * MIN;
/** The meeting whose number has just gone out with nobody found, not yet said, or null. `on` says whether a number shows. */
export const lapsedMeeting = (matches, said, now, on) => newest(matches.filter((m) => !m.foundAt && !m.found && !m.finishedAt && !m.noMore
  && (m.meetAt ?? m.at) < now && !on(m, now) && now - (m.meetAt ?? m.at) < 2 * LAPSED_MS && !said.includes(dueKey(m))), (m) => m.meetAt ?? m.at);

/** The meeting to ask about: found a while ago, still going, and not asked about yet. One a meeting, however many are in it. */
export const checkMeeting = (matches, asked, now) => newest(matches.filter((m) => m.foundAt && !m.finishedAt
  && now - m.foundAt >= CHECK_AFTER_MS && now - m.foundAt < CHECK_UNTIL_MS && !asked.includes(m.group ?? m.id)), (m) => m.foundAt);
