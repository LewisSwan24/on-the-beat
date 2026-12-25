// Bringing someone in: this app's own address with tonight's venue in it, so their phone opens on the same room.
// The venue is named only when it is on tonight's list, and nothing about the person who shares it goes along.

/** The address to give someone: the app, and the venue where the relay lists it. */
export function inviteUrl(origin, room, shows) {
  const listed = !!room && Array.isArray(shows) && shows.some((s) => s.room === room);
  return origin + '/' + (listed ? '?v=' + encodeURIComponent(room) : '');
}

/** The venue an address like that names, or null. It chooses a row on the venue page and never joins by itself. */
export function invitedTo(search) {
  const v = new URLSearchParams(search).get('v');
  return v && v.length <= 120 ? v : null;
}

/** What a code on the wall asks the app to open at, once its person is in: 'help' only, or null. */
export const askedFor = (search) => (new URLSearchParams(search).get('do') === 'help' ? 'help' : null);

/**
 * Hands words to the phone's share sheet, or to the clipboard where there is none. Resolves 'shared', 'copied',
 * 'cancelled' or 'failed'.
 */
export async function shareWords(what, { nav = globalThis.navigator } = {}) {
  if (nav?.share) {
    try {
      await nav.share(what);
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
      // No share sheet for this after all: the clipboard.
    }
  }
  try {
    await nav.clipboard.writeText([what.text, what.url].filter(Boolean).join(' '));
    return 'copied';
  } catch {
    return 'failed';
  }
}
