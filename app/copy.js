// The words and hues, as the canvas has them.

import { CARDS } from '../relay/cards.js';

export const HUE = Object.fromEntries(CARDS.map((c) => [c.id, { c: c.c, g: c.g, label: c.label }]));
// LET'S FINISH is the phone's own card: never armed, never on a list or a wristband. It ends a meeting kindly.
HUE.finish = { c: '#7CF0A8', g: '#22B866', label: "LET'S FINISH" };

export const hueVars = (id) => (HUE[id] ? { '--c': HUE[id].c, '--g': HUE[id].g } : {});

/** The act as a fan says it: "BRUNO MARS" -> "Bruno", "THE WEEKND" -> "The Weeknd". */
export function actShort(act) {
  const words = String(act || '').toLowerCase().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1));
  if (!words.length) return 'the band';
  return words.length === 2 && words[0] !== 'The' ? words[0] : words.join(' ');
}

/** Each card's words on the phone, idle and armed, by its id in relay/cards.js. */
const WORDS = {
  // Armed, a phone with no wristband is a blue screen, and so is everyone else's: "wristbands" alone told it to look
  // for something it does not have and others may not either.
  hi: (act, banded = true) => ({ icon: 'waving_hand', title: 'SAY HI :)', atitle: 'SAY HI:)',
    idle: ['Ready?', 'Tap to meet', 'new mates'], armed: banded ? ['Find blue wristbands', 'to meet new mates'] : ['Find blue screens', '& wristbands to meet'] }),
  song: () => ({ icon: 'queue_music', title: 'FIRST SONG?', atitle: 'FIRST SONG?',
    idle: ['Ready?', 'Tap to break', 'the ice'], armed: ['Icebreaker: what would', 'be the opening track?'] }),
  dance: (act) => ({ icon: null, title: "LET'S DANCE!", atitle: "LET'S DANCE!",
    idle: ['Ready?', 'Tap to find', 'the floor'], armed: ['Dance or strike a pose', 'to your fav ' + actShort(act) + '’s piece!'] }),
  guess: () => ({ icon: 'quiz', title: "LET'S GUESS!", atitle: "LET'S GUESS!",
    idle: ['Ready?', 'Tap to test', 'what you know'], armed: ['Answer, then find', 'a teammate'] }),
};

/** The home screen's cards, in relay/cards.js's order. */
export const cards = (act, banded = true) => CARDS.map((c) => ({ id: c.id, to: c.open, ...WORDS[c.id](act, banded) }));

/** A card shown greyed, never armed: LET'S GUESS where the venue has no questions tonight. */
const RESTING = { guess: { idle: ['No questions', 'here', 'tonight'], why: "no quiz here tonight: LET'S GUESS needs this venue's questions." } };

/** The home deck: `open` (the view's cards; every card before the first view), and the `resting` ones greyed in place. */
export const deck = (act, banded, open, resting = []) => cards(act, banded)
  .filter((c) => !open || open.includes(c.id) || resting.includes(c.id))
  .map((c) => (open && !open.includes(c.id) ? { ...c, ...RESTING[c.id], resting: true } : c));

/** LET'S FINISH on the home screen: after the cards, and a tap opens it rather than arming anything. */
export const FINISH_CARD = { id: 'finish', to: 'finish', icon: 'logout', title: "LET'S FINISH", atitle: "LET'S FINISH",
  idle: ['Done talking?', 'Tap to end it', 'kindly'], armed: [] };

/** LET'S FINISH's words. */
export const FINISH = {
  title: "LET'S FINISH",
  sub: 'end a meeting kindly. they get a thank-you, and the choice to say not yet.',
  none: 'nobody to finish with yet. once you meet someone, they show up here.',
  ask: "LET'S FINISH",
  waiting: (name) => 'asked. waiting for ' + name + '…',
  notYet: (name) => name + ' would like to keep talking a little longer. you can ask again in a couple of minutes.',
  done: 'finished. enjoy the show.',
  thanksTitle: 'Thanks for connecting!',
  thanksSub: 'Finish with a high five, a wave or a quick “enjoy the show”.',
  thanksWho: (name) => name + ' is heading off',
  yes: 'FINISH',
  cant: 'Can’t make it',
  cantSub: 'they are told right away, kindly. nobody is blocked.',
  cantSaid: 'they know. no hard feelings.',
  cantThem: (name) => name + ' can’t make it after all. it happens.',
  no: 'NOT YET',
};

/** A meeting of three or four: letting someone join, and asking to. */
export const JOIN = {
  title: 'Let someone join you?',
  sub: (via, intent) => (via || 'Someone in your meeting') + ' said yes to them on ' + (HUE[intent]?.label || 'a card')
    + '. They join only if everyone in your meeting says yes.',
  yes: 'YES, THEY CAN JOIN',
  yesSub: 'you all meet under the same number, at the same spot.',
  no: 'NO',
  noSub: 'they are not told who said no.',
  waiting: 'they are already meeting someone. the others there are asked about you: if everyone says yes, you meet them all.',
  refused: 'not this time: that meeting stays as it is.',
  leaveSub: 'you leave this meeting; the others go on.',
  left: (name, alone) => name + (alone ? ' headed off. enjoy the show.' : ' headed off. the rest of you go on.'),
};

export const PROMISES = [
  { dot: '#4ED7F1', icon: 'location_off', main: 'Nobody sees where you are.', sub: 'only that you’re near — and never closer than an area, like "near the bar". Your wristband shows a colour, never your name.' },
  { dot: '#F2D65E', icon: 'visibility_lock', main: 'No name and no photo until you both say yes.', sub: 'until then you’re just someone near the bar.' },
  { dot: '#DA8CF2', icon: 'visibility_off', main: 'One tap makes you invisible.', sub: 'and it stays off until you turn it back on.' },
  { dot: '#4ADE80', icon: 'do_not_disturb_on', main: 'If someone declines, you never see each other again tonight.', sub: 'no notification either way. deniable, both sides.' },
];

/** WHAT OTHERS SEE: a person's own row, as strangers have it now. */
export const SEEN = {
  title: 'What others see of you',
  sub: 'right now, on a stranger’s phone. it changes as you do.',
  nobody: 'Nobody sees you.',
  off: 'you are on NOT NOW. you are on no list, and your wristband is dark.',
  noCard: 'you have no card on and no song picked, so you are on no list.',
  clip: 'your five seconds, as you recorded them.',
  photo: 'your posed photo.',
  met: 'People you matched with',
  metName: 'the name you typed, once you both said yes.',
  look: 'how to spot you, until you have found each other:',
  ways: 'what helps you, until you finish:',
  tongues: 'the languages you speak or sign, until you finish:',
  contact: 'your contact only if you both keep it.',
  never: 'Never, to anyone',
  neverList: 'where exactly you are, who you turned down, or that you reported something.',
  hide: 'HIDE ME NOW',
};

/** SAY HI, tried once with a partner the phone makes up (app/screens/Rehearse.jsx). */
export const REHEARSE = {
  row: 'Try it first, with nobody',
  rowSub: 'one minute, on this phone only. see what a wave leads to.',
  title: 'Try it first',
  intro: ['You wave at somebody made up, and see what happens.', 'Nobody is told, and nobody sees you.'],
  begin: 'START',
  banner: 'PRACTICE: THIS PERSON IS NOT REAL',
  partner: 'Your practice partner',
  find: 'Look for the number',
  findSub: ['You both go to the spot. Their phone or wristband shows the same number as yours.', 'When you are face to face, you both say so.'],
  done: 'That is all of it.',
  doneSub: ['For real, you can also move the time or the place, say you can’t make it, or finish with one tap.', 'You can block anyone, and they are not told.'],
  no: 'And that is a no.',
  noSub: ['You never see each other again tonight, and they are not told why.', 'You owe nobody a reason.'],
  real: 'SAY HI FOR REAL, 15 MINUTES',
  close: 'not now',
};

/** The news a phone showed for a few seconds (app/screens/Recent.jsx). */
export const RECENT = {
  title: 'What you missed',
  sub: 'messages that came up on this phone tonight.',
  page: 'the last ones that came up here. only on this phone, and gone when you close the app.',
  none: 'nothing yet.',
};

/** The menu (app/screens/Menu.jsx): everything that is not a card. */
/** The app was updated while this page was open: said once, and never forced. */
export const NEWER = { say: 'there is a newer version of the app. nothing you did tonight is lost.', load: 'LOAD IT' };

