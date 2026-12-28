# How it works

## The four promises, and where each one is kept

Everything a phone is shown comes out of `viewFor()` in `relay/room.js`. That
function is the product's promises as code, and `tests/room.test.js` holds
each one.

1. **Nobody sees where you are.** A person carries a band (`in this room`,
   `near the bar`, `by the stage`, `somewhere out the back`) and nothing
   finer. There is no position anywhere in the system to leak. On phones
   alone, everyone is `in this room`: a web page cannot tell where in a venue
   a phone is, and it does not guess. Only a marker the venue puts up, heard
   clearly by a person's own wristband, names a finer band (*Markers*, in
   `docs/wristband.md`). What wristbands hear of each other only takes people off SAY HI's
   list (*Who is near*, in `docs/wristband.md`), and no phone or wristband is ever told how
   near anyone is.
2. **No name and no photo until you both say yes.** Before a mutual yes a
   person is a handle, a band and at most a track. Handles are per viewer
   (the same person has a different handle on every phone), so two phones
   cannot compare notes about who is who.
3. **One tap makes you invisible.** NOT NOW takes you off every list and
   shows you nobody's. It is kept on the phone, so a reload or a flat signal
   does not turn you back on; only TURN BACK ON (or arming a card) does.
4. **If someone declines, you never see each other again tonight.** The
   decline is Block, and "Not this one" on a match is a decline, which asks
   *Block them for tonight?* first, since it cannot be taken back. It is
   silent, both ways, and it outlives leaving the room, so a phone that slept
   in a pocket for ten minutes does not come back unblocked.

What each kind of yes shows the other side before it is returned:

