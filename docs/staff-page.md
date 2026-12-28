# The staff page

Every report reaches the venue's own team at `/staff`
(https://onthebeat.lewisdong.com/staff), within a second
(`docs/superpowers/specs/2026-09-28-staff-reports-design.md`).

- **Only where there is a team.** Each view tells the phone whether its
  venue has a staff page (`team`). Where it has none (a venue without a
  `STAFF_CODES` entry, or one somebody typed), REPORT does not pretend.
  It says nobody at this venue reads reports tonight, to find staff or
  security in person, and that blocking still works, and it sends nothing.
  Until 5 Oct 2026 every phone said *the venue team has it* at every
  venue. Anyone who tries a sign-in could already learn which venues have
  a staff page (`docs/not-done.md`), so this tells nobody anything new.

- **Signing in.** Each venue has one passcode, shared by its team. The relay
  keeps only an entry made from it, scrypt with a salt of its own, in
  `STAFF_CODES`: a JSON object of venue id to entry. No passcode is in the
  repository, the shows, a log or the image. A venue with no entry has no
  staff page. A right passcode gives the tab a token until 06:00 at the
  venue, kept in that tab only, or on the device once its notifications are
  on (below), so a reconnect signs in again by itself. At 06:00 the page is
  signed out and asks for the passcode again. A token belongs to the
  passcode entry it was made under: change the venue's entry and every
  sign-in made under the old one ends at the restart that follows.
- **What staff see.** Each report's time; who it is about, as a staff-only tag
  such as `P-4F2A`, the same all night at that venue and nothing like the
  handles phones are shown, with how many times and by how many different
  people that person was reported tonight, or *Something else*; that
  person's band then and now, or that they left; the reporter's band then;
  and the reporter's own few words, if any. Never a name, a contact, a
  photo, a handle, or who reported. Open reports come first; *HANDLED* dims
  one on every screen at the venue, and *REOPEN* brings it back. After more than a minute it
  comes back as nobody's: it calls again until somebody answers.
- **A new report** flashes the top of the page, counts in the tab's title,
  `(2) Staff · Suncorp Stadium, Brisbane · BRUNO MARS`, and plays two short
  notes once a tap on the page has let it make sound.
- **Notifications, with the page closed or the phone asleep**
  (`docs/superpowers/specs/2026-09-29-staff-push-design.md`). *NOTIFY THIS
  DEVICE* under the header turns them on. A notification says *New report ·
  Suncorp Stadium, Brisbane* and *2 open — tap to see them*, never who, where
  or what was said, and a tap on it opens the list. On Android it works in
  Chrome as it is; on an iPhone (iOS 16.4 or later), add the page to the
  Home Screen first (Share, then Add to Home Screen) and turn them on from
  there. A device with notifications on keeps its sign-in until 06:00, so
  the tap finds it signed in, and each sign-in after that turns them on
  again by itself. SIGN OUT reaches the relay: that sign-in, and its
  notifications, end on every tab that shared it.
- **Nobody took it.** An ask for help, or a report that cannot wait, is sounded
  and notified again every two minutes, three times at most, until somebody
  takes it, answers it or marks it handled.
- **Asked without it showing.** Some asks say so in red. Whoever asked does not
  want the people near them to know: walk over as if by chance and do not say
  that they asked. Their phone says only *Question sent*, then *Question seen*
  once you tap ON THE WAY, and never buzzes for it.
- **Somebody needs help.** GET HELP on a phone, or `GET HELP?` held on a
  wristband, puts a card above everything else on the page, with the area
  the person is in now and never their name. *ON THE WAY* tells them so on
  their phone and wristband. If nobody presses that or *I'VE GOT THIS*
  within two minutes the page sounds and the devices are notified again,
  three times at most, and after three minutes the phone tells its person to
  go to a member of staff. Each of the team says *ON THE WAY* for themselves, and the card names who is going and since when: a
  second person sees *I'M GOING TOO*. Whoever asked is told that nobody is coming only when the last of them takes it back, which
  asks once first. *NOBODY IS GOING* is for a colleague who said it and did not go. After five minutes with nothing handled the
  card says to make sure that somebody got there, and every device sounds and is notified once more. Cards that have just moved take no tap for a moment, so that one meant for one
  person does not land on another. They can press *I'M OK NOW* themselves. The team
  can write back, with a ready line or its own: only that person's phone
  shows it, and their wristband says `TEAM: SEE PHONE`.
- **Three tabs.** *REPORTS*, *THE SHOW* (notices, times, the opener) and *THE
  ROOM* (numbers, a quiet set, cards, meeting spots, wristbands). Somebody
  asking for help stands above all three.
- **What it is about, who has it, and notes.** A report can carry one of a
  few kinds, and urgent ones come first. *I'VE GOT THIS* puts a name on it
  for the team (kept on that device until its sign-in ends; if two tap it at once the first has it, and taking it over from
  somebody asks first), and *ADD A NOTE*
  leaves the team a line. Neither reaches a phone.
- **The team board.** Up to thirty short lines for the rest of the team, tied
  to no report, each with a time and the name its writer goes by. *DONE* takes
  one off. No phone is ever sent it, and it goes with the night.
- **Other devices.** The page says how many devices are signed in tonight.
  *SIGN OUT THE OTHERS* ends every sign-in but this one, with its alerts: for a
  lost phone, or a shift that has gone home. Whoever has the passcode can sign
  in again; if the passcode itself is out, change it.
- **Sheets to print.** Two pages of A4, in English and Chinese: one for the
  doors, and one for the inside of a toilet door, whose code opens the app at
  asking the team to come. Print the second only if somebody watches this page
  all night.
- **Before doors.** A short list at the top says what is ready: notifications,
  the alert tried, the times, the *Good to know* lines, a step-free spot, the
  markers. The page works it out by itself.
- **By area.** With more than three reports, the list can be narrowed to one
  area of the room, each with how many came from it: a bar with four in an hour
  is worth a walk.
- **Not connected.** After five seconds out of reach, or at once when a tap
  cannot be sent, a red band on top of the page says since when, that reports
  are not coming in and that nothing tapped is sent. After twenty it sounds once.
- **Who has read it.** Under an important notice stands how many phones have
  put it away, and how many are here: numbers only, and under five it says so
  and no more. A phone that is locked or elsewhere has not read it, so the
  number says how much an announcement is still needed.
- **Pause the app.** For an emergency, or a show that has stopped, on *THE
  SHOW*. Every phone says the app is paused and not to go to a meeting spot,
  wristbands go to `PAUSED`, nobody is on a list and no new meeting begins.
  GET HELP, reports, blocking and the friend somebody came with still work.
  *LET IT GO ON* brings everybody back to the card they were on. Send an
  important notice with it: the pause itself does not say why.
- **Where things stand.** Everything the team has set that is still in force, in
  one list above the tabs, for whoever comes on shift. It is not there when
  nothing is.
- **Handed in tonight.** Lost things the team is holding, up to twenty. Guests
  see the list under *Good to know*. Write what it is and nothing that only its
  owner would know.
- **How long the wait is.** One tap for the bar, the toilets, the merch and the
  cloakroom. Guests see it under *Good to know* and on the poster, with the time
  it was said, for 30 minutes.
- **Practise.** Two made-up asks to answer one step at a time, for somebody new
  to the page. It is all on that screen: nothing is sent.
- **Cards for later.** Under *Tonight's cards*, up to four times at which cards
  close or open by themselves, such as LET'S DANCE! when the headline starts.
- **Urgent only.** A device can sound and be notified for asks for help and the
  urgent kinds alone, such as one behind a busy bar. If every device with
  notifications says so, they are all still notified of every report.
- **Show a guest.** A line on the whole screen, in the language the guest reads,
  for someone who cannot hear you. It can be said aloud too, where the device
  has a voice for that language. Nothing is sent.
- **What the team did tonight.** *THE ROOM* ends with every change made from the
  page, on any device, and when: notices, times, cards, spots, a quiet set,
  somebody taken off the app. It names nobody and goes at 06:00.
- **A quiz of your own.** Where the show came with no questions, *THE SHOW* has
  a place to write them: three or more, each with four options and the right
  one marked. LET'S GUESS opens as soon as they are on the phones, and they go
  at 06:00. Changing them starts everybody again. Write only what you are sure
  of.
- **Questions.** *Ask the venue team*, in the phone's menu, sends a question or
  something lost. It sits below the reports as *Someone asks*, with ready
  answers; the answer is on their phone at once.
- **Writing back.** *WRITE BACK* on any open report sends a line to whoever made
  it. They stay unnamed. They can add to a report up to three times, which
  opens it again if it was handled.
- **Trying the alert.** *TRY THE ALERT* makes every staff page open at the venue
  flash and sound, and sends a test notification to the devices that turned them
  on. No report is made. For before doors.
- **Taking somebody off the app.** On a report about a person, *TAKE OFF THE
  APP* hides them for tonight and stops them showing a card. Their phone
  says the venue's team did it, not who reported, and it can be undone.
- **Taking down what somebody posted.** *TAKE DOWN THEIR POSTS*, on a report
  about a person, removes their track, clip or photo, dances they sent, words
  on how to spot them and notes. They stay in, are told the team did it and not who
  reported, and may post again.
- **Good to know.** One short line each for water, toilets, step-free ways, a
  quieter spot, first aid, lost and found and getting home. They wait on
  every phone for whoever looks, and call nobody. Lines, step-free spots and a
  seated show can also come with the shows file (`docs/show-night.md`).
- **A quiet set.** For 30, 60 or 90 minutes no phone at the venue buzzes and
  every wristband is dim, steady and silent. An answer to an ask for help
  still gets through. It ends by itself or with *END IT NOW*, and everyone's
  own settings come back.
- **A quiet set for later.** One can be planned for a time tonight, and starts by
  itself.
- **A seated show.** While it is on, two people who match are told to meet at
  the break or after the show, by tonight's times, and not in the middle of a
  song. With no times given it changes nothing.
- **Meeting spots.** *CLOSE* takes a spot out for tonight, and anyone on their
  way there is sent to an open one. *STEP-FREE* marks a spot for guests who
  have asked, in their settings, to meet only at those; *QUIETER* and *STAFF
  CAN SEE IT* mark one for guests who would rather meet there. Mark the last
  only where somebody from the team really stands. The last open spot cannot
  be closed.
- **Wristbands back.** *ASK FOR THEM BACK* puts `HAND ME BACK` on every
  wristband being worn at the venue and a line on its person's phone, until
  that wristband is unpaired or the team stops asking.
- **Finding a report.** With more than three, *TO DO*, *MINE* and *ALL ABOUT
  THEM* narrow the list.
- **Notices for later, and tonight in numbers.** A notice can be written now
  for a time tonight. The numbers are counts of people, with any under five
  not given.
- **A notice in Chinese too.** A typed notice can carry its own Chinese, which
  phones reading Chinese show. The ready lines are in both already.
- **In Chinese** with the 简体 and 繁體 buttons, like the poster:
  `/poster/<venue>?lang=zh`, `?lang=hant`, or `?lang=both` for each language in turn.
- **Reports last the night.** A venue with a staff page keeps tonight's
  reports even once everyone has left, so a team that signs in later still
  sees them; at 06:00 they go. A restart or a deploy keeps them, and keeps
  every staff page signed in, unless its venue's passcode entry changed: the
  page signs back in with its token.
- **Telling everyone here.** *SEND TO EVERY PHONE* puts one line, at most
  140 characters, on every phone at the venue: a toast and a buzz, a
  `FROM THE VENUE` banner on the cards screen until that person puts it away,
  and a line on their Tonight. Only the latest stands; *TAKE DOWN* removes it.
  A new one goes at most every 20 seconds per venue, since each one reaches
  every phone there, and the page says how long to wait.
- **An important notice.** With *Important* ticked, a notice fills every phone's
  screen until it is read, gets through a quiet set, NOT NOW and hushed
  phones, does not wait for the last one, and holds back planned notices while
  it is up. Wristbands say `VENUE: SEE PHONE`. It is for safety, beside an
  announcement and never instead of one.
- **Moving the times.** *Show times* holds the night's five times. A row's
  −5 and +5 move it and every time after it, as a late start does; a time can
  also be typed. Nothing goes until *SAVE TIMES*, and the relay takes only five
  clock times in the night's order. Every phone's phase bar and countdown
  follow at once, with a toast saying what moved, and the venue list shows the
  moved times to anyone choosing a show. *BACK AS LISTED* undoes it. When
  two staff screens are open and one saves while the other is part way
  through a change, the other keeps its change and says so: *SAVE TIMES*
  puts it instead, *UNDO* shows what was saved.
- **Putting the first song's spelling right.** Naming the same song again,
  spelled better (`desire lines`, then `Desire Lines`), changes the words
  everywhere but not when it was named: no phone is told twice, Tonight's
  line is corrected in place, and no wristband plays it again. Another song
  is a new naming. Each panel also says aloud, for a screen reader, what
  the relay took.
- **Closing a card for tonight.** *Tonight's cards* lists the cards, each
  open or closed. *CLOSE* asks once, since whoever is showing that card goes
  off; the last open card cannot be closed, and *OPEN* puts one back. Phones
  lay out only the open cards, and a phone whose card closed says so: "The
  venue closed LET'S DANCE for tonight." A closed card cannot be armed from
  a phone or a wristband, lists nobody, and takes no wave, like or dance
  back; with LET'S DANCE! closed nothing goes on the floor. The wristband's
  show names the closed cards (`closed: "song,dance"`, only when there are
  some), and SIDE steps over them, out of NOT NOW too. A band flashed before
  that knew the field skips it, still steps through every card, and shows
  NOT SENT on a closed one, as it does for any refusal.
- **What staff say lasts the night.** The first song, a notice, moved
  times and closed cards stay with nobody in the venue yet, so times moved
  before doors are there when they open; a restart keeps them; 06:00 takes
  all of them back. A
  staff screen signed out at 06:00 cannot say anything more, even in the
  moment before its socket closes.

To give a venue its page, make its line and set it on the relay:

```
npm run staff-code
```

It asks for the venue's show id and a passcode of at least twelve
characters, twice, or Enter for one made for you: three groups of four
letters and digits, such as `k7m2-q9xr-4twd`, shown once in that terminal
and kept nowhere. It never shows a passcode you type, and prints one line
such as `"suncorp-stadium-bruno-mars": "scrypt$16384$8$1$…"`. Put every venue's line
between braces, separated by commas, in a file outside the repository, with
nothing else in it: `{"suncorp-stadium-bruno-mars": "scrypt$…"}`. Then, in PowerShell:

```
Get-Content staff-codes.json | npx wrangler@4 secret put STAFF_CODES -c cloudflare/wrangler.jsonc
```

(in a Unix shell, `npx wrangler@4 secret put STAFF_CODES -c cloudflare/wrangler.jsonc < staff-codes.json`;
with no file given it asks for the value.) This ships a new version of the relay by
itself, which restarts it, so do it between nights. `npx wrangler@4 secret list -c
cloudflare/wrangler.jsonc` shows that the secret is there, never what it holds, so
it cannot be read back: keep every venue's line where you keep passwords, or make
them all again next time. The secret is replaced whole: a venue left out loses its
page.

On a relay of your own it is the environment variable `STAFF_CODES`, and on
Fly.io `flyctl secrets set`.

Either way, delete the file. A mistake in `STAFF_CODES` stops the relay starting,
with the venue named and the entry never printed. Locally, in PowerShell,
`$env:STAFF_CODES = Get-Content staff-codes.json; npm start` (in a Unix shell, `STAFF_CODES="$(cat staff-codes.json)" npm start`); under `npm run dev` the page is
`http://localhost:5178/staff.html`.

**To sign everyone out at a venue**, or to close a passcode that has
leaked, make its line again (with the same passcode if it is to stay: the
salt is new, so the entry is), and set `STAFF_CODES` as above. The relay
restarts, and every sign-in made under the
old entry ends with it: the page asks for the passcode again, and the
notifications those sign-ins held stop. The log says how many, and no venue.