/** The app on the home screen: only from the menu, and only where the phone can. */
export const INSTALL = {
  title: 'Put it on your home screen',
  sub: 'opens like an app, and notifications work with it closed.',
  howSub: 'on an iPhone: tap Share, then Add to Home Screen, and open it from there.',
  fresh: 'it starts fresh there, as a new person tonight: best done before you pick a card or pair a wristband. here, stop your card or leave first.',
  done: 'it is on your home screen.',
};

export const MENU = {
  title: 'Menu',
  tonight: 'TONIGHT',
  venue: 'THE VENUE',
  you: 'YOU',
  settings: 'language, text size, contrast, movement and your wristband.',
  how: 'How this works',
  howSub: 'four promises, and what makes a match.',
  other: 'Report something else',
  otherSub: 'something dangerous, a fight, or somebody unwell.',
};

/** "How this works", after the promises: the cards, and what makes a match. */
export const HOW = {
  cards: 'Four cards. SAY HI waves at someone near. FIRST SONG? guesses the opener. LET’S DANCE! puts a clip or a pose on the floor. LET’S GUESS! is tonight’s quiz.',
  both: 'A match needs you both: a wave waved back, a pick liked both ways, a dance danced back, a team-up both ways. Only then a name, and where to meet. Up to four can meet as one: a newcomer joins only if everyone says yes.',
};

/** The poster a venue puts up (/poster/<venue>): what this is, how to play, and the code into the app. */
export const POSTER = {
  paused: 'paused by the venue for now. follow the staff.',
  stop: 'Please follow the staff here',
  title: 'ON THE BEAT!',
  tag: 'Your companion to discover music friends',
  steps: [
    { n: '1', head: 'Scan the code', sub: 'it opens in your browser. nothing to install, no account.' },
    { n: '2', head: 'Pick a card', sub: 'one at a time, and change it whenever you like.' },
    { n: '3', head: 'Match both ways', sub: HOW.both },
  ],
  cards: { hi: 'wave at someone near', song: 'guess the opening song', dance: 'a clip or a pose on the floor', guess: "tonight's quiz, then team up" },
  band: 'Got a wristband? Pair it, and it lights in your card’s colour.',
  quiet: 'NOT NOW hides you from everyone, any time.',
  scan: 'scan to play',
  tonight: 'TONIGHT',
  pick: 'Which venue is this poster for?',
  unknown: 'That venue is not on tonight’s list.',
  offline: 'reconnecting…',
  notice: 'FROM THE VENUE',
};

/** The sheets a venue prints (app/poster/Sheet.jsx), each line in English and Chinese. */
export const SHEET = {
  print: 'PRINT THIS SHEET',
  noTeam: 'This venue has no team on the app, so nobody would read a call for help. This sheet is only for venues that have one.',
  join: {
    head: 'Here on your own? Not for long.',
    sub: 'Meet someone at tonight’s show, only if you both say yes.',
    steps: ['Scan the code. It opens in your browser: nothing to install, no account.', 'Pick a card, or just look around.', 'If you both say yes, you get a name and a place to meet.'],
    foot: 'Nobody sees where you are, or your name, until you both say yes. One tap hides you.',
  },
  band: {
    head: 'Borrow a wristband.',
    sub: 'It lights up for you, so your phone can stay in your pocket.',
    steps: ['Scan the code to open the app.', 'Take a wristband that shows four letters. Tap “pair” at the top of the app and type them in.', 'Both show a number. If it is the same one, say YES.'],
    foot: 'Bring it back here before you go. Unpair it, and it forgets you.',
  },
  cards: { line: 'Meet someone at tonight’s show, only if you both say yes.', small: 'Nothing to install. No account.' },
  help: {
    head: 'Not okay? Someone can come to you.',
    sub: 'Ask the venue team quietly, from your phone.',
    steps: ['Scan the code and go through to the first page.', 'Ask them to come. Say where you are, if you can.', 'Is somebody with you who should not know? Tick “Keep it off my screen” first.', 'Stay where people can see you. Your phone says when they are on the way.'],
    foot: 'The team never gets your name. In an emergency, call the emergency number or find any member of staff.',
  },
};

/** "Someone near the bar" */
export const someone = (band) => 'Someone ' + (band || 'in this room');

/** The show is over: said once, on Home, to whoever was here for it. */
export const GOODNIGHT = {
  title: 'That was the show.',
  sub: 'before you go:',
  tonight: 'Keep in touch',
  tonightSub: 'everyone you met tonight is on your night. a way to reach each other is shared only when you both keep it.',
  stay: 'Not going yet',
};

/** The room holds as many as the relay can (PEOPLE_MAX): said at the door, and tried again without a tap. */
/** THE APP IS PAUSED: the venue's team stopped it for now. */
export const PAUSED = {
  title: 'The venue has paused the app',
  sub: 'follow what the staff here tell you. don’t go to a meeting spot now.',
  meeting: 'your meeting waits. the other person sees this page too.',
  back: 'you are on nobody’s list. it goes on by itself when the team lets it.',
  friend: 'The friend you came with',
  on: 'the app is on again.',
};

/** Five seconds or a pose sent with no signal. */
/** Taking back every dance or pose of yours, from the floor and from whoever it went straight to. */
export const UNCLIP = {
  open: 'TAKE MINE BACK',
  title: 'Take your dances and poses back?',
  sub: 'they go from the floor, and from anyone you sent one straight to. whoever already saw it has seen it. people you matched with stay.',
  yes: 'TAKE THEM BACK',
  done: 'gone. nobody can open them now.',
  later: 'no signal. they go as soon as it is back, if you keep the app open.',
};

/** Your track on the wall, taken down again; and tonight's set list, folded for whoever wants no spoilers. */
export const PICKED = {
  drop: 'TAKE IT DOWN',
  gone: 'your track is off the wall.',
  later: 'no signal. your track goes from the wall as soon as it is back.',
  unfold: 'SHOW TONIGHT’S SET LIST',
  spoils: 'it may give the show away.',
};

/** LET'S GUESS, once an answer is in: said in words too, never by colour alone; and all of them again at the end. */
export const ANSWERS = {
  right: 'the answer',
  yours: 'your answer',
  both: 'your answer, and right',
  look: 'LOOK BACK AT MY ANSWERS',
  title: 'Your answers',
  sub: 'only you see these.',
  of: (n, total) => 'question ' + n + ' of ' + total,
};

/** What somebody who also kept you left you: their contact, to save or to copy. */
export const REACH = {
  copy: 'COPY',
  copied: 'COPIED',
  failed: 'HOLD IT TO COPY',
  none: 'you both kept it, but they left no way to reach them.',
};

/** A dance or a pose on its way. Half a megabyte takes a while in a full venue, so it is "sent" only once the relay has it. */
export const CLIP = {
  going: 'sending. keep the app open.',
  sent: 'sent. it stays on the floor for an hour.',
  sentBack: 'sent. only they see it — no names either way.',
  later: 'not sent yet: no signal. it goes when the signal is back, if you keep the app open.',
  unsent: 'that did not get through: the signal is too weak here. try again somewhere else.',
};

/** Pronouns: asked for in ABOUT ME, shown to the people you matched with and to nobody else. */
export const PRONOUN = {
  title: 'My pronouns',
};

/** The page failed to draw (app/Guard.jsx): what stands there instead of nothing. */
export const CRASH = {
  title: 'Something broke on this page.',
  sub: 'your night is kept. open it again, and you are back where you were.',
  again: 'OPEN IT AGAIN',
  help: 'I need help: have someone come to me',
  asking: 'asking the venue team…',
  asked: 'the venue team has it. stay where people can see you.',
  unsent: 'it did not get through. ask at the bar, the door or anyone in a staff shirt.',
};

/** On the floor: a clip that waits for a tap, or that did not load. */
export const FLOOR = { play: 'Play your five seconds', lost: 'did not load. tap to try again' };

export const PACKED = {
  title: 'It’s packed in here.',
  sub: 'the app holds only so many people at once, and this room is full. keep this open: it lets you in as soon as somebody leaves.',
  tonight: 'SEE MY NIGHT',
  venue: 'pick another venue',
};

/** The tracks most people here picked: counts only, from five up. */
export const WANTED = {
  title: 'MOST WANTED HERE',
  count: (n) => n + ' people',
  take: 'ME TOO',
  yours: 'YOURS',
};