| | seen by the other person? |
|---|---|
| a wave (SAY HI) | yes: a blue dot on a row that is still only a band, so they can wave back; and on their wristband, a short call and a count of who waits, never who |
| a like (FIRST SONG?) | never: it was for an answer, not a face |
| a dance back (LET'S DANCE!) | yes: the clip or photo goes straight to them, with no name on it |
| a team-up (LET'S GUESS!) | never: like a like, it shows only on your own list, as ASKED; they see your score, never your answers, and learn you asked only if they team up back |

None of them is ever reported as declined. A yes that is not returned just
never becomes a match. A wave or an ask can be taken back until it is
answered. A wave can also be made quietly: the other person is told nothing
unless they wave too, and then it is a match. A meeting can be moved to another time or place if everyone in it
agrees, and until both have found each other either can say *Can't make it*:
it ends at once and the other is told.

*TELL ME WHEN SOMEONE IS*, on an empty list, says once when the first person
is on it, by notification too if the phone is asleep. The relay forgets it when
the person leaves.

*Hide which area I'm in* makes every guest see *in this room* for you. Staff
still see the area with an ask for help, and a friend with *Come and find me*.
It is in the night's file, so a restart does not show the area for the seconds
before the phone is back.

*Languages you speak or sign* go to the people you match with, until that
meeting is finished. *Say it on the screen* holds up its ready lines in the
language the other person reads, and says them aloud only in a voice stored on
the phone.

A block can be taken back by the one who made it, from *What you told the
team* in the menu. The phone keeps that list, without names. The other person
is told of neither, and a block of their own still stands.

A report about somebody in a meeting can carry the last five messages they
wrote to the person reporting, if that person taps for it. Otherwise staff
never see what people write to each other.

A phone takes up to six seconds to notice that its line is dead. What was tapped
in those seconds is sent again when it is back, and done once (`once` in
`app/lib/net.js` and `relay/server.js`). After a long gap it says who it is,
then what waited, at a pace the relay takes.

After one visit the app opens with no signal: its worker (`app/public/sw.js`)
keeps the page with every file it names. On a network that does not answer in
four seconds the kept page opens, and the new one is kept for next time.

*GET HELP* is said to have been sent only once the relay shows it back. Until
then the phone says the team does not know, and where to go instead, and says
it again by itself (`app/lib/help.js`). After ten minutes out of reach it asks
the person first. A full room lets in twenty more people who need the venue's
team (`HELP_ROOM`), such as whoever scanned the sheet on a toilet door.
*I'M OK NOW* says which ask it is for. Tapped with no signal it is kept, over a page
loaded again too, and sent when there is one: the ask does not come back with it, and
one made since, from the wristband for example, stays open (`tests/help.test.js`).

*Meet between the sets*, in *How I like to meet*, puts a match made during a set at the
break or after the show, as a seated night does for everybody. It holds if
either of the two asked. The other sees the time, and can ask for another.

*ON MY WAY* tells the others in a meeting, once, while they are still looking
for each other; it goes when the time or place changes.

*What others see of you*, in the menu, draws your own row as a stranger's phone
has it now. A meeting's number is up for fifteen minutes; if they have not
found each other by then, either can bring it back, twice a meeting
(`AGAIN_MAX`), at the same spot. *Say it on the screen* fills the phone with a
few words to hold up, and sends nothing.

Counts of people follow one rule: a number under five is not shown, to a
guest (how busy a card is, the most wanted tracks) or to staff (*Tonight in
numbers*), so a count never points at somebody.

Two things are kept that a guest has to ask for. Two people who came together
can link their phones (`relay/room.js` `duos`): each stops seeing the other
on lists, others see that a row is two people, and a match with one names
both. They can ask each other *You ok?* or say *Come and find me*, which
tells the friend, and nobody else, which area they are in. And a phone can ask to be told while it is asleep, below.


## How it is built

- **`relay/`**: one Node process: the pages, and one room per venue over a
  WebSocket at `/api/ws`. One process on purpose: a host that scales out can
  put two phones at the same gig into two different rooms that share a name.
  The night is held in memory and, with `NIGHT_FILE` set, written
  to that file (on Cloudflare, to the object's own storage) so a restart carries it on (*Always on*, in `docs/running.md`). Without it,
  stop the relay and the night is gone.
  - After a change the relay pushes each phone its own `viewFor()`, at
    most every 100 ms a room, so a burst of changes is one push. A room
    whose pushes cost more waits four times what they cost (never past 2 s),
    so pushing takes a quarter of the relay's time at most.
  - What each wristband heard of the others and of the markers is kept
    30 s, in memory, and never leaves the relay. Every five seconds each
    room works out who is near whom and who is in which area, and pushes
    only the views that changed.
  - A phone is sent what changed, not its whole view again
    (`relay/parts.js`): a whole view when it joins, then the fields and list
    rows that differ. A page loaded before this still gets whole views.
  - A phone nobody is looking at says so, and is caught up every four seconds
    at most (`POCKET_MS`), at once when it is looked at again, and at once
    while a pairing waits for its YES. Its person's wristband is not slowed.
  - With *Save data* on, a clip on the floor loads only when it is tapped.
  - A list is at most forty rows a phone (`LIST_MAX`). Which forty is each
    phone's own turn through the room, anyone a yes went to or came from is
    always among them, and SHOW OTHERS turns to the next.
  - A room takes 400 people (`PEOPLE_MAX` in the environment changes it).
    One more waits at the door: the phone says the room is full and asks
    again by itself every 15 to 30 s. Whoever is in stays in, and someone
    who was in earlier tonight can still come back a quarter past that
    number.
  - After a restart every phone and band comes back at its own moment (half to
    one and a half times the wait, and a pocketed phone up to five seconds
    later), so they do not all arrive in one instant.
  - A dropped socket is not leaving: a person stays in the room for two
    minutes, so a locked screen does not cost them their place, and for
    twenty if they asked to be told while their phone sleeps.
  - `relay/calls.js` decides what is worth waking a sleeping phone for: a
    match, a meeting now due, an ask, a wave, a word from the venue, or the
    team being on its way. It is off until its person turns it on, for one
    night. The push carries one word and a language, never a name, an area
    or a card, and none goes while the app is on their screen or a live
    wristband is on their wrist. In NOT NOW only the team's answer goes. The
    browser's subscription is kept with the night, in the night file too, and
    goes when they leave or at 06:00. The push itself passes through the
    browser maker's service, sealed for that one phone.
  - Clips are kept in memory, one on the floor per person, for an hour.
    The canvas says "it loops on the floor for an hour", and it does. Every
    room's clips together stay under 40 MB, about a hundred floor clips of
    five seconds, which is what a machine with 207 MB leaves room for
    (`docs/not-done.md`, first bullet), and under 20 MB on Cloudflare: past that the oldest go first, in
    whichever room they are. A posed photo is kept the same way: a JPEG of
    at most 300 KB, in the same one place per person.
    Each is served only to someone whose own view shows it (`docs/abuse-resistance.md`).
  - Reports go to the venue's own staff page, `/staff`, live, and to its
    staff devices' notifications (`docs/staff-page.md`). The log says only
    that one came.
  - `relay/push.js` is Web Push on `node:crypto` alone: the relay's own
    keys, kept in `PUSH_KEYS_FILE`; each payload sealed for one device
    (RFC 8291); and requests only to the push services' own hosts.
  - `relay/shows.json` is tonight's shows: times, quiet corners to meet at,
    and the set list. A show may carry `quiz`, one to twenty questions for
    LET'S GUESS! (`relay/quiz.js`); each person is asked five of them, drawn
    for that person, with the options in their own order (a quiz of five or
    fewer is asked whole, still shuffled). The relay keeps the answers, and the
    venue list phones are given carries no quiz. A venue with no quiz has
    LET'S GUESS! closed all night: the phone still shows the card, greyed
    (`resting` in the view), and a tap says there is no quiz here tonight.
    It never arms, and the wristband steps over it. A listed show with no
    times yet gets none made up: the phone says "no times yet". A venue nobody listed still gets a room, named by what
    was typed, with case, accents, punctuation, `&` for `and` and a leading
    `the` let go (`app/lib/typed.js`), so "the Fortitude Music Hall" and
    "Fortitude Music Hall!" are one room and not two. The people in such a
    room can say what it is: the venue's name, the act and the times, first
    in wins, and two people saying a field is wrong clear it (two on the
    venue take it off every list). A made room is listed after the shows
    for the rest of the night, three a network and two hundred a relay, and
    goes at 06:00. A phone lists tonight's rooms nearest first, working out
    the distance itself. Its own place never leaves it except rounded to
    about 100 m, as the place of a room it makes, and it asks "Wrong
    place?" when the room it is in is more than 500 m away
    (`app/lib/where.js`, `docs/superpowers/specs/2026-10-13-venue-cards-design.md`).
    A show may give its venue's `lat` and `lon`. On a machine of your own `SHOWS` names a file to use instead (fly.toml sets
    `/data/shows.json`, on the volume), read at start, so the shows change
    with a restart and not a deploy (`docs/running.md`). A file that is
    missing or bad leaves this list, and the log says which; a bad entry is
    dropped and named, and never leaves the relay with no shows.
  - `relay/cards.js` is the cards, in order: each one's id, short name,
    hue, band words and screens. What the relay lets a person arm, the
    phone's carousel, hues and routes, and the wristband's words, colours
    and SIDE order all come from it; `firmware/src/band_logic.h` `CARDS` is
    the firmware's copy. What a card does once armed (a wave, a like, a
    dance back) is its play in `relay/room.js`: who may be sent its yes,
    what the room keeps of one, and the list a phone sees. A yes each way
    is a match, and a block takes every card's yes away, through the one
    table. A meeting can grow to `GROUP_MAX` (four): when someone already
    in a meeting on a card says yes both ways with a newcomer on that card,
    everyone else in it is asked (`joinAsks`, answered with `admit`), and
    only when all of them say yes does the newcomer meet each of them under
    the meeting's own number and spot. One no, or ten minutes with no answer
    (`JOIN_MS`), keeps them out, and they are not told who. A meeting stays
    pairs underneath, sharing a `group` id, so keeping a contact, found and
    the wristband work between two people as before. In a meeting of three
    or four, LET'S FINISH takes only you out, and the rest go on. One FOUND
    (side hold or phone) counts for every pair you are in, and the band
    plays found only once everyone in the meeting has said it; a newcomer
    who takes back their yes before everyone answers ends the ask. Between
    MEET and FOUND the people in a meeting can send each other notes about
    where they are (`note`, `view.talk`): a ready line or their own words,
    up to `NOTE_MAX` (60) characters, one every 1.5 s and 20 each, printable
    text only. Only the meeting sees them, they close once everyone has
    found everyone, and they live in memory alone, never in the night file
    (`tests/talk.test.js`). `tests/cards.test.js` and `tests/firmware.test.js` hold
    everything to it, so a card added there is either complete or red:
    words idle and armed, an icon in the subset font, `--id` and `--id-g`
    in the stylesheet, its screens, its play and its own list, and the same
    table in the firmware.
- **`app/`**: React, built by Vite into `dist/`, installable as a PWA.
  - `lib/net.js`: on every join the phone says again what it is (name, armed
    card, NOT NOW, pick), because the relay may have restarted without its
    night.
    When nothing has come for two seconds, or something it sent is not known
    to have arrived, it asks; six seconds of silence is a dead socket, since a
    socket can die without ever closing. Actions taken with no signal
    are queued: "Saved. It'll sync when you're out."
  - `lib/store.js`: the phone keeps its own record of the night in
    `localStorage` (where it was, what it did, who it met) and, for good,
    any contact both sides kept. A night gets its own random id, so a person
    is not the same stranger to the relay two nights running.
  - `i18n/`: the app in English and Chinese. English is the source and stays
    in the code; each line is looked up in `i18n/zh.js` as it is drawn, so a
    line with no Chinese shows in English. A phone set to Chinese gets
    Chinese, and *Settings* changes it. What people and the venue type is
    never translated, and the wristband speaks English.
    Traditional Chinese is made from the same file by a table (`i18n/hant.js`);
    `node scripts/hant-check.mjs` lists characters the table lacks.
  - `lib/looks.js`: *Settings*, kept on the phone: language, text size,
    contrast, less movement, the cards as a list, the phone's buzz and a flash
    with it, reminders, a check-in after meeting someone, and hush while the
    headline plays.
  - `screens/About.jsx`: two pages of the menu. *About me* is one form: how
    they spot you, your pronouns, your languages and what helps you; the same
    form is on a meeting. *How I like to meet* has five switches (just two,
    between sets, where staff can see, quieter, step-free). Both are told to
    the relay: the form is shown to matches only, the switches to nobody.
  - `lib/checkin.js` and `lib/nudge.js` are the phone's own clock: *All
    good?* fifteen minutes after two people found each other, a reminder when
    a later meeting is due, at the break and before the headline. The relay
    hears nothing of them.
  - `lib/nightcard.js` draws the night as a picture on the phone: the act,
    the venue, the date and counts. Nobody they met is on it.
  - `lib/phase.js`: DOORS · SUPPORT · BREAK · HEADLINE · AFTER, from the show's
    own times and the phone's clock. A time before six in the morning belongs
    to the night before.
  - `staff.html` and `staff/`: the staff page, a second page of the same
    build, served at `/staff`. It shares nothing with the app.
    `public/staff-sw.js`, its own service worker, only shows its
    notifications and opens the page from one; `public/staff.webmanifest`
    lets an iPhone add it to the Home Screen.
  - `poster.html` and `poster/`: the poster, a third page of the same build,
    served at `/poster/<venue>` (`/poster` alone lists tonight's venues). It
    asks `/api/poster?v=<venue>` every 20 s for the venue, its times, the
    cards open tonight, how many people play there (never a number under
    five), and nothing a person typed. Never the quiz. Its code is this site's own address. It is on the relay's
    origin on purpose: on another host the relay would have to accept it and
    the app's policy allow it. Fitted to one 1440×900 screen with nothing to
    scroll, and to a phone.
  - `public/sw.js`: keeps the shell so the app opens in a venue with no
    signal. It never keeps the socket, the shows, the clips, the staff page
    or the poster.
  - `fonts/`: Chewy and the icon font, files of the page's own (licences in
    `fonts/LICENSE.md`). Nothing is asked of Google, on a first visit or ever:
    a venue's network is the one thing nobody controls, and an icon is a word
    until its font is in. The icon font is cut to the icons the code draws,
    33 of them in 5.8 KB where the whole set was 324 KB. `npm run fonts`
    (`scripts/fonts.mjs`) fetches both again from Google Fonts after an icon is
    added, and `tests/fonts.test.js` fails the suite on an icon drawn that the
    font lacks, on a form of icon the scan cannot read, and on a font file that
    is not the one `fonts/fonts.json` lists. The build never inlines a font
    (`vite.config.js`: a `data:` URL is refused under `font-src 'self'`, and a
    subset of a handful of icons would be small enough to be inlined), which a
    test proves by building a tiny one with the real config.
- **`firmware/`**: the wristband itself, an M5StickC Plus or a StickS3 on a
  strap, built with PlatformIO. See *The wristband's firmware* in `docs/wristband.md`.
