// What other people's phones show about this person at this moment, worked out from their own view by the same rules the
// relay makes the lists with (relay/room.js plays): one entry a list they are on, each with only what its row carries.

/** The lists this person is on now: [{ card, pick, clip, score }]. Empty when nobody is shown them. */
export function seenNow(view) {
  const me = view?.me;
  if (!me || me.invisible || me.practice || me.benched) return [];
  const open = (card) => (view.cards ?? []).includes(card);
  const out = [];
  if (me.armed === 'hi' && open('hi')) out.push({ card: 'hi', pick: me.pick || null });
  if (me.pick && open('song')) out.push({ card: 'song', pick: me.pick });
  if (me.clip && open('dance')) out.push({ card: 'dance', clip: me.clipKind === 'photo' ? 'photo' : 'clip' });
  if (me.armed === 'guess' && view.quiz?.done && open('guess')) out.push({ card: 'guess', score: view.quiz.score });
  return out;
}