/** Tonight's times in one list (app/lib/tonight.js). */
/** TIME TO GO: the time you set for yourself to leave by. */
export const GOBY = {
  title: 'Tell me when it is time to go',
  sub: 'for a last train or a lift home. only you see it.',
  stands: (at) => 'set for ' + at + '. only you see it.',
  when: 'when do you want to leave?',
  how: 'your phone says so, and your wristband too if you wear one. a phone that is asleep says it only with notifications on.',
  far: 'pick a time in the next twelve hours.',
  set: 'TELL ME THEN',
  off: 'don’t tell me',
  said: (at) => 'okay. you hear from us at ' + at + '.',
  gone: 'okay, no reminder.',
  now: 'it’s time to go. you set this yourself.',
  row: 'you set this as your time to go',
};

export const BY_CLOCK = {
  title: 'Tonight, by the clock',
  sub: 'the show’s times, and yours.',
  moved: 'the venue moved the times tonight.',
  meet: (name, spot) => 'you meet ' + name + ' ' + spot,
  card: 'your card goes off by itself',
  open: 'see tonight’s times',
};

/** Tonight as a picture to keep (app/lib/nightcard.js). */
export const NIGHT = {
  save: 'Save tonight as a picture',
  sub: 'your night in numbers. nobody you met is on it.',
  saved: 'saved to your phone.',
  failed: "couldn't make the picture. try again.",
};

/** Four ways to begin, gentlest first. */
export const START = {
  title: 'How do you want to start?',
  sub: 'nothing here is for good. you can change it with one tap.',
  look: 'Just look around',
  lookSub: 'no card, no light. nobody is shown you until you pick one.',
  song: 'Let my song speak',
  songSub: 'say what should open the show. people like the song, not a face.',
  hi: 'Say hi for 15 minutes',
  hiSub: 'then your card puts itself away.',
  duo: 'I’m here with a friend',
  duoSub: 'link your phones and meet people as two.',
  busy: (n) => n + ' people are saying hi now',
  close: 'not now',
  again: 'Where to start',
  againSub: 'the ways in, the quiet ones first.',
};

/** A row's person: "Someone near the bar", or two of them, when they came with a friend. */
export const whoIs = (row) => (row?.two ? 'Two friends ' + (row.band || 'in this room') : someone(row?.band));

/** Two who came together (relay/room.js): linked by letters, met as two. */
export const DUO = {
  title: 'Here with a friend?',
  sub: 'link your phones, and nobody has to go over alone.',
  how: 'your row says there are two of you. when one of you matches, you both meet them, under one number. they see both your names then, and you see theirs.',
  mine: 'show them your letters',
  get: 'GET LETTERS',
  until: (at) => 'good until ' + at,
  theirs: 'or type the letters on their phone',
  link: 'LINK',
  bad: 'those letters did not work. ask for new ones.',
  checkMine: 'Does their phone show this number?',
  checkSub: 'only say yes if you can see it on your friend’s phone.',
  checkWait: 'Show them this number.',
  checkWaitSub: 'they say yes on their phone, and you are linked.',
  yes: 'YES, THAT’S THEM',
  no: 'NO',
  stop: 'STOP',
  on: (name) => 'You’re here with ' + name + '.',
  someone: 'your friend',
  away: 'they are not in this room right now, so you show as one person.',
  end: 'NOT TOGETHER ANY MORE',
  linked: (name) => 'linked with ' + name + '. you show as two now.',
  row: (name) => 'Here with ' + name,
  pointShut: 'the spot you two picked is closed now. pick another one.',
  point: 'If we lose each other',
  pointSub: 'pick a spot now, while you can still talk. it shows on both phones, and stays here with no signal.',
  words: 'Check on each other',
  wordsSub: 'only the two of you see these. they reach a wristband, and get through NOT NOW.',
  say: { 'ok?': 'You ok?', good: 'All good', come: 'Come and find me', wait: 'Wait for me', going: 'I’m heading off' },
  heard: { 'ok?': (name) => name + ' asks if you’re ok.', good: (name) => name + ' is all good.', come: (name) => name + ' wants you to come and find them.', wait: (name) => name + ' asks you to wait for them.', going: (name) => name + ' is heading off.' },
  at: (band) => 'they are ' + band + '.',
  saidAt: (at) => 'you said this at ' + at,
  wait: 'give it a few seconds, then try again.',
  quiet: (name) => name + ' has not answered for five minutes.',
  quietSub: 'their phone may be in a pocket or flat. go and look for them, or ask the venue team.',
};

/** What a match is called on this phone: their name once you both said yes. */
export const matchName = (m) => m?.name || (m?.intent === 'dance' ? 'Someone from the floor' : someone(m?.band));

/**
 * Whether a report from this phone reaches anyone: only at a venue with a staff page (view.team). Before the
 * relay has said, it is taken as yes, so a report made offline is queued, not refused.
 */
/**
 * The meeting number, said on the match screens. Either of you may be on a phone alone, and nobody is told who wears a
 * band, so it is "a wristband or phone"; a phone with no band of its own is the thing to hold up.
 */
export const MEET = {
  look: 'Look for a wristband or phone showing',
  held: 'no wristband? hold this screen up: theirs shows the same number.',
  out: 'the number has gone out. still looking for each other?',
  again: 'BRING THE NUMBER BACK',
  againSub: 'it lights up for both of you again, at the same spot.',
  back: 'the number is back for you both.',
  theyLook: (name) => name + ' is still looking for you. the number is back.',
};

/** Between MEET and FOUND: telling each other where you are, and holding the number up. */
export const TALK = {
  title: 'Where are you?',
  sub: 'Only the people you met see this, and it goes once you have found each other.',
  ready: ["I'm by the stage", "I'm at the bar", "Can't see you: phone up", 'Five minutes late'],
  placeholder: 'say where you are',
  send: 'SEND',
  you: 'you',
  holdUp: 'HOLD IT UP',
  holdUpSub: 'tap anywhere to put it down',
};

/** Words on the whole screen, for a room too loud to talk in or a person who would rather show than say. */
export const BIG = {
  title: 'Say it on the screen',
  sub: 'for when it is too loud, or you would rather show it. nothing is sent.',
  ready: ['Hi! It’s me :)', 'I can’t hear you. Type it here?', 'Shall we go somewhere quieter?', 'One moment!', 'I need to go. Nice to meet you!'],
  placeholder: 'your own words',
  read: 'they read',
  aloud: 'SAY IT ALOUD',
  show: 'SHOW IT',
  down: 'tap to put it down',
};

/** No way to reach the relay: what still holds, on the phone's own word. */
export const NO_SIGNAL = {
  title: 'NO SIGNAL',
  sub: 'nobody new shows up until it is back. it reconnects by itself.',
  later: 'no signal. it goes out when the signal is back, if you keep the app open.',
  unsaid: 'the signal is back, but what you said about where you are was too old to send. say it again if it still holds.',
  meet: (name) => 'you were meeting ' + name + '. as last heard:',
};

/** Bringing someone else in: this app's address with tonight's venue in it, as a code or a link. */
export const INVITE = {
  title: 'Bring someone in',
  sub: 'a code for the person next to you, or a link to send.',
  how: 'they point their camera at this. nothing to install.',
  code: 'QR code into the app',
  opens: 'it opens on',
  send: 'SEND THE LINK',
  words: 'Come and play On The Beat with me tonight:',
  nothing: 'it doesn’t say who sent it, and it doesn’t link the two of you.',
  copied: 'copied. paste it to them.',
  failed: 'your phone wouldn’t share it. show them the code.',
  empty: 'BRING SOMEONE IN',
};

/** Telling a friend who is not here about a meeting: sent by the phone itself, and the other person is not named. */
export const FRIEND = {
  tell: 'TELL A FRIEND',
  sub: 'sends a friend the time and place from your own phone. it doesn’t say who you are meeting.',
  now: (venue, spot) => 'I’m at ' + venue + ', meeting someone new ' + spot + ' now. I’ll message you after. If I don’t, call me.',
  at: (venue, spot, when) => 'I’m at ' + venue + ', meeting someone new ' + spot + ' at ' + when + '. I’ll message you after. If I don’t, call me.',
  venue: 'a show',
  copied: 'copied. paste it to a friend.',
  failed: 'your phone wouldn’t share it. send them a message yourself.',
};

