// What a venue knows about itself before anyone arrives, as its entry in the shows file may say it: the GOOD TO KNOW lines
// that are the same every night, which meeting spots are step-free, quieter or within sight of staff and how to find each, whether the show is seated, and how loud a marker
// has to be heard. A room starts from
// these, and what staff say tonight stands over them.

import { INFO_MAX, INFO_TOPICS } from './venue-info.js';

/** How loud, in dBm, a venue may ask a marker to be heard before it names its area (relay/room.js MARK_FLOOR is the usual). */
const FLOORS = [-80, -35];

export const NO_HOUSE = { info: {}, easy: [], quieter: [], staffed: [], find: {}, seated: false };

/** What is wrong with a show's own facts, or ''. `spots` are the ones its room uses. */
export function houseFault(s, spots) {
  if (s.info != null) {
    if (typeof s.info !== 'object' || Array.isArray(s.info)) return '"info" must be topics and their lines';
    for (const [k, line] of Object.entries(s.info)) {
      if (!Object.hasOwn(INFO_TOPICS, k)) return `"info" has no topic "${k.slice(0, 40)}" (it has ${Object.keys(INFO_TOPICS).join(', ')})`;
      if (typeof line !== 'string' || !line.trim()) return `"info": "${k}" must be text`;
      if ([...line].length > INFO_MAX) return `"info": "${k}" is over ${INFO_MAX} characters`;
    }
  }
  if (s.easy != null) {
    if (!Array.isArray(s.easy) || !s.easy.every((x) => typeof x === 'string')) return '"easy" must be a list of text';
    const odd = s.easy.find((x) => !spots.includes(x));
    if (odd !== undefined) return `"easy": "${odd.slice(0, 60)}" is not one of its spots`;
  }
  if (s.markFloor != null && !(Number.isInteger(s.markFloor) && s.markFloor >= FLOORS[0] && s.markFloor <= FLOORS[1])) return `"markFloor" must be a whole number of dBm from ${FLOORS[0]} to ${FLOORS[1]}`;
  for (const k of ['quieter', 'staffed']) {
    if (s[k] == null) continue;
    if (!Array.isArray(s[k]) || !s[k].every((x) => typeof x === 'string')) return `"${k}" must be a list of text`;
    const odd = s[k].find((x) => !spots.includes(x));
    if (odd !== undefined) return `"${k}": "${odd.slice(0, 60)}" is not one of its spots`;
  }
  if (s.find != null) {
    if (typeof s.find !== 'object' || Array.isArray(s.find)) return '"find" must be spots and how to find each';
    for (const [k, line] of Object.entries(s.find)) {
      if (!spots.includes(k)) return `"find": "${k.slice(0, 60)}" is not one of its spots`;
      if (typeof line !== 'string' || !line.trim() || [...line].length > INFO_MAX) return `"find": "${k.slice(0, 60)}" must be text of 1 to ${INFO_MAX} characters`;
    }
  }
  if (s.seated != null && typeof s.seated !== 'boolean') return '"seated" must be true or false';
  return '';
}

/** A show's own facts as its room starts from them. */
export const houseOf = (s) => (s ? { info: { ...(s.info ?? {}) }, easy: [...(s.easy ?? [])], quieter: [...(s.quieter ?? [])], staffed: [...(s.staffed ?? [])], find: { ...(s.find ?? {}) }, seated: s.seated === true, ...(s.markFloor != null ? { markFloor: s.markFloor } : {}) } : NO_HOUSE);

/** A show without them: the phones hear of these from their room, not from the venue list. */
export function withoutHouse(s) {
  const { info: _i, easy: _e, quieter: _q, staffed: _w, find: _f, seated: _s, markFloor: _m, ...rest } = s;
  return rest;
}
