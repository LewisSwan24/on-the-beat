// WHAT HELPS ME: a few ready lines somebody may give the people they matched with, so they need not explain themselves in
// a loud room. Ready ones only, so each is read in the other phone's own language and none can be used to write to someone.

export const WAYS = {
  shy: 'I’m shy at first',
  type: 'I’d rather type than talk',
  face: 'Face me when you talk, I read lips',
  moment: 'Give me a moment to answer',
  loud: 'Loud spots are hard for me',
  space: 'No hugs, please',
  brief: 'I only have a few minutes',
};
export const WAYS_MAX = 3;

/** Languages somebody may say they speak or sign, each by its own name, for the people they matched with. */
export const TONGUES = {
  en: 'English', zh: '普通话', yue: '粵語', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português', ja: '日本語', ko: '한국어',
  hi: 'हिन्दी', ar: 'العربية', vi: 'Tiếng Việt', id: 'Bahasa Indonesia', th: 'ไทย', auslan: 'Auslan', bsl: 'BSL', asl: 'ASL',
};
/** How somebody would like to be spoken of, for the people they matched with: one, or none given. Ready ones, as above. */
export const PRONOUNS = { she: 'she / her', he: 'he / him', they: 'they / them', sheThey: 'she or they', heThey: 'he or they', any: 'any pronoun is fine', name: 'just use my name' };
export const pronounOf = (k) => (typeof k === 'string' && Object.hasOwn(PRONOUNS, k) ? k : null);

export const TONGUES_MAX = 4;
export const tonguesOf = (list) => (Array.isArray(list) ? Object.keys(TONGUES).filter((k) => list.includes(k)).slice(0, TONGUES_MAX) : []);

/** The ones of ours in a list, each once, in our order, WAYS_MAX at most. */
export const waysOf = (list) => (Array.isArray(list) ? Object.keys(WAYS).filter((k) => list.includes(k)).slice(0, WAYS_MAX) : []);