/** Meeting at another time or place than the one given: asked, and agreed on by everyone in it. */
export const PLAN = {
  title: 'When and where',
  change: 'CHANGE IT',
  cancel: 'LEAVE IT',
  when: 'when',
  where: 'where',
  ask: 'ASK THEM',
  sub: 'it changes once they say yes. nobody has to say why.',
  asks: (name) => name + ' would rather meet:',
  yes: 'YES, THAT WORKS',
  no: 'KEEP IT AS IT IS',
  stepFree: 'step-free',
  quieter: 'quieter',
  staffed: 'staff can see it',
  find: 'How to find it:',
  between: (at) => 'you meet between the sets, at ' + at + ', so nobody misses a song.',
  seated: (at) => 'it’s a seated show, so you meet at ' + at + '. nobody has to leave their row before that.',
  then: 'SEE YOU THEN',
  onWay: 'ON MY WAY',
  told: 'they know you are on your way.',
  waited: (n) => 'you have waited ' + n + ' minutes. that is long enough, if you want it to be.',
  waitedSub: 'they are told kindly, and nobody is asked why.',
  waitedOff: 'CALL IT OFF',
  there: 'I’M AT THE SPOT',
  toldThere: 'they know you are at the spot.',
  theyWait: (name, at) => name + ' has been at the spot since ' + at + '.',
  away: (name) => name + '’s phone is out of reach just now. they may still be on their way, or not. nobody says you have to wait.',
  theyCome: (name, at) => name + ' said at ' + at + ': on my way.',
  waiting: 'you asked for this. waiting for a yes:',
  takeBack: 'TAKE IT BACK',
  later: 'the number comes back two minutes before.',
  news: {
    asked: (name) => name + ' asks to meet at another time or place.',
    venue: (spot) => 'The venue closed that spot. You now meet ' + spot + '.',
    moved: (when, spot) => 'Agreed: ' + when + ', ' + spot + '.',
    coming: (name) => name + ' is on the way.',
    there: (name, spot) => name + ' is at the spot: ' + spot + '.',
    stayed: 'They would rather keep the time and place as they are.',
  },
};

/** What helps you when you meet (relay/ways.js): ready lines, for the people you matched with. */
export const HELPS = {
  title: 'What helps you?',
  sub: 'up to three, for tonight.',
  theirs: (name) => 'Good to know about ' + name + ':',
};

/** The languages somebody speaks or signs (relay/ways.js TONGUES), by their own names. */
export const TONGUE = {
  title: 'Languages you speak or sign',
  sub: 'up to four.',
  theirs: (name) => name + ' speaks or signs:',
  both: 'you both do',
};

/** How they will know you in a crowd: a few words only the people you met can read. */
export const ABOUT = {
  title: 'About me',
  sub: 'only people you match with see this. leave out what you like.',
  more: 'MORE ABOUT ME',
  full: 'that is as many as fit. take one off first.',
};

export const LOOK = {
  title: 'How will they spot you?',
  sub: 'they see this until you have found each other.',
  placeholder: 'red cap, green jacket…',
  save: 'SAVE',
  saved: 'saved. they can see it now.',
  gone: 'taken back.',
  theirs: 'Look for',
};

/** A list too long to read: some of it at a time. */
export const OTHERS = { line: (n, of) => 'showing ' + n + ' of ' + of + ' here', next: 'SHOW OTHERS' };

/** Showing a card for a while only, and taking back what was not answered yet. */
export const SHOW = {
  title: 'show it for',
  free: 'until I stop',
  mins: (n) => n + ' min',
  until: (at) => 'puts itself away at ' + at,
  over: 'Your time is up, so your card put itself away.',
  busy: (n) => n + ' people have this on now',
  waved: 'TAKE BACK',
  quiet: 'Wave quietly',
  quietSub: 'they only find out if they wave at you too. then it’s a match.',
  quietly: 'Waved quietly',
  tell: 'LET THEM KNOW',
  same: 'YOUR SONG TOO',
  wavedLabel: 'Take your wave back',
  askedLabel: 'Take your ask back',
};

/** Something to ask first, for whoever finds that the hard part. Both phones show the same one. */
export const STARTERS = {
  title: 'Not sure what to say?',
  sub: 'they see the same question.',
  next: 'ANOTHER ONE',
  hi: ['How did you end up at this show?', 'What was the last concert you went to?', 'Which song do you hope they play?', 'Who would you bring if you had one more ticket?', 'Do you go to the front, or stay by the bar?', 'What did you listen to on the way here?'],
  song: ['Why that song first?', 'Which song would you end the night on?', 'Which song do you always skip?', 'What was the first song of theirs you heard?', 'Which song is better live than recorded?'],
  dance: ['Who taught you that move?', 'Which song gets you dancing every time?', 'Do you dance at home when nobody is looking?', 'What was the best crowd you ever danced in?'],
  guess: ['Which question got you?', 'Did you guess, or did you know?', 'What is one thing about them that should be in the quiz?', 'How long have you been a fan?'],
};

/** Turning the band off and on, said where the band is talked about: the sheet, and How this works. */
export const BAND_OFF = {
  line: 'turned off. its power button turns it on.',
  lost: 'your wristband has gone quiet. is it still on your wrist?',
  low: (n) => 'your wristband is down to ' + n + '%. it may not last the night: ask for another where you got it, or keep your phone close.',
  how: 'Hold both buttons on your wristband for 3 seconds to turn it off, so it does not drain in a bag. Its power button turns it on.',
};

export const teamHere = (view) => view?.team !== false;

/** The words around a report, by whether the venue has a team to read it. Never "the team has it" where there is none. */
/** Leaving asks first (F13): one stray tap on the NOT NOW screen should not end the night here. */
/** Finding the venue, and making one nobody listed (docs/superpowers/specs/2026-10-13-venue-cards-design.md). */
export const WHERE = {
  find: 'FIND ME',
  finding: 'finding where you are…',
  cant: "Can't find you — pick from the list.",
  lost: 'No signal, so the list of venues is not here yet.',
  lostSub: 'it is asked for again every few seconds. this page can stay open.',
  notHere: 'NOT HERE? ADD IT',
  oneOfThese: 'Is it one of these?',
  make: 'MAKE IT',
  made: 'made here tonight',
  taken: 'someone here already said that.',
  limit: "that's three venues from here tonight — join one.",
  full: 'too many venues tonight — pick one from the list.',
  listed: 'that venue is listed already.',
  bad: "that didn't read right — try fewer words.",
  addAct: 'add the act',
  addTimes: 'add the times',
  wrongHere: "something's wrong here",
  wrongSaid: 'thanks — if someone else says so too, it clears.',
  seeNearby: 'SEE NEARBY',
  imHere: "I'M HERE",
};

export const LEAVE = {
  title: 'Left the venue?',
  sub: 'your wristband lets go and nobody here sees you. you can come back in tonight.',
  row: 'I’ve left',
  meeting: 'whoever you are meeting is told, kindly, that you can’t make it.',
  walk: 'Ask someone to walk you to the door',
  walkSub: 'the venue team comes to where you are.',
};

/** What the venue's staff wrote for whoever looks (relay/venue-info.js). */
/** TELL ME WHEN: on an empty list, to hear of the first person on it. Said once. */
export const WATCH = {
  ask: 'TELL ME WHEN SOMEONE IS',
  on: 'WE’LL TELL YOU. TAP TO STOP',
  said: (card) => 'someone is on ' + card + ' now.',
};

export const EARLIER = 'Said earlier tonight';
/** HOW LONG THE WAIT IS, as the venue's staff last said (relay/venue-info.js). */
export const WAITS = { title: 'How long the wait is', at: (at) => 'said at ' + at };

/** HANDED IN: lost things that are with the venue's team. */
export const HANDED = { title: 'Handed in tonight', how: 'Yours? Ask the venue team, and say what only you would know about it.' };

export const INFO = { title: 'Good to know here', sub: 'from the venue’s own team.' };

export const REPORT = {
  goes: 'goes to the venue team, with the time and the room.',
  sent: 'reported. the venue team has it.',
  quote: 'Show the team what they wrote to me',
  blockLater: 'blocked on this phone. the room hears of it when the signal is back, if you keep the app open.',
  later: 'not sent yet. it goes to the team when the signal is back, if you keep the app open.',
  noTeam: 'No venue team on the app here',
  noTeamSub: 'nobody at this venue reads reports tonight. for anything urgent, find staff or security in person. blocking still works.',
};

/** ASK THE TEAM: a question for the venue's own people, answered on this phone. Not for anything urgent: that is GET HELP. */
export const ASK = {
  title: 'Ask the venue team',
  menu: 'where something is, what is allowed, something lost. they answer here.',
  sub: 'they see the question and roughly where you are, never your name. for anything urgent, have someone come to you instead.',
  place: 'your question',
  known: 'the venue already says:',
  send: 'ASK',
  sent: 'asked. the answer comes to this phone.',
};

