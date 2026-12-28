// ON THE BEAT — two halves of one night, as one (relay/server.js dumpNight()).
//
// A relay that started without its key (seal.js) began tonight again, empty, beside the night it could not read. When the
// key turns up there are two: `was`, up to that start, and `is`, since. Everybody who came back is in `is` as they are now,
// so it wins wherever both know of something; whoever and whatever is only in `was` comes back. No ask for help, report or
// block of either is ever dropped. Plain data in, plain data out.

const list = (x) => (Array.isArray(x) ? x : []);
const some = (x) => (Array.isArray(x) ? x.length > 0 : x && typeof x === 'object' ? Object.keys(x).length > 0 : x !== null && x !== undefined && x !== false);
/** Two lists of [key, value], or of keyed things, as one: `b`'s where both have a key. */
const pairs = (a, b) => [...new Map([...list(a), ...list(b)])];
const keyed = (a, b, key) => [...new Map([...list(a), ...list(b)].map((x) => [key(x), x])).values()];
const both = (a, b) => [...new Set([...list(a), ...list(b)])];
const pairOf = (m) => [m.a, m.b].sort().join('|');

function blocksOf(a, b) {
  const all = new Map();
  for (const [id, ids] of [...list(a), ...list(b)]) all.set(id, both(all.get(id), ids));
  return [...all];
}

/** Friends come in twos: a tie made since undoes the ones either had before. */
function duosOf(a, b) {
  const all = new Map(list(a));
  for (const [x, y] of list(b)) {
    for (const id of [x, y]) { const other = all.get(id); all.delete(id); if (other !== undefined && all.get(other) === id) all.delete(other); }
    all.set(x, y); all.set(y, x);
  }
  return [...all];
}

function reportsOf(was, is) {
  const reports = list(was.reports).map((r) => ({ ...r }));
  let next = was.nextReport;
  for (const r of list(is.reports)) {
    // A phone whose ask the relay had forgotten asked again: one ask, waiting since the first, and as the team left it last.
    const open = r.help ? reports.find((x) => x.help && x.from === r.from && !x.handledAt) : null;
    if (open) Object.assign(open, r, { id: open.id, why: r.why || open.why, kind: r.kind ?? open.kind ?? null, since: open.since ?? open.at, comingAt: r.comingAt || (r.handledAt ? 0 : open.comingAt) });
    else reports.push({ ...r, id: 'r' + next++ });
  }
  return { reports, nextReport: next };
}

// What the venue's staff set, one of each: as it was set since, or else as it stood.
const SET = ['opener', 'times', 'closed', 'quietTill', 'quietNext', 'places', 'bandsBack', 'pausedAt', 'seatedAt', 'unseatedAt', 'card'];

export function joinRooms(was, is) {
  const out = { ...was };
  for (const k of SET) if (some(is[k])) out[k] = is[k];
  if (some(is.notice)) Object.assign(out, { notice: is.notice, loudRead: is.loudRead, earlier: [...list(was.earlier), ...(some(was.notice) ? [was.notice] : []), ...list(is.earlier)] });
  for (const k of ['info', 'finds']) out[k] = { ...was[k], ...is[k] };
  // The questions in play, and the answers to them: another set of questions takes its own answers along.
  if (some(is.written)) for (const k of ['written', 'quizHash', 'quizDeal', 'answers', 'teams']) out[k] = is[k];
  else Object.assign(out, { answers: pairs(was.answers, is.answers), teams: both(was.teams, is.teams) });

  const clips = new Map(list(was.people).map((p) => [p.id, p.clip]));
  out.people = keyed(was.people, is.people, (p) => p.id).map((p) => ({ ...p, clip: p.clip ?? clips.get(p.id) ?? null }));
  const here = new Set(out.people.map((p) => p.id));
  out.tombs = pairs(was.tombs, is.tombs).filter(([id]) => !here.has(id));
  out.blocks = blocksOf(was.blocks, is.blocks);
  for (const k of ['waves', 'latest', 'danceClips', 'benched', 'timers', 'goBy', 'duoPoints', 'taken']) out[k] = pairs(was[k], is[k]);
  for (const k of ['quietWaves', 'likes', 'dances', 'noArea', 'helpLow']) out[k] = both(was[k], is[k]);
  out.duos = duosOf(was.duos, is.duos);
  // Two who had blocked each other may have met again while the relay did not know of it: that is over.
  const parted = new Set(list(was.blocks).flatMap(([id, ids]) => ids.map((x) => [id, x].sort().join('|'))));
  out.matches = keyed(was.matches, list(is.matches).filter((m) => !parted.has(pairOf(m))), pairOf);
  for (const k of ['joins', 'ended']) out[k] = keyed(was[k], is[k], (x) => x.id);
  out.nextMatch = Math.max(was.nextMatch, is.nextMatch);
  out.nextJoin = Math.max(was.nextJoin ?? 1, is.nextJoin ?? 1);
  Object.assign(out, reportsOf(was, is));
  // The team's own lines and plans. Each start counts their names from one, so the later ones are told apart.
  for (const k of ['plans', 'cardPlans', 'handed', 'teamBoard']) {
    let last = Math.max(0, ...list(was[k]).map((x) => Number(String(x.id).slice(1)) || 0));
    out[k] = [...list(was[k]), ...list(is[k]).map((x) => (x.id === undefined ? x : { ...x, id: String(x.id)[0] + ++last }))].sort((a, b) => a.at - b.at);
  }
  out.waits = keyed(was.waits, is.waits, (x) => x.place);
  out.teamLog = [...list(was.teamLog), ...list(is.teamLog)].map((x, i) => ({ ...x, id: i + 1 }));
  return out;
}

/** The night file's content from both halves. `is` gives the moment it is of. */
export function joinNights(was, is) {
  const rooms = new Map(was.rooms.map((e) => [e.key, e]));
  for (const e of is.rooms) {
    const o = rooms.get(e.key);
    if (!o) { rooms.set(e.key, e); continue; }
    const out = { ...o, ...e, room: joinRooms(o.room, e.room) };
    for (const k of ['heard', 'sound', 'beat', 'calm', 'dimmer', 'slow', 'tells', 'clips']) out[k] = pairs(o[k], e[k]);
    rooms.set(e.key, out);
  }
  // A wristband that has somebody since then is theirs; one that only showed its letters goes back to who wore it.
  const bands = new Map(was.bands.map((b) => [b.id, b]));
  for (const b of is.bands) if (b.person || !bands.has(b.id)) bands.set(b.id, b);
  return { ...is, staffKey: was.staffKey, rooms: [...rooms.values()], bands: [...bands.values()], gone: pairs(was.gone, is.gone).filter(([id]) => !bands.has(id)), tokens: pairs(was.tokens, is.tokens) };
}
