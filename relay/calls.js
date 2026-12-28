// ON THE BEAT — what is worth waking a sleeping phone for.
//
// A person who asked to be told while their phone is asleep has a subscription with the relay, for the night. This
// works out, from their own view, what is new since they were last looked at, and says one thing: the most pressing.
// It never says who, where or what card: a lock screen is read by anyone who can see it. Pure, with no clock of its own.

/** Most pressing first. In NOT NOW, during a quiet set, and while the headline plays for someone who asked for quiet, only what is
 * about somebody's safety goes: an important notice, the team on its way, the friend they came with, or the time they set to leave by. */
export const CALLS = ['loud', 'coming', 'notcoming', 'helped', 'reply', 'friend', 'silent', 'go', 'match', 'cant', 'moved', 'there', 'due', 'line', 'join', 'move', 'finish', 'friendok', 'notice', 'someone', 'wave'];
const ALWAYS = ['loud', 'coming', 'notcoming', 'helped', 'reply', 'friend', 'silent', 'friendok', 'go'];

/**
 * Which calls may take each other's place, on the lock screen and while a push waits for its phone (public/sw.js has the same
 * three): an important notice stands by itself, and nothing everyday covers what is about somebody's safety.
 */
export const placeOf = (kind) => (kind === 'loud' ? 'loud' : ALWAYS.includes(kind) ? 'now' : 'call');

/** Waves come in runs, so one is said at most this often. The rest are each said once, when they happen. */
export const WAVE_EVERY_MS = 5 * 60_000;
const DUE_MS = 2 * 60_000;       // a meeting set for later, as its number comes back (relay/band.js meetingOpen)

export const FRIEND_QUIET_MS = 5 * 60_000;
/** When a YOU OK? of this person's has gone unanswered too long, as the moment it did; else 0. `duo` is me.duo of a view. */
export function friendQuiet(duo, now) {
  if (duo?.said?.word !== 'ok?' || duo.word?.at > duo.said.at) return 0;
  const at = duo.said.at + FRIEND_QUIET_MS;
  return now >= at ? at : 0;
}
/** Whether the friend's last word is the answer to this person's YOU OK?, and a good one. */
export const friendGood = (duo) => duo?.word?.word === 'good' && duo.said?.word === 'ok?' && duo.word.at > duo.said.at;

/**
 * A meeting that is somewhere else, or at another time, than it was: agreed on, or moved by the venue closing the spot. Not
 * the time a meeting had from its start, nor one this person moved themself with one tap.
 */
export const movedOn = (m) => !!m.movedAt && !m.finishedAt && !m.foundAt && m.movedBy !== 'you' && m.movedAt - m.at > 1000;

/** Everything in a view that could call its person: a key each, so that one is new only once. */
function standing(view, waves, now) {
  const out = [];
  for (const r of view.reported ?? []) if (r.help && !r.low && r.comingAt && !r.handledAt) out.push(['coming', 'c' + r.id]);
  // Nobody goes on waiting for somebody who is not coming, or for an ask that was closed.
  for (const r of view.reported ?? []) {
    if (!r.help || r.low) continue;
    if (r.offAt) out.push(['notcoming', 'o' + r.id + '@' + r.offAt]);
    // Or for a team that has all gone from the app since they asked: the same words, once.
    if (view.teamAway && !r.comingAt && !r.handledAt) out.push(['notcoming', 'w' + r.id]);
    if (r.handledAt && !r.okAt) out.push(['helped', 'h' + r.id + '@' + r.handledAt]);
  }
  for (const r of view.reported ?? []) if (r.reply && !r.low && !r.handledAt) out.push(['reply', 'r' + r.id + '@' + r.reply.at]);
  const word = view.me.duo?.word;
  if (word && word.word !== 'good') out.push(['friend', 'q' + word.at]);
  if (friendGood(view.me.duo)) out.push(['friendok', 'k' + word.at]);
  if (friendQuiet(view.me.duo, now)) out.push(['silent', 'z' + view.me.duo.said.at]);
  if (view.me.goNow) out.push(['go', 'g' + view.me.goBy]);
  for (const m of view.matches) {
    if (m.cant && m.left === 'them') out.push(['cant', 'x' + (m.group ?? m.id)]);
    if (m.finishedAt) continue;
    out.push(['match', 'm' + m.id]);
    if (movedOn(m)) out.push(['moved', 'p' + (m.group ?? m.id) + '@' + m.movedAt]);
    if (m.there && !m.foundAt) out.push(['there', 't' + (m.group ?? m.id) + '@' + m.there]);
    if (m.meetAt && !m.foundAt && now >= m.meetAt - DUE_MS && now < m.meetAt + DUE_MS) out.push(['due', 'd' + (m.group ?? m.id) + '@' + m.meetAt]);
    if (m.move && !m.move.mine && !m.move.answered) out.push(['move', 'v' + (m.group ?? m.id) + '@' + m.move.id]);
    if (m.finishAsked === 'them') out.push(['finish', 'f' + m.id]);
  }
  // What the others in a meeting wrote about where they are. Not one's own, and only the newest: a run of them is one call.
  for (const t of Object.values(view.talk ?? {})) {
    const last = t.notes.filter((n) => !n.mine).at(-1);
    if (last) out.push(['line', 'l' + t.group + '@' + last.at]);
  }
  for (const j of view.joinAsks ?? []) out.push(['join', 'j' + j.id]);
  if (view.notice) out.push([view.notice.loud ? 'loud' : 'notice', 'n' + view.notice.at]);
  for (const w of view.me.watch ?? []) if (w.on) out.push(['someone', 's' + w.card]);
  for (const w of waves) out.push(['wave', 'w' + w.handle + '@' + w.n]);
  return out;
}

/**
 * What to say now, one of CALLS, or null. `tell` is the person's record: { known, waveAt, hush }, and is brought up to
 * date here whatever the answer, so that what was not said (they were looking, or wanted quiet) is not said late.
 * `looking` is a phone of theirs with the app on its screen; `playing` is whether the headline is on.
 */
export function callFor(tell, { view, waves = [], now, looking = false, playing = false }) {
  const all = standing(view, waves, now);
  const first = !tell.known;
  const fresh = all.filter(([, key]) => !tell.known?.has(key)).map(([kind]) => kind);
  tell.known = new Set(all.map(([, key]) => key));
  if (first || looking || !fresh.length) return null;
  const quiet = view.me.invisible || !!view.paused || !!view.quietSet || (tell.hush && playing);
  const kind = CALLS.find((k) => fresh.includes(k) && (!quiet || ALWAYS.includes(k)));
  if (kind !== 'wave') return kind ?? null;
  if (now - (tell.waveAt ?? -Infinity) < WAVE_EVERY_MS) return null;
  tell.waveAt = now;
  return 'wave';
}
