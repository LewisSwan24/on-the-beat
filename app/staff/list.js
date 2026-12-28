// ON THE BEAT — the staff page's words for a report, and their order
// (docs/superpowers/specs/2026-09-28-staff-reports-design.md §4). Pure, so they are tested without a browser.

import { REPORT_KINDS, isAsk } from '../../relay/report-kinds.js';

/** What the page says for each way the relay can refuse a sign-in. */
export const REFUSED = {
  'no staff page': 'This venue has no staff page yet.',
  'wrong code': 'That passcode is not right.',
  'too many tries': 'Too many tries. Wait a minute, then try again.',
  expired: 'Signed out: it is a new night, or the passcode was changed. Enter the passcode again.',
  lost: 'The app started again without tonight’s memory. Enter the passcode again now: until then nobody’s ask for help reaches this page.',
  'bad staff': 'This page could not sign in. Reload it and try again.',
  'too many venues': 'The relay is full right now. Try again in a minute.',
  'signed out': 'Signed out. Enter the passcode again.',
};

/** Open reports first, then handled ones; each newest first, as the relay sends them. */
export const ordered = (reports) => [...reports].sort((a, b) => rank(a) - rank(b));
/** More than one person has reported the same somebody tonight, who is still on the app: each may have seen one small thing. */
export const isRepeated = (r) => !!r.about && r.people > 1 && !r.benched;
/** Whether a report cannot wait: an ask for help, one of the urgent kinds, or one of several about the same person. */
export const isUrgent = (r) => !!r.help || !!REPORT_KINDS[r.kind]?.urgent || isRepeated(r);
/** Open and urgent, then open, then handled. */
const rank = (r) => (r.handledAt ? 3 : isUrgent(r) ? 0 : isAsk(r) ? 2 : 1);

/** Where it happened, as far as anybody knows: the area of the person it is about, or of whoever sent it. Not a question. */
export const areaOf = (r) => (isAsk(r) ? null : r.bandThen || r.fromThen || null);

/** Tonight's reports by area, the most first: [['near the bar', 4], …]. One area alone says nothing, and is not said. */
export function byArea(reports) {
  const n = new Map();
  for (const r of reports) if (areaOf(r)) n.set(areaOf(r), (n.get(areaOf(r)) ?? 0) + 1);
  return n.size > 1 ? [...n].sort((a, b) => b[1] - a[1]) : [];
}

/** Which reports the list shows: 'all', 'open', 'mine' (taken by this device's name), everything about one tag, or 'at:' an area. */
export const shownBy = (reports, by, me) => reports.filter((r) => (by === 'open' ? !r.handledAt : by === 'mine' ? !!me && r.takenBy === me : by.startsWith('P-') ? r.about === by : by.startsWith('at:') ? areaOf(r) === by.slice(3) : true));

/** Open reports a filter leaves out, asks for help aside (those stand above the list whatever it shows): { n, urgent }. */
export function leftOut(reports, by, me) {
  const shown = new Set(shownBy(reports, by, me).map((r) => r.id));
  const out = reports.filter((r) => !r.handledAt && !r.help && !shown.has(r.id));
  return { n: out.length, urgent: out.some(isUrgent) };
}

/** What it is about, where its sender said. */
export const kindLine = (r) => REPORT_KINDS[r.kind]?.label ?? '';

export const openCount = (reports) => reports.filter((r) => !r.handledAt).length;

/** The cards still open, of `ids`: not closed by staff, and not LET'S GUESS where the show has no quiz. */
export const openCards = (ids, shut, quiz) => ids.filter((id) => !shut.includes(id) && (quiz || id !== 'guess'));

/** About someone · P-4F2A91 · reported 3 times by 2 people, or Something else. */
export function whoLine(r) {
  if (isAsk(r)) return 'Someone asks';
  if (!r.about) return 'Something else';
  const times = r.times === 1 ? 'reported once' : 'reported ' + r.times + ' times';
  const by = r.people === 1 ? 'by 1 person' : 'by ' + r.people + ' people';
  return 'About someone · ' + r.about + ' · ' + times + ' ' + by;
}

/** now near the bar · then near the bar · reporter was by the stage; now: left once they have gone. */
export function whereLine(r) {
  const parts = [];
  if (r.about) {
    parts.push(r.bandNow === 'left' ? 'now: left' : 'now ' + r.bandNow);
    if (r.bandThen) parts.push('then ' + r.bandThen);
  }
  parts.push('reporter was ' + r.fromThen);
  return parts.join(' · ');
}

/** The ids in this list the last one did not have. The first list, after a sign-in, has none new. */
export const freshIds = (seen, reports) => (seen ? reports.filter((r) => !seen.has(callOf(r))).map((r) => r.id) : []);

/** What a report has called for so far: itself, and each time an ask for help was said again because nobody answered,
 * or its words were changed, or whoever asked said they are ok while somebody is on the way to them. */
export const callOf = (r) => (r.again ? r.id + '+' + r.again : r.id) + (r.more?.length ? '*' + r.more.length : '')
  + (r.words ? '~' + r.words : '') + (r.okAt && r.comingAt ? '!' : '');

/** Asks for help whose person said they are ok now, lately, while somebody was on the way to them. */
export const calledOff = (reports, now = Date.now()) => reports.filter((r) => r.help && r.okAt && r.comingAt && now - r.okAt < 10 * 60_000);

/** The tab's title: how many are open, and where. */
export const titleFor = (label, open) => (open ? '(' + open + ') ' : '') + 'Staff · ' + label;

/** When a report was made, on a 24-hour clock: 20:05. */
export const timeOf = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
