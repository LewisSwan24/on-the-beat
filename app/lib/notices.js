// Lines a venue often needs, put in the staff page's field with one tap. One sent as it stands goes out in English and is
// read in each phone's own language; one changed first is the venue's own words, and is shown as typed.

import { inChinese, tr } from '../i18n/index.js';

export const READY_NOTICES = ['Headline is 20 minutes late', 'Free water at every bar', 'Please keep the exits clear', 'Last drinks in 15 minutes', 'The cloakroom closes in 30 minutes'];

/** The same for the ones that take the whole screen. */
export const READY_LOUD = ['Please go to the nearest exit now', 'The show has stopped. Please stay where you are', 'Please move back from the stage', 'Please leave by the way you came in'];

/** A notice's words for this reader: the venue's Chinese where it wrote some and this page is in Chinese, else its own words. */
export const noticeText = (n) => (inChinese() && n?.zh ? n.zh : n?.text ?? '');

export const isReady = (text) => READY_NOTICES.includes(text) || READY_LOUD.includes(text);

/** What goes to the relay for the words in the field: a ready line's English, or the words themselves. */
export const noticeToSend = (text) => [...READY_NOTICES, ...READY_LOUD].find((t) => tr(t) === text) ?? text;
