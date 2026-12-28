// ON THE BEAT — GET HELP, and what became of a report: what the relay's `reported` (this person's own, newest last) means
// for the phone. Nothing here is about anyone else.

// An ask for help that the relay has not shown back yet (App.jsx): how long it reads as being sent, how long after
// each try it is said again, further apart each time since the relay counts them, and when it is old enough to ask first.
export const ASKING_MS = 6000;
export const ASK_AGAIN_MS = [8000, 30_000, 2 * 60_000, 5 * 60_000];
export const ASK_OLD_MS = 10 * 60_000;
/** How long after a cancel has arrived the ask is still not shown, for a view that was on its way before it. */
export const TAKEN_BACK_MS = 15_000;

/** The ask for help still open, or null. */
export const helpNow = (view) => {
  const open = (view?.reported ?? []).filter((r) => r.help && !r.handledAt).at(-1);
  // Nobody on the team is there to read it, and nobody has said they are coming.
  return open ? { ...open, ...(view.teamAway && !open.comingAt ? { away: true } : {}) } : null;
};

/** Is this the ask that was taken back? By the names this phone sent it under, or by its time. One made since has neither. */
export const isOver = (help, over) => !!help && !!over?.over && ((!!help.name && !!over.but?.includes(help.name)) || help.at === over.at);

/**
 * The ask the team holds, as this phone keeps it for the night, after a view. A relay that starts again without its night has
 * forgotten the ask while somebody still waits, so then it is asked again by itself: `lost` is what to ask. An ask the team
 * dealt with is shown as such and is not lost, nor is one this person took back (`over`): that is held until the relay is known to
 * have heard it (`settled`).
 */
export function heldAsk(view, open, { settled = true } = {}) {
  const help = helpNow(view);
  if (open?.over && !settled && (!help || isOver(help, open))) return { open, lost: null };
  if (help) {
    // `seen`: its time as last shown, which moves when it is asked again; a cancel with no signal, over a page loaded again, names it.
    const same = open?.id === help.id && !open.over;
    return { open: same && (open.seen ?? open.at) === help.at ? open : { id: help.id, at: same ? open.at : help.at, kind: help.kind ?? null, ...(same ? { seen: help.at } : {}), ...(help.low ? { low: true } : {}) }, lost: null };
  }
  const known = !open || open.over || (view?.reported ?? []).some((r) => r.help && r.id === open.id);
  return { open: null, lost: known ? null : { kind: open.kind, at: open.at, again: true, ...(open.low ? { low: true } : {}) } };
}

/**
 * What changed since the last view, as one thing to say: the team is on the way, or it has dealt with a report. `known`
 * is a Map of id -> the state last said, filled here; the first view only fills it, so a reload says nothing twice.
 */
export function reportNews(view, known, first) {
  let say = null;
  for (const r of view?.reported ?? []) {
    const at = r.reply?.at ?? 0;
    if (at && known.get('reply ' + r.id) !== at && !first && !r.low) say = 'reply';
    if (at) known.set('reply ' + r.id, at);
  }
  for (const r of view?.reported ?? []) {
    const state = r.okAt ? 'ok' : r.handledAt ? 'handled' : r.comingAt ? 'coming' : 'sent';
    const was = known.get(r.id);
    if (was === state) continue;
    known.set(r.id, state);
    if (first || r.low) continue;   // asked for without it showing: the line on the screen says it, and nothing calls out
    if (state === 'coming') say = 'coming';
    else if (state === 'sent' && was === 'coming') say = 'off';
    else if (state === 'sent' && ['handled', 'ok'].includes(was)) { if (r.help) say = 'open'; }
    else if (state === 'handled') say = r.help ? 'helped' : 'handled';
  }
  return say;
}
