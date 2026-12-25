// Between MEET and FOUND: the notes of the meeting a match is part of, as the relay sends them.

/** As long as the relay keeps a note (relay/room.js NOTE_MAX). */
export const NOTE_MAX = 60;

/** The talk of the meeting this match is part of, or null once it has closed (everyone found, or you left). */
export const talkFor = (view, match) => (match ? view?.talk?.[match.group ?? match.id] ?? null : null);

/** Whether the person in this meeting has written something this phone still shows: what a report about them can carry. */
export function wroteToMe(view, matchId) {
  const m = (view?.matches ?? []).find((x) => x.id === matchId);
  const theirs = (talkFor(view, m)?.notes ?? []).filter((n) => !n.mine);
  // With more than two in a meeting, only what stands under their own name.
  return theirs.some((n) => !m.with?.length || (!!n.name && n.name === m.name));
}
