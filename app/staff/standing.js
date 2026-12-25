// WHERE THINGS STAND: everything the team has set that is still in force, on one short list, for whoever comes on shift. Worked
// out from what the page already holds. Nothing in force, no list.

/** [{ id, words?, cards?, n?, at?, tab }], in the order a person coming on should read them. */
export function standingList({ paused, notice, quietTill, quietNext, seated, closed, cardPlans, places, plans, wristbands }, now = Date.now()) {
  const shut = places?.shut ?? [];
  const back = wristbands?.back;
  const next = (plans ?? []).reduce((at, p) => Math.min(at, p.at), Infinity);
  return [
    ...(paused ? [{ id: 'paused', at: paused.at, tab: 'show' }] : []),
    ...(quietTill > now ? [{ id: 'quiet', at: quietTill, tab: 'room' }] : []),
    ...(quietNext?.at > now ? [{ id: 'quietNext', at: quietNext.at, tab: 'room' }] : []),
    ...(notice?.text ? [{ id: 'notice', words: notice.text, tab: 'show' }] : []),
    ...(plans?.length ? [{ id: 'plans', n: plans.length, at: next, tab: 'show' }] : []),
    ...(closed?.cards?.length ? [{ id: 'cards', cards: closed.cards, tab: 'room' }] : []),
    ...(cardPlans ?? []).map((p) => ({ id: p.cards.length ? 'cardsAt' : 'openAt', cards: p.cards, at: p.at, tab: 'room' })),
    ...(shut.length ? [{ id: 'spots', words: shut.join(', '), tab: 'room' }] : []),
    ...(seated ? [{ id: 'seated', tab: 'room' }] : []),
    ...(back ? [{ id: 'back', words: back.where ?? '', tab: 'room' }] : []),
  ];
}