/** MY REPORTS: what this person told the venue's team tonight, and what became of it. */
/** Who you blocked tonight, kept on this phone alone, to undo a tap that was a mistake. */
export const BLOCKED = {
  how: 'instant and silent, for the whole night. a slip can be undone in the menu.',
  met: 'Someone you met',
  title: 'People you blocked',
  sub: 'only on this phone. they are never told, either way.',
  undo: 'UNDO',
  undoLabel: (who) => 'Let ' + who + ' see you again',
  undone: 'undone. you can see each other again.',
};

/** Not for me: a person off one's own lists for the night, short of a block. */
export const PASSED = {
  row: 'Not for me',
  sub: 'they go from your lists tonight. they aren’t told, and can still see you.',
  done: 'gone from your lists tonight.',
  undone: 'back on your lists.',
  title: 'Not for me',
  how: 'people you took off your own lists. they are never told.',
  undoLabel: (who) => 'Put ' + who + ' back on my lists',
};

export const REPORTS = {
  title: 'What you told the team',
  sub: 'only you and the venue team see this. they never get your name.',
  none: 'nothing yet tonight.',
  help: 'You asked for help',
  person: 'About somebody here',
  other: 'Something here',
  sent: 'sent. the team has it.',
  taken: 'somebody on the team has this one.',
  coming: 'the team is on the way.',
  handled: 'the team has dealt with it.',
  ok: 'you said you are ok.',
  reply: 'The team says:',
  add: 'add something',
  send: 'ADD',
  asked: 'You asked',
  answered: 'the team has closed this one.',
  quoted: 'with what they wrote to you.',
  added: 'added. the team sees it with your report.',
};

/** An important notice: the whole screen of every phone at the venue (app/screens/Loud.jsx). */
export const LOUD = { from: 'IMPORTANT FROM THE VENUE', seen: 'I’VE READ IT' };

/** GET HELP: the venue's team comes to the person who asked. Only where a venue has a team (view.team). */
export const HELP = {
  row: 'Get help from the venue team',
  rowSub: 'someone from the team comes to you. nobody else here sees it.',
  title: 'Should someone come to you?',
  sub: 'the team sees your words and the area you are in, never your name. in an emergency, call the emergency number first.',
  placeholder: 'where you are and what is wrong (optional)',
  send: 'ASK THEM TO COME',
  change: 'CHANGE THE WORDS',
  sent: 'the venue team has been asked. stay where people can see you.',
  asking: 'Asking the venue team…',
  unsent: 'Not sent: the team does not know yet',
  unsentSub: 'this phone cannot reach them. go to the bar, the door or anyone in a staff shirt now. it is sent as soon as it can be, while the app is open.',
  refusedSub: 'too many asks from here just now. go to the bar, the door or anyone in a staff shirt.',
  old: 'you asked for help a while ago and it was never sent. do you still need someone?',
  notAsked: 'okay. the team was not asked.',
  waiting: 'You asked for help',
  waitingSub: 'the venue team has it. add where you are if you can.',
  awaySub: 'nobody from the team has the app open right now, so do not wait for it. go to the bar, the door or anyone in a staff shirt.',
  away: 'asked, but nobody from the team has the app open. go to the bar, the door or anyone in a staff shirt.',
  slowSub: 'nobody has answered yet. they have been called again. if you can, go to the bar, the door or anyone in a staff shirt now.',
  coming: 'Someone is on the way',
  comingSub: 'the venue team is coming to you.',
  ok: "I'M OK NOW",
  okSaid: 'good. the team knows you are ok.',
  reply: 'The team says:',
  news: { reply: 'The venue team wrote to you.', coming: 'The venue team is on the way to you.', off: 'Nobody from the venue team is on the way now. Go to the bar, the door or anyone in a staff shirt if you can.', open: 'The venue team opened your ask again.', helped: 'The venue team marked your ask as dealt with. Ask again any time.', handled: 'The venue team has an answer for you.' },   // comes up by itself, perhaps beside the person it was about: it never says report
  out: 'I want out of this',
  outSub: 'blocks them, ends the meeting and hides you, all at once. they are not told.',
  outDone: 'done. they can’t see you, and nobody else can either until you turn back on.',
  outHelp: 'GET HELP',
};

/** GET HELP asked for without it showing: what this phone says instead, for whoever is looking over their shoulder. */
export const LOW = {
  title: 'Keep it off my screen',
  sub: 'for when someone near you should not know. this phone then says only “question sent”, and “question seen” once somebody is coming. it does not buzz or speak. the team is told to come over without saying you asked.',
  asking: 'Sending your question…',
  unsent: 'Question not sent yet',
  unsentSub: 'no way through from this phone. ask at the bar, the door or anyone in a staff shirt.',
  sent: 'Question sent',
  sentSub: 'nobody has looked at it yet.',
  slowSub: 'no answer yet. the bar, the door or anyone in a staff shirt can answer too.',
  seen: 'Question seen',
  seenSub: 'it is being looked at.',
  answer: 'READ THE ANSWER',
  hide: 'HIDE IT',
  change: 'CHANGE',
  over: 'DONE',
  said: 'question sent.',
  okay: 'okay.',
  old: 'your question from a while ago was never sent. do you still want to ask it?',
  oldGo: 'ASK IT',
  row: 'A question to the venue',
};

/** A while after two people found each other: asked once, on this phone only. */
export const CHECKIN = {
  title: (name) => 'All good with ' + name + '?',
  sub: 'only you see this. your answer goes nowhere.',
  good: 'All good',
  goodSub: 'have fun. this will not ask again about them.',
  finish: 'Finish kindly',
  finishSub: 'they get a thank-you, and you both go on with the night.',
  setting: 'Check in on me',
  settingSub: 'fifteen minutes after you find someone, your phone asks if all is well, with a way out.',
  due: (name, spot) => 'Time to meet ' + name + ': ' + spot + '.',
};

/** What this person had put up, taken down by the venue's team. */
export const WIPED = 'the venue team took down what you posted. keep it kind, and you can post again.';

/** Taken off the app for tonight by the venue's team. */
export const BENCHED = {
  title: "You're off the app tonight.",
  sub: 'The venue team took you off after a report. Nobody here sees you, and your cards stay off.',
  talk: 'If you think it is a mistake, talk to a member of staff.',
};

/** How the app looks on this phone (app/lib/looks.js). */
/** The venue asks for its wristbands back. */
export const BACK = {
  title: 'PLEASE HAND YOUR WRISTBAND IN',
  where: (place) => 'Hand it in: ' + place,
  any: 'Any member of staff can take it.',
  done: 'I’M HANDING IT IN',
  said: 'the venue asks for its wristband back.',
};

/** A quiet set, called by the venue's staff for everyone here. */
export const QUIET_SET = {
  line: 'quiet set: phones don’t buzz, and wristbands are dim and silent.',
  said: 'the venue asks for quiet. your phone won’t buzz until it’s over.',
};

/** What the phone says by itself about the show (app/lib/nudge.js). */
export const NUDGE = {
  setting: 'Show reminders',
  settingSub: 'one when the break starts and you have no card on, and one five minutes before the headline.',
  break: 'it’s the break. a good moment to meet someone.',
  breakDo: 'PICK A CARD',
  headline: 'five minutes to the headline.',
};

/** A long list, narrowed to an area of the room or to what matters to you (app/ui.jsx useNarrow()). */
export const NARROW = {
  title: 'Show only',
  all: 'everyone',
  waved: 'waved at you',
  song: 'your song too',
  even: 'your score too',
  danced: 'danced back to you',
};

/** What the app keeps on this phone, and how to be rid of it. */
export const KEEPS = {
  title: 'What this phone keeps',
  sub: 'only here. the relay forgets the night at six in the morning.',
  contacts: 'Contacts you both kept',
  none: 'none yet.',
  remove: 'REMOVE',
  removeLabel: (name) => 'Remove ' + name,
  removed: 'gone from this phone. they may still have yours.',
  nights: (n) => (n === 1 ? '1 earlier night' : n + ' earlier nights'),
  dropNights: 'DELETE EARLIER NIGHTS',
  nightsGone: 'earlier nights deleted.',
  all: 'DELETE EVERYTHING',
  allSub: 'your name, your nights, your contacts and these settings. you leave the venue too, and your wristband lets go.',
  sure: 'Delete everything on this phone?',
  sureSub: 'this can’t be undone.',
  yes: 'Yes, delete it all',
};

