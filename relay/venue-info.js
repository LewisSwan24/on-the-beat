// GOOD TO KNOW: what a guest at a venue asks staff all night, as the staff write it: one short line a topic. The topics'
// names are the app's, so they are read in each phone's language; the lines are the venue's own words. Nothing here is
// filled in by the app: a topic nobody wrote about is not shown.

export const INFO_TOPICS = {
  water: 'Free water',
  toilets: 'Toilets',
  access: 'Step-free ways and accessible toilets',
  quiet: 'A quieter spot',
  aid: 'First aid',
  lost: 'Lost and found',
  home: 'Getting home',
};

export const INFO_MAX = 90;

// HOW LONG THE WAIT IS: what staff say of the places people queue at, in one tap. A word is good for WAIT_MS and then gone,
// so that nobody walks to a queue that was short an hour ago.
export const WAIT_PLACES = { bar: 'Bar', toilets: 'Toilets', merch: 'Merch', cloakroom: 'Cloakroom' };
export const WAIT_LEVELS = { none: 'no wait', short: 'a short wait', long: 'a long wait' };
export const WAIT_MS = 30 * 60_000;
/** The words on places that are still good at `now`, in the places' order: [{ place, level, at }]. */
export const waitsNow = (list, now = Date.now()) => Object.keys(WAIT_PLACES)
  .map((k) => (list ?? []).find((x) => x?.place === k && Object.hasOwn(WAIT_LEVELS, x.level) && now - x.at < WAIT_MS)).filter(Boolean);

// HANDED IN: what was found tonight and is with the venue's team, a few words each as they write them. A phone shows it to
// whoever looks under Good to know. The page asks staff to leave out what only its owner would know.
export const HANDED_MAX = 20;
export const HANDED_TEXT = 40;
