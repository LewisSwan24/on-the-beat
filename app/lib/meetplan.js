// When and where a meeting is: the times a phone offers, from the show's own times, and how a time is said.

import { hhmm, nightOf } from './phase.js';

const MIN = 60_000;

/** A show's "20:45" tonight, as ms: before six in the morning it is the night's own small hours. Null when not given. */
function tonightAt(show, key, now) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(show?.[key] ?? '');
  if (!m) return null;
  const [y, mo, d] = nightOf(new Date(now)).split('-').map(Number);
  return new Date(y, mo - 1, d + (Number(m[1]) < 6 ? 1 : 0), Number(m[1]), Number(m[2])).getTime();
}

/** The times to offer now, soonest first: { at (0 is now), label }. A show's own only when it was given and is to come. */
export function whens(show, now = Date.now()) {
  const own = [['break', 'at the break'], ['end', 'after the show']]
    .map(([k, label]) => ({ at: tonightAt(show, k, now), label }))
    .filter((w) => w.at && w.at > now + 5 * MIN && w.at < now + 8 * 60 * MIN)
    .map((w) => ({ ...w, label: w.label + ' · ' + hhmm(w.at) }));
  const soon = [15, 30].map((n) => ({ at: now + n * MIN, label: 'in ' + n + ' min' }));
  return [{ at: 0, label: 'now' }, ...[...soon, ...own].sort((a, b) => a.at - b.at)];
}

/** "now", or "at 20:45". */
export const whenSaid = (at, now = Date.now()) => (at && at > now ? 'at ' + hhmm(at) : 'now');

/**
 * What changed in the plans of these matches since the last view, as at most one thing to say: { kind, match }, kind
 * 'asked' (somebody wants another time or place), 'moved', 'stayed', 'coming' (they said they are on their way) or 'there' (they are at the spot). `seen` is filled here; `first` says nothing.
 */
export function planNews(matches, seen, first) {
  let news = null;
  // Three or four are one meeting in several matches: looked at once, with whoever said it last.
  const groups = new Map();
  for (const m of matches) groups.set(m.group ?? m.id, [...(groups.get(m.group ?? m.id) ?? []), m]);
  const last = (list, k) => list.reduce((a, b) => ((b[k] ?? 0) > (a[k] ?? 0) ? b : a));
  for (const [g, list] of groups) {
    const m = list.find((x) => !x.finishedAt) ?? list[0];
    const [comes, waits] = [last(list, 'onWay'), last(list, 'there')];
    const state = [m.move && !m.move.mine ? m.move.by + m.move.when + m.move.spot : '', m.movedAt ?? 0, m.stayedAt ?? 0, comes.onWay ?? 0, waits.there ?? 0];
    const was = seen.get(g);
    seen.set(g, state);
    if (first || !was) continue;
    if (state[1] > was[1]) news = { kind: 'moved', match: m };
    else if (state[2] > was[2]) news = { kind: 'stayed', match: m };
    else if (state[0] && state[0] !== was[0]) news = { kind: 'asked', match: m };
    else if (state[4] > was[4]) news = { kind: 'there', match: waits };
    else if (state[3] > was[3]) news = { kind: 'coming', match: comes };
  }
  return news;
}

export const WAITED_MS = 8 * 60_000;

/**
 * How many minutes this person has stood at the spot alone, once that is long; else 0. Not while anybody in the meeting says
 * they are there too, or has been found: `all` is every match of theirs, since three or four are one meeting in several.
 */
export function waitedAlone(m, all, now = Date.now()) {
  if (!m?.iAmThere || m.finishedAt || m.cant) return 0;
  const group = m.group ?? m.id;
  if ([m, ...all.filter((x) => (x.group ?? x.id) === group && !x.finishedAt)].some((x) => x.there || x.foundAt || x.found)) return 0;
  const since = Math.max(m.iAmThere, m.meetAt ?? 0);   // one who came early is not kept waiting before the time
  return now - since >= WAITED_MS ? Math.floor((now - since) / 60_000) : 0;
}

/** One of `list` for a match: the same on both phones, since both know the match's id. `turn` moves on to the next. */
export function starterFor(match, list, turn = 0) {
  let h = 0;
  for (const c of String(match.group ?? match.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[(h + turn) % list.length];
}