/** Told while the phone is asleep (app/lib/tell.js), for one night at a time. */
export const TELL = {
  title: 'Tell me when my phone is asleep',
  sub: 'for tonight: a notification for a match, a wave or word from the venue, and never a name on it. you stay on the list for twenty minutes with your phone asleep. it goes through your browser’s own notification service.',
  install: 'on an iPhone: Share, then Add to Home Screen, and open it from there.',
  blocked: 'notifications are blocked for this page. allow them in your browser’s settings first.',
  none: 'this browser can’t show notifications.',
  refused: 'this browser’s notifications can’t be used just now. try again in a moment.',
  offer: 'phone going in your pocket?',
  offerDo: 'TELL ME',
};

/** HOW I LIKE TO MEET: a page of its own in the menu; its switches are worded below, with the settings. */
export const MEETING = {
  title: 'How I like to meet',
  sub: 'for every new meeting from now on.',
  menu: 'between sets, somewhere quieter, step-free, or just the two of us.',
};

export const SETTINGS = {
  parts: { read: 'Reading', feel: 'Sound and movement', told: 'When it calls you', own: 'Privacy', band: 'Your wristband' },
  title: 'Settings',
  sub: 'only on this phone. nobody else sees them.',
  lang: 'Language',
  langSub: 'the wristband itself speaks English.',
  text: 'Text size',
  easy: 'Easier to read',
  easySub: 'plain letters for the titles, and more room between letters, words and lines.',
  contrast: 'Stronger contrast',
  contrastSub: 'brighter small print and clearer edges.',
  still: 'Less movement',
  stillSub: 'nothing pulses, slides or types itself out.',
  list: 'Cards as a list',
  listSub: 'every card on one screen, one under the other. nothing to swipe.',
  speakOn: 'messages are read aloud from now on.',
  speakMatch: (name, spot, n) => 'you both said yes. meet ' + name + ' ' + spot + '. your number is ' + n + '.',
  speakLater: (name, at) => 'you both said yes. you meet ' + name + ' at ' + at + '.',
  speak: 'Read messages aloud',
  speakSub: 'news on this phone is spoken as it comes: a match, where to go, a word from the venue. never while your phone is asleep. wear earphones, or people near you hear it too.',
  saver: 'Save data',
  saverSub: 'clips on the floor load only when you tap one.',
  buzz: 'Phone buzzes',
  buzzSub: 'for a wave, a match and a word from the venue.',
  spoil: 'No spoilers',
  spoilSub: 'tonight’s set list stays folded until you tap to see it. what other people pick is still on the wall.',
  hush: 'Hush during the headline',
  hushSub: 'while the headline act plays, your phone does not buzz and your wristband makes no sound. an answer from the venue team still gets through.',
  slow: 'More time on the wristband',
  slowSub: 'its face stays lit for 12 seconds instead of 6, and a card you step to waits 6 before it is chosen instead of 3.',
  dim: 'Dimmer wristband',
  dimSub: 'half as bright, for a seated show or a longer night. still readable across a dark room.',
  two: 'Just the two of us',
  twoSub: 'nobody is asked to join your meetings. a friend someone came with still comes along.',
  longer: 'Messages stay longer',
  longerSub: 'the short messages at the bottom of the screen wait three times as long.',
  feel: 'What each buzz means',
  feelSub: 'tap one to feel it.',
  feels: { news: 'something changed', wave: 'someone waved', match: 'you both said yes', found: 'you found each other', due: 'time to meet', friend: 'your friend', help: 'the venue team', loud: 'important, from the venue' },
  flash: 'Flash with every buzz',
  flashSub: 'the edge of the screen lights up once. for phones that can’t vibrate, or when you can’t feel it.',
  low: 'Keep every ask for help off my screens',
  lowSub: 'when you ask the venue team to come, this phone says only “question sent”. from the wristband too: it shows ASKED for a moment, then nothing more. the team is told not to say you asked.',
  noArea: 'Hide which area I’m in',
  noAreaSub: 'others see “in this room” for you, never “near the bar”. the team still sees it if you ask for help, and a friend you ask to come and find you.',
  between: 'Meet between the sets',
  betweenSub: 'someone you match with during a set meets you at the break or after the show, so nobody misses a song. you can both still pick another time.',
  betweenNone: 'tonight’s times are not in, so meetings start straight away.',
  staffed: 'Meet where staff can see',
  staffedSub: 'a spot the venue’s staff can see from where they stand, where it has marked one. nobody is told you asked.',
  staffedNone: 'this venue has not marked any spots its staff can see yet. new meetings use them once it does.',
  quieter: 'Meet somewhere quieter',
  quieterSub: 'a spot away from the speakers, where the venue has marked one. nobody is told you asked.',
  quieterNone: 'this venue has not marked any quieter spots yet. new meetings use them once it does.',
  steps: 'Meet at step-free spots',
  stepsSub: 'only where there are no stairs. nobody is told you asked.',
  stepsNone: 'this venue has not marked any step-free spots yet. ask the team to: new meetings use them from then on.',
  calm: 'Calm wristband',
  calmSub: 'it never blinks or flashes, and does not pulse to the beat. a call is one steady colour.',
};

/** "by the merch stand — it's the quietest corner" -> "by the merch stand" */
export const spotShort = (spot) => String(spot || '').split(' — ')[0];

/**
 * The wristband guide (docs/superpowers/specs/2026-10-13-wristband-guide-design.md): every word of the practice and
 * of the page. `screens` is one row per face the band can show, in its own words (tests/guide.test.js reads them from
 * the band's source and fails on one with no row), and what FACE and SIDE do there; '' is nothing.
 */
