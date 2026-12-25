// What a report is about, in one tap: the same few words on the phone that sends it and the staff page that reads it.
// `urgent` ones stand above the rest there. A report with none of these is as good as any: nobody has to choose.

export const REPORT_KINDS = {
  unsafe: { label: 'I don’t feel safe', urgent: true },
  touch: { label: 'Unwanted touching', urgent: true },
  fight: { label: 'A fight or a threat', urgent: true },
  unwell: { label: 'Someone is unwell', urgent: true },
  door: { label: 'Walk me to the door', urgent: true },
  words: { label: 'What they wrote or posted' },
  hazard: { label: 'Something dangerous here', urgent: true },
  lost: { label: 'Lost or found something' },
  question: { label: 'A question', calm: true },
};

/** The ones to offer: about somebody, asking for help, or about anything else. */
export const KINDS_FOR = {
  about: ['unsafe', 'touch', 'fight', 'words'],
  help: ['unsafe', 'touch', 'unwell', 'fight', 'door'],
  else: ['unwell', 'fight', 'hazard', 'lost'],
  ask: ['lost'],   // ASK THE TEAM: a question, unless it is about something lost
};

/** What the team most often needs to say to someone who asked for help: one tap, and read in that phone's own language. */
export const TEAM_REPLIES = ['Where are you exactly?', 'Stay there, we can see you.', 'Can you get to the nearest bar?', 'Look for the staff shirt.'];
/** The same for a question, or something lost. */
export const ASK_REPLIES = ['Yes, that’s fine.', 'Sorry, no.', 'We’ll find out and tell you.', 'Ask anyone in a staff shirt.', 'We have it. Come and see us.', 'Not handed in yet.'];
export const isAsk = (r) => !r.about && !r.person && !r.help && (r.kind === 'question' || r.kind === 'lost');
export const isReadyReply = (text) => TEAM_REPLIES.includes(text) || ASK_REPLIES.includes(text);
export const REPLY_MAX = 80;

export const kindOf = (id) => (typeof id === 'string' && Object.hasOwn(REPORT_KINDS, id) ? id : null);
