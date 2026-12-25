// BEFORE DOORS: what a venue's team can have ready before anyone arrives, and how much of it is. Worked out from what the
// staff page already holds, so nobody ticks anything by hand. None of it is required: the night runs without.

import { TIME_NAMES } from '../lib/phase.js';
import { INFO_TOPICS } from '../../relay/venue-info.js';

const TIMES = Object.keys(TIME_NAMES);

/** [{ id, done, n?, of?, tab }], in the order to do them. What the page has not been told yet is left out. */
export function readyList({ notify, tried, show, times, info, places, wristbands }) {
  const given = { ...(show ?? {}), ...(times ?? {}) };
  const markers = wristbands?.markers ?? [];
  return [
    { id: 'notify', done: notify === 'on' },
    { id: 'alert', done: !!tried },
    { id: 'times', done: TIMES.every((k) => given[k]), n: TIMES.filter((k) => given[k]).length, of: TIMES.length, tab: 'show' },
    ...(info ? [{ id: 'info', done: info.length >= Object.keys(INFO_TOPICS).length, n: info.length, of: Object.keys(INFO_TOPICS).length, tab: 'room' }] : []),
    ...(places ? [{ id: 'easy', done: places.easy.length > 0, tab: 'room' }] : []),
    ...(markers.length ? [{ id: 'markers', done: markers.every((m) => m.state === 'ok'), n: markers.filter((m) => m.state === 'ok').length, of: markers.length, tab: 'room' }] : []),
  ];
}