export const GUIDE = {
  // The page opens on these; every part below is folded to one line until it is tapped.
  essentials: {
    title: 'All night, this is all you need',
    // A line is the buttons, the screen it is on when that matters, and what happens.
    groups: [
      { title: 'Your card', rows: [
        { keys: ['SIDE'], on: ['READY', 'SIDE TO CHANGE'], says: 'shows your card. each press after steps HI, SONG, DANCE, GUESS, OFF, COMING, FINISH, GET HELP, UNPAIR.' },
        { keys: ['SIDE held'], on: ['your card', 'SIDE: NEXT'], says: 'sends the one shown. or stop pressing: it sends after three seconds.' },
        { keys: [], on: ['your card', 'SENDING'], says: 'then the whole screen lights in its colour, and your phone follows.' },
      ] },
      { title: 'Going quiet', rows: [
        { keys: ['FACE held'], says: 'NOT NOW: dark at once, and off everyone’s lists.' },
        { keys: ['SIDE held'], on: ['NOT NOW', 'SIDE TO CHANGE'], says: 'back, on the card you had.' },
      ] },
      { title: 'Meeting someone', rows: [
        { keys: [], on: ['a number', 'MEET'], says: 'a match: find the wrist that shows the same number.' },
        { keys: ['FACE', 'SIDE'], on: ['a number', 'MEET'], says: 'stops the blinking, and nothing else.' },
        { keys: ['SIDE held'], on: ['a number', 'HOLD SIDE: FOUND'], says: 'we found each other. touching the two bands says it too.' },
        { keys: ['SIDE held'], on: ['SOMEONE WAVED'], says: 'waves back. so does raising your wrist and waving.' },
      ] },
      { title: 'Any time', rows: [
        { keys: ['FACE'], says: 'wakes the screen for six seconds, and says what comes next tonight. press again for the time.' },
        { keys: ['FACE', 'SIDE'], says: 'held together for three seconds: off. POWER turns it on.' },
      ] },
    ],
  },
  parts: [['start', 'Turning it on, and Wi-Fi'], ['pair', 'Pairing'], ['buttons', 'Every screen, button by button'], ['lights', 'Lights and sounds'], ['meeting', 'When you meet'], ['trouble', 'When something is wrong']],
  practice: {
    sub: 'a minute with the real buttons. nobody can see you while you practise.',
    leave: 'SKIP PRACTICE', skip: 'skip this one', gotIt: 'GOT IT', done: 'DONE', away: "we'll check this once your wristband is back.",
    steps: {
      wake: { title: 'Wake it', do: 'press FACE.', back: 'it lights for six seconds.', yes: 'IT LIT UP', no: 'NOT YET', notYet: 'check it is on: press POWER. or find it with' },
      card: { title: 'Change your card', do: 'press SIDE: it shows your card. press again for the next. then stop.', back: 'three seconds later it sends, and says SET.' },
      dark: { title: 'Go invisible', do: 'hold FACE for a second and a half.', back: 'it goes dark, with a low sound. you are NOT NOW.' },
      back: { title: 'Come back', do: 'hold SIDE.', back: 'it comes back on the card you had.' },
      meet: { title: 'Meeting someone', do: 'nothing to press yet.', back: 'when you both say yes, both wristbands show the same number and blink. any key answers the blink. find each other, then hold SIDE. it counts when you both have.' },
    },
    end: { title: "That's it", sub: 'how to use it is under your wristband, any time.' },
  },
  page: { title: 'Your wristband', sub: 'what you need tonight first; the rest folded below.', again: 'PRACTISE AGAIN', open: 'HOW TO USE IT', how: 'Your wristband, step by step', newTo: 'new to the wristband?' },
  start: [
    ['Turn it on', 'press POWER once. it lights and looks for Wi-Fi. charge it on any USB-C cable; it runs on the cable too.'],
    ['What it needs', 'a Wi-Fi it can reach on its own: 2.4 GHz, with a password or open, and no sign-in page. a phone hotspot works (set it to 2.4 GHz if the phone asks: hotspot → AP band). a school, hotel or café sign-in Wi-Fi does not.'],
    ['If it says NO WI-FI', 'it knows no network that is near. hold SIDE until it changes. it becomes a Wi-Fi of its own and shows a code, its name (OTB- and four letters) and its password in two halves of five.'],
    ['Join it from a phone', 'scan the code with the camera, or pick OTB-… in Wi-Fi settings and type the password from its face. its page opens by itself; if not, open 192.168.4.1. use a different phone from the hotspot, or turn the hotspot off first: most phones cannot be a hotspot and join another Wi-Fi at once.'],
    ['Pick the network', 'or type its name if it is not in the list (a hotspot that is off is not there), type its password, and press SAVE AND RESTART. it says SAVED and starts again. your phone goes back to its own Wi-Fi.'],
    ['Turn the hotspot back on', 'within about fifteen seconds it is on it and shows four letters: ready to pair.'],
    ['It remembers', 'it keeps the last three networks set on it, and the one it was built with, and joins the newest one it can hear. lent to a friend and set up on their hotspot, it still finds yours when it comes back. a fourth forgets the oldest.'],
    ['Leaving setup', 'press either button: nothing changes. ten minutes with nobody on its page leaves it too.'],
  ],
  pair: [
    ['Four letters', 'a wristband nobody has claimed shows four letters under a code. never I, L or O.'],
    ['Put them in', 'type them on the pair screen, or SCAN IT INSTEAD, or point the phone camera at its code.'],
    ['Check the number', 'it shows a two-digit number over ON YOUR PHONE?, and the phone asks if your wristband shows it. look at your own wrist, and press YES only if it does. it flashes white once: paired.'],
    ['Not yours?', 'NO, or no answer within a minute, and it shows new letters.'],
    ['A number you did not ask for', 'someone typed your letters. hold FACE for a second and a half on it: it is turned away and new letters come up.'],
  ],
  columns: ['FACE', 'FACE held', 'SIDE', 'SIDE held'],
  // The button table, cut by what is going on, so no group is long and none needs scrolling sideways.
  groups: [['card', 'Your card', true], ['meet', 'Meeting someone', true], ['ask', 'Asking, and being asked'], ['line', 'A line under your card'], ['setup', 'Setting up and pairing'], ['other', 'Off, and when something is wrong']],
  noKeys: 'nothing to press: do what it says',
  onlyUsual: 'nothing else here',
  usual: 'Almost everywhere: FACE wakes it, and FACE held is NOT NOW. Below is only what else the buttons do.',
  anyKey: 'any',
  screens: [
    { group: 'setup', face: ['NO WI-FI', 'HOLD SIDE: SET UP'], facePress: 'wakes it', faceHold: '', sidePress: '', sideHold: 'Wi-Fi setup' },
    { group: 'setup', face: ['OTB-', 'its setup code'], facePress: 'leaves setup, nothing changed', faceHold: 'the same', sidePress: 'the same', sideHold: 'the same' },
    { group: 'setup', face: ['SAVED', 'JOINING'], facePress: 'nothing: it starts again by itself', faceHold: '', sidePress: '', sideHold: '' },
    { group: 'setup', face: ['four letters', 'PAIR ON YOUR PHONE'], facePress: 'says PAIR ON YOUR PHONE', faceHold: '', sidePress: 'says PAIR ON YOUR PHONE', sideHold: '' },
    { group: 'setup', face: ['a number', 'ON YOUR PHONE?'], facePress: 'says PAIR ON YOUR PHONE', faceHold: 'turns the check away', sidePress: 'says PAIR ON YOUR PHONE', sideHold: '' },
    { group: 'setup', face: ['UNPAIR', 'SIDE: NEXT'], facePress: 'wakes it', faceHold: 'NOT NOW', sidePress: 'the first card again', sideHold: 'asks UNPAIR?' },
    { group: 'setup', face: ['UNPAIR?', 'HOLD SIDE: YES'], facePress: 'calls it off', faceHold: 'NOT NOW', sidePress: 'calls it off', sideHold: 'unpairs: new letters on the band, and your phone is told' },
    { group: 'card', face: ['READY', 'SIDE TO CHANGE'], facePress: 'wakes it for six seconds', faceHold: 'NOT NOW: dark at once', sidePress: 'shows your card; each press after steps HI, SONG, DANCE, GUESS, OFF, COMING, FINISH, GET HELP, UNPAIR (COMING only while you have someone to find, FINISH only while a meeting is yours to finish, GET HELP only where the venue has a team); three seconds after the last it sends', sideHold: 'as a press' },
    { group: 'card', face: ['your card', 'SIDE: NEXT'], facePress: 'wakes it', faceHold: 'NOT NOW', sidePress: 'the next card', sideHold: 'sends this one now' },
    { group: 'card', face: ['your card', 'SENDING'], facePress: '', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'card', face: ['SET', 'CHANGED', 'NOT SENT', 'ASKED', 'TOLD'], facePress: 'wakes it', faceHold: 'NOT NOW', sidePress: 'starts a new choice', sideHold: '' },
    { group: 'card', face: ['NOT NOW', 'SIDE TO CHANGE'], facePress: 'shows NOT NOW and its battery', faceHold: '', sidePress: 'shows the card it comes back on, then steps', sideHold: 'comes back, on the card you had' },
    { group: 'card', face: ['your score', 'RIGHT'], facePress: 'wakes it', faceHold: 'NOT NOW', sidePress: 'as on READY: shows your card, then steps', sideHold: '' },
    { group: 'card', face: ['your card', 'HOLD SIDE TO SHOW'], facePress: '', faceHold: '', sidePress: 'the next card', sideHold: 'comes back on this card' },
    { group: 'meet', face: ['a number', 'MEET'], facePress: 'stops the blinking, and nothing else', faceHold: 'NOT NOW', sidePress: 'stops the blinking, and nothing else', sideHold: '' },
    { group: 'meet', face: ['a number', 'HOLD SIDE: FOUND'], facePress: '', faceHold: 'NOT NOW', sidePress: 'opens the chooser', sideHold: 'we found each other' },
    { group: 'meet', face: ['a number', "THEY'RE COMING", "THEY'RE HERE"], facePress: 'stops the blinking, and nothing else', faceHold: 'NOT NOW', sidePress: 'opens the chooser', sideHold: 'we found each other' },
    { group: 'meet', face: ['a number', 'FOUND: WAITING'], facePress: '', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'meet', face: ['SOMEONE WAVED', 'HOLD SIDE: WAVE BACK', 'WAITING - HOLD SIDE'], facePress: '', faceHold: 'NOT NOW', sidePress: '', sideHold: 'waves back to the newest; so does raising your wrist and waving' },
    { group: 'meet', face: ['WAVE BACK', 'SENDING'], facePress: '', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'ask', face: ['COMING', 'COMING?', 'HERE', 'HERE?', 'HOLD SIDE: YES'], facePress: 'calls it off', faceHold: 'NOT NOW', sidePress: 'COMING, HERE: FINISH next. COMING?, HERE?: calls it off', sideHold: 'COMING: asks COMING? at once. COMING?: tells whoever you are meeting that you are on your way: SENDING, then TOLD. after that it is HERE, for when you are at the spot' },
    { group: 'ask', face: ['FINISH', 'FINISH?', 'HOLD SIDE: YES'], facePress: 'calls it off', faceHold: 'NOT NOW', sidePress: 'FINISH: GET HELP or UNPAIR next. FINISH?: calls it off', sideHold: 'FINISH: asks FINISH? at once. FINISH?: asks your match to finish the meeting: SENDING, then ASKED' },
    { group: 'ask', face: ['GET HELP', 'GET HELP?', 'HOLD SIDE: YES'], facePress: 'calls it off', faceHold: 'NOT NOW', sidePress: 'GET HELP: UNPAIR next. GET HELP?: calls it off', sideHold: 'GET HELP: asks GET HELP? at once. GET HELP?: asks the venue team to come to you: SENDING, then ASKED' },
    { group: 'ask', face: ['FINISH?', 'SIDE: YES FACE: NO'], facePress: 'wakes it', faceHold: 'not yet: your match is told, and it does not go NOT NOW', sidePress: 'only wakes it', sideHold: 'yes: the meeting is finished for you both' },
    { group: 'line', face: ['TEAM TOLD', 'HELP IS COMING', 'TEAM: SEE PHONE', 'FIND STAFF'], facePress: 'wakes it. you asked for help: the team knows, is on the way, or wrote to you. FIND STAFF: nobody on the team has the app open, so go to them', faceHold: 'NOT NOW. they still come', sidePress: '', sideHold: '' },
    { group: 'ask', face: ['YOU OK?', 'SIDE: YES FACE: NO'], facePress: 'wakes it. the friend you came with is asking', faceHold: 'no: they are told to come and find you, and which area you are in', sidePress: 'only wakes it', sideHold: 'yes: they are told all is good' },
    { group: 'line', face: ['FRIEND: YOU OK?', 'FRIEND: COME', 'FRIEND: WAIT', 'FRIEND: LEAVING', 'FRIEND: ALL GOOD', 'FRIEND: NO ANSWER'], facePress: 'wakes it. the friend you came with is asking, has answered, or has not answered you for five minutes: it is on your phone', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'line', face: ['LOW BATTERY'], facePress: 'wakes it. it may not last the night: ask for another where you got it', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'line', face: ['NOTICE: SEE PHONE', 'VENUE: SEE PHONE', 'HAND ME BACK', 'PAUSED', 'TIME TO GO'], facePress: 'wakes it. the venue told everyone something, wants its wristband back or paused the app, or it is the time you set to leave', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'line', face: ['MOVED: SEE PHONE', 'NEW PLAN? PHONE', 'JOIN? SEE PHONE'], facePress: 'wakes it. where or when you meet has changed, somebody asks to change it, or somebody asks to join: it is on your phone', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'line', face: ['THEY WROTE'], facePress: 'wakes it. they wrote where they are: read it on your phone', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'line', face: ["THEY CAN'T COME"], facePress: 'wakes it. they called the meeting off: nobody is waiting for you', faceHold: 'NOT NOW', sidePress: '', sideHold: '' },
    { group: 'other', face: ['NO SIGNAL', 'NO RELAY'], facePress: 'wakes it', faceHold: '', sidePress: '', sideHold: 'nothing: it is not the Wi-Fi. wait.' },
    { group: 'other', face: ['OPEN YOUR PHONE', 'OR SWITCH ME OFF'], facePress: '', faceHold: '', sidePress: '', sideHold: '' },
    { group: 'other', face: ['OPEN YOUR PHONE', 'TO COME BACK'], facePress: '', faceHold: '', sidePress: '', sideHold: '' },
    { group: 'other', face: ['KEEP HOLDING'], facePress: '', faceHold: 'a hold under way: at the end of the bar FACE alone goes NOT NOW, FACE and SIDE together turn it off. let go early and nothing happens', sidePress: '', sideHold: '' },
    { group: 'other', face: ['POWER OFF', 'POWER BUTTON: ON'], facePress: 'it is turning off', faceHold: '', sidePress: '', sideHold: '' },
    { group: 'other', face: ['UNPLUG', 'TO TURN IT OFF'], facePress: '', faceHold: 'on its cable it charges and stays on: unplug it, then hold FACE and SIDE again', sidePress: '', sideHold: '' },
    { group: 'other', face: ['MARKER', 'its area'], facePress: 'lights it. a marker is left in the room, not worn', faceHold: 'the same', sidePress: 'the same', sideHold: 'the same' },
  ],
  anyScreen: 'On any screen, FACE and SIDE held together for three seconds turns it off. POWER turns it on.',
  sounds: {
    tick: 'any key going down',
    double: 'a hold that sends: coming back, waving back, found, a finish',
    down: 'NOT NOW',
    up: 'SET, a YES, TEST THE LIGHT, ASKED, TOLD, a meeting finished',
    fall: 'CHANGED, a check that ended without YES, or not yet to your FINISH',
    low: 'NOT SENT',
    ask: 'the pairing check: the number to look for; or your match asks to finish',
    jingle: 'a meeting: the number blinks until a key answers',
    warn: 'orange: out of reach, battery at 15% and 5%, waiting after a restart, away, unpaired',
    hello: 'someone waved at you',
    found: 'you both found each other',
    calledit: 'you called the first song',
    waving: 'your raised wave: waving back from SOMEONE WAVED',
    clink: 'your two wristbands knocked together on the meeting number',
    right: "a LET'S GUESS answer you got right",
    wrong: "a LET'S GUESS answer you got wrong",
    news: 'the venue said something: a notice, or help on the way to you',
  },
  lights: {
    cards: { hi: 'your colour while SAY HI is armed', song: 'your colour while FIRST SONG? is armed', dance: "your colour while LET'S DANCE! is armed", guess: "your colour while LET'S GUESS! is armed" },
    rows: [
      ['half bright', 'battery at 15% or less'],
      ['white once', "paired, TEST THE LIGHT, or a wrong LET'S GUESS answer"],
      ['red three times', 'CHANGED: something moved first'],
      ['orange twice', 'NOT SENT: it could not reach ON THE BEAT'],
      ["LET'S GUESS's colour twice", "a LET'S GUESS answer you got right"],
      ['green twice', 'your match asks to finish, or a meeting finished'],
      ['white three times', 'the venue, its team or your friend said something: look at your phone'],
      ['dim and still', 'a quiet set: the venue asked, and your own settings come back after it'],
    ],
  },
  meeting: [
    'when you both say yes, both wristbands show the same number and blink.',
    'any key answers the blink.',
    'find each other at the spot your phone shows.',
    'hold SIDE once you have. it counts when you both have; until then yours says FOUND: WAITING.',
    'or knock your two wristbands together on the number: that counts as found for both of you.',
    'in a meeting of three or four, one hold counts for all of it; found plays once everyone has.',
    'a meeting number lasts fifteen minutes.',
  ],
  trouble: [
    ['NO WI-FI', 'it can hear none of the networks it knows.', 'turn your hotspot on and wait fifteen seconds. new place or new phone: hold SIDE and set it up.'],
    ['NO WI-FI right after you saved', 'the name or password was not right, or the network is 5 GHz.', 'hold SIDE and set it up again. type the name exactly. set the hotspot to 2.4 GHz.'],
    ['your hotspot is not in the setup list', 'it is off, or 5 GHz.', 'type its name instead. set it to 2.4 GHz.'],
    ['the setup page does not open', 'the phone left its Wi-Fi, or no page popped up.', 'join OTB-… again and open 192.168.4.1.'],
    ['the hotspot turned itself off during setup', 'the phone cannot be a hotspot and join another Wi-Fi at once.', 'set it up from another phone, then turn the hotspot on.'],
    ['NO SIGNAL or NO RELAY, orange', 'it is on Wi-Fi but cannot reach ON THE BEAT.', 'nothing: it catches up by itself. check the hotspot has data.'],
    ['OPEN YOUR PHONE / OR SWITCH ME OFF', 'the service restarted and waits for its owner.', 'open the app, or turn it off.'],
    ['OPEN YOUR PHONE / TO COME BACK', 'you are not in a room, or it was away a while.', 'open the app. PAIR AGAIN under your wristband if it asks.'],
    ['four letters on a wristband that was yours', 'it was unpaired, or set up again.', 'pair it again.'],
    ['it does not light', 'asleep, flat or off.', 'press FACE. charge it. press POWER. TEST THE LIGHT under your wristband finds it.'],
    ['half bright', 'battery at 15% or less.', 'charge it.'],
    ['a number you did not ask for', 'someone typed your letters.', 'hold FACE for a second and a half on it.'],
  ],
};
