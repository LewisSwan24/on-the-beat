// ON THE BEAT — GET HELP, and what became of a report: what the relay's `reported` (this person's own, newest last) means
// for the phone. Nothing here is about anyone else.

// An ask for help that the relay has not shown back yet (App.jsx): how long it reads as being sent, how long after
// each try it is said again, further apart each time since the relay counts them, and when it is old enough to ask first.
export const ASKING_MS = 6000;
export const ASK_AGAIN_MS = [8000, 30_000, 2 * 60_000, 5 * 60_000];
export const ASK_OLD_MS = 10 * 60_000;

/** The ask for help still open, or null. */
export const helpNow = (view) => (view?.reported ?? []).filter((r) => r.help && !r.handledAt).at(-1) ?? null;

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
