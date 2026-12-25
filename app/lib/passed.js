// NOT FOR ME: people this person would rather not see in their own lists tonight, by the handle this phone knows them under.
// The phone takes them off its lists at once, signal or not, and says so to the relay, so that a wave of theirs does not call
// the wristband or the phone either. It is not a block: they still see whoever passed on them and are told nothing, and a
// match made before stays. For somebody who needs more than this, Block and Report stand beside it.

export const PASSED_MAX = 60;
const LISTS = ['near', 'wall', 'floor', 'teams'];

/** The view without the people passed on. The same object when nobody was, so that nothing draws again for it. */
export function withoutPassed(view, passed) {
  if (!passed?.length) return view;
  const gone = new Set(passed.map((x) => x.handle));
  const out = { ...view };
  let any = false;
  for (const list of LISTS) {
    if (!view[list]?.some((x) => gone.has(x.handle))) continue;
    out[list] = view[list].filter((x) => !gone.has(x.handle));
    any = true;
  }
  return any ? out : view;
}

/**
 * The view without whoever was blocked, before the relay has heard of it: with no signal a block holds on this phone at
 * once, their meeting too. By the handle or the match that was blocked; undone, they are back as last heard.
 */
export function withoutBlocked(view, blocked) {
  const out = withoutPassed(view, blocked);
  const gone = new Set((blocked ?? []).map((x) => x.handle));
  if (!out.matches?.some((m) => gone.has(m.id))) return out;
  return { ...out, matches: out.matches.filter((m) => !gone.has(m.id)) };
}

/** The meetings this phone kept (by id), without those blocked: what it shows while it has no view at all. */
export const keptWithout = (kept, blocked) => (blocked?.length && kept
  ? Object.fromEntries(Object.entries(kept).filter(([, m]) => !blocked.some((x) => x.handle === m.id))) : kept);

/** The list with one more on it, the oldest going first past PASSED_MAX. */
export const passOn = (passed, handle, band, at) => [...(passed ?? []).filter((x) => x.handle !== handle), { handle, band: band || '', at }].slice(-PASSED_MAX);
