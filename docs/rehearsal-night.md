# Rehearsal night: the run-sheet

Everything in *What is not done* (docs/not-done.md) that is waiting on a person: a
hand on a button, an ear, an eye, a phone that is not Chrome's fake camera, a
room that is not a desk. This sheet puts those checks in the order they happen
on the day, with what to do, what counts as a pass, and where the answer is
written. `docs/show-night.md` is the runbook for a real show (the carry list,
the health checks, what a restart costs). This sheet is the one-off that comes
before the first of those.

**Who and what.** One of us and at least two helpers; phones of both kinds, an
iPhone and an Android, because most steps differ between them; the four real
bands (all StickC Plus: the StickS3 left the kit on 6 Oct 2026) with their
cables and a wall charger; the laptop with this repository. Four bands is
still a limit. A marker is a band told `marker bar`, so a band on the wall
is one fewer on a wrist, and step 16 cannot be settled with four at all.

**How a step ends.**
- *Pass*: replace the "not yet" claim in the bullet in docs/not-done.md named under *Then*
  with the date and what was seen, in the bullet's own style: numbers, not
  adjectives.
- *Fail*: write down exactly what happened (the console line, the face, the
  number, which phone) before touching anything. Fix it, then repeat the step.
- *Not tried*: leave the bullet as it is. A step that did not happen that night
  stays owed; it is not dropped without saying so.

Step 4 is the only deploy here, and it is our call, between nights.

## Before the day

### 1. Preflight the relay

`npm run preflight` is read-only and takes about two seconds. It opens the app and
`/staff`, reads the show list, joins a throwaway venue and leaves it, tries a
socket from another site's page, and reads the certificate the way a
wristband does. `npm run preflight -- http://localhost:8790` checks another
relay; `-- --json` prints the result alone.

- **Passes when** it says `READY`. Notes are not failures: until step 3's
  switch is turned it notes that the app is under its framing rule only, and
  it notes a show list that is not the one in this checkout.
- A fail names what to look at first. A certificate no band trusts means the
  bands need a reflash (`firmware/src/relay_roots.h` holds the roots).
- It cannot see the day's use, a band, or a staff phone; it prints those
  as the part that is still a person's.
- **Then** run it again from the venue's network (step 5) and once more just
  before doors.

### 2. The StickS3 and the relay's Origin check (dropped)

The StickS3 left the kit on 6 Oct 2026, so this step has nothing left to
check: all four StickC Plus bands have been on the live relay since the
Origin check came in on 29 Sep 2026.

### 3. The phone app's policy, on an iPhone

The app's Content-Security-Policy is on main and proven in headless Chrome and
headless WebKit, but the live app still runs under the framing rule alone, and
`cloudflare/wrangler.jsonc` holds it there (`"APP_CSP": "framing-only"`), so a deploy does not
wait on this try; the try is what turns the policy on. The open question is
how Safari on a real iPhone reads `connect-src 'self' ws: wss:`. That can be
tried without a deploy: `npm start` serves the policy already (a relay with
no `APP_CSP` serves it in full), and `npm run tunnel` gives the iPhone an https
address for it. Wait for cloudflared's `Registered tunnel connection` line and
a minute or two before a phone looks the address up.

- **Do**: on the laptop, `npm run preflight -- http://localhost:8790` should
  show the app policy line as `ok`. Then, in Safari on an iPhone at the
  tunnel's address: finish the first-run walk, join a venue, open the pair
  screen and `SCAN IT INSTEAD` (it asks for the camera), record a LET'S DANCE!
  clip and play it, then open the app once more with the phone in airplane
  mode.
- **Passes when** all of that works and nothing is refused: the lettering is
  the designed face and not a plain fallback (the fonts, which are the page's own files), the app gets people
  into its lists (the socket), the scanner shows the camera, the clip plays
  (`blob:` media), and the shell opens offline. An iPhone has no console here,
  so what is refused shows only as one of those failing.
- If Safari refuses anything, write down which feature failed and amend
  `APP_POLICY` in `relay/server.js` with a test before any deploy.
- **Then** turn it on: write `"full"` for `APP_CSP` in `cloudflare/wrangler.jsonc`
  (and in `fly.toml`, for whoever hosts it there), change the tests that pin it
  (`tests/cloudflare.test.js`, `tests/deploy.test.js`), run the suite, and deploy (step 4). Record the try in the docs/not-done.md bullet *The phone
  app's Content-Security-Policy is written and locally proven, not yet live*,
  in *Abuse resistance* (*Framing, referrers, injected script* ends on the
  policy waiting for an iPhone), and in
  `docs/superpowers/specs/2026-09-30-app-csp-design.md`.

### 4. Deploy main, then the venue's shows and passcode

Our call, between nights: put the rehearsal venue's real list in
`relay/shows.json` (*Changing tonight's shows* in `docs/show-night.md`) and check it
with `npm run shows`. Then `npm run cf:try`, which starts the packed relay in
Cloudflare's own runtime on the laptop, and `npm run cf:deploy`, which ships
everything in this checkout (docs/running.md). The app's policy goes with it only
once `cloudflare/wrangler.jsonc` no longer holds it back (step 3).

- **Do**, after the deploy: make the venue's line with `npm run staff-code` and set
  the `STAFF_CODES` secret (docs/staff-page.md). Setting it restarts the relay.
- **Passes when** `https://onthebeat.lewisdong.com/api/shows` lists the venue, the
  staff page takes the passcode, and `npm run preflight` reads `READY` with no
  notes beyond the app's policy.
- **Write down the version, twice.** `npx wrangler@4 deployments list -c
  cloudflare/wrangler.jsonc` ends with the one now live: look before the deploy, for the one to
  go back to (`npx wrangler@4 rollback <Version ID> -c cloudflare/wrangler.jsonc`), and after
  the secret is set, for the one you mean to run.
- The passcode goes to the team on paper. It is never typed into a chat, a
  commit or this repository.

## At the venue, before doors

### 5. Preflight again, from the venue's network

Run `npm run preflight` on the venue's own Wi-Fi, not a phone's data, then the
rest of *Before doors* in `docs/show-night.md`: the live version is the one you
meant, and the day's use has room left.

### 6. The venue walk

One band is a marker (`marker bar`, `marker stage` or `marker back` at its
console, on a wall charger where it will stand on the night); the other is
carried. This is the check docs/not-done.md asks for in *Markers have met two bands,
not a room*.

- **Do**: with PlatformIO's python (the one with pyserial), on the walking
  band's console port (`COM9` below is only an example):
  `C:\Users\<you>\.platformio\penv\Scripts\python.exe scripts\venue-walk.py COM9 10 --out walks`.
  Walk the room, and at each spot type its name (`at the bar`, `by the door`,
  `under the balcony`). `quit` ends it early.
- **Passes when**, on the page it writes, the marker's curve clears the -56
  dBm line where its crowd will stand, and is under the -60 line where it
  should not name anyone. If it does not, move the marker first; if the room
  still disagrees, the venue wants another floor: `markFloor` in its entry in the
  shows file (Dec 2026, not tried yet).
- **Then** record the readings and the spots in *Markers have met two bands,
  not a room*. When the walk is done, `marker off` at the marker's console
  turns it back into a wristband.

### 7. Both bands on the venue's Wi-Fi

`ssid`, `pass`, then `show`: both say `(on it)`. Write down which Wi-Fi
channel the venue's access points use. A band hears only bands on its own
channel, so a venue with access points on several splits its WHO'S NEAR lists
into groups (markers beacon on every channel and are immune).

### 8. Staff devices, and a test report

At least one Android and, if there is one to hand, an iPhone. An iPhone needs
the page added to the Home Screen first (Share, then Add to Home Screen, iOS
16.4 or later) and the page opened from there.

- **Do**: each device signs in at `/staff` with the venue's passcode and taps
  NOTIFY THIS DEVICE. Close the page and lock the screen. From a guest phone,
  send a report about someone (it asks for a few words, optional).
- **Passes when** every staff device shows a notification, within a minute
  and on the venue's own network with no VPN, reading *New report · <venue>*
  and *N open — tap to see them* and naming nobody; a tap opens the list
  already signed in, and HANDLED on one device dims the report on the others.
  Write down how late each one was.
- Mark every test report HANDLED afterwards. They go at 06:00 on their own.
- **Then** *The staff page has not met a venue*: say which phones, which
  network, how late. The iPhone case has never run, so it needs its own line.

## Doors

### 9. Pairing, by every way in, on real phones

Each phone pairs a band the way its person would. The flow has to finish
inside the minute the letters live.

- **Do**, once each: type the four letters; `SCAN IT INSTEAD` on the iPhone in
  Safari; `SCAN IT INSTEAD` on the Android in Chrome (it uses the browser's own
  detector there); point the phone's own camera at the band's code with the app
  never opened.
- **Passes when** each way ends at the same check: the band shows a two-digit
  number, the phone asks *Does your wristband show N?*, the numbers match, and
  `YES` makes the band flash white once. The scans should read from about an
  arm's length in the room's light, on the first or second try. Note the
  phone, the light and the number of tries for each.
- **Watch** the first few people the helpers hand a band to: do they compare
  the number with their wrist before pressing `YES`? A decoy code stuck on a
  band is stopped only by that look, so a person who taps through it is the
  finding.
- **Then** *The scanner has read a code through Chrome's fake camera, not a
  phone's*.

### 10. Recording, on real phone cameras

- **Do**: on the iPhone (Safari) and on the Android (Chrome), arm LET'S DANCE!
  and record the five seconds. On the other phone of each pair, find the clip
  on the floor and play it.
- **Passes when** a clip recorded on each kind of phone plays on both kinds.
  Safari records MP4 and Chrome records WebM, so the cross-play is the point:
  write down the size of each clip and any phone that could not play the
  other's.
- **Then** *Recording has run on Chrome's fake camera, not a phone's*.

## The show

Two people each wear one of the bands, paired to their own phones, the
bands' sound on, both on SAY HI. The venue's music plays at its show level for
steps 11 to 15: steps 13 and 14 are about whether a wrist can be heard and
read in it.

### 11. Waves, by hand

- **Do**: A waves at B from the phone. On B's wrist, press the face button,
  then hold the side button.
- **Passes when**, in order: B's band plays `hello` and shows blue three times
  (seen by eye, with no key touched); a face press opens `SOMEONE WAVED` over
  `HOLD SIDE: WAVE BACK`; the side hold waves back; both wrists show the same
  `MEET` number and play the jingle in the same second; both phones show the
  match. Repeat with the two roles swapped, and once with a helper's phone (no
  band) also waving at B so that two wait (`2 WAITING - HOLD SIDE`).
- **Then** *Waves have run on the real bands from their consoles, not yet by
  hand*.

### 12. Found each other, by hand

With a `MEET` number on both wrists:

- **Do**: A holds the side button on the meeting face (`HOLD SIDE: FOUND`).
  Then B does the same. On another meeting, say it on a phone with `WE FOUND
  EACH OTHER` instead.
- **Passes when** after A alone, A's wrist reads `FOUND: WAITING` and B sees
  nothing new, on the wrist or the phone; after both, both numbers go, both
  bands play the `found` chirp and flash the meeting's colour three times, and
  both phones say *you found each other at* the same time.
- **Then** *Found each other has run on the real bands from their consoles,
  not yet by hand*.

### 13. Reactions, by ear and eye

Run each with the music on. The buttons are the wearer's; a helper writes down
what was missed.

- **Do**: every key press (a tick each); a choice from the side button that
  lands (`SET`, a rising chirp and the card's colour twice); one that is
  refused or sent out of reach (`NOT SENT`, low, orange twice); one the phone
  overtakes by moving the card while the wrist is still choosing (`CHANGED`,
  falling, red three times); the pairing check (two notes, two white flashes);
  TEST THE LIGHT on the phone with SOUND on and off; a wave and a match as in
  step 11; a warning, such as a band carried out of reach for ten seconds.
- **Passes when** the wearer says which thing happened from the sound and the
  light alone, without looking at the phone, and every word on the faces
  is whole on the screen: the pairing letters, `ON YOUR PHONE?` under the
  check number, `SOMEONE WAVED` and `HOLD SIDE: WAVE BACK`, `3 WAITING - HOLD
  SIDE`, `HOLD SIDE: FOUND`, `FOUND: WAITING`, `MARKER` and its area words,
  `OPEN YOUR PHONE`.
- Write down every sound that was not heard over the room, and say which
  band: the StickC Plus's buzzer is loud only from about 2.8 to 4.7 kHz, and
  `up`'s first two notes were still faint. Whether the Plus is too shrill is
  an ear's call, and so is every colour.
- **Then** *The reactions have run on both real bands, but nobody has listened
  yet*.

### 14. The wrist: faces, buttons, timings

- **Do**: wear two bands for the length of the show, one on the left and
  one on whichever wrist its wearer chooses (a press of the power button
  turns the face to the other side). Press each face button by hand.
- **Passes when** each face reads at a glance on the wrist with no twisting of
  the arm, and the Plus's face button does what *The wristband* says. For each
  of the timings, the wearer says whether it feels right: six seconds awake
  (`WAKE_MS`), a 1.5 s hold (`HOLD_MS`), 3 s before a chosen card is
  sent (`COMMIT_MS`), ten seconds waiting for the relay (`CONFIRM_MS`). All
  are named constants in `firmware/src/band_logic.h`.
- **Then** *The band never turns itself, and the StickS3 turns only from a
  laptop* and *The timings are guesses until worn*. A timing that feels wrong
  is a changed constant, a test, and a reflash.

### 15. A phone gone, a band holding its person

A band keeps its person in the room for up to an hour after a phone of theirs
was last heard. The only run so far kept the phone's socket open throughout.

- **Do**: B closes the app and puts the phone in airplane mode, and leaves
  the band on. Ten minutes later, A waves at B from the phone.
- **Passes when** B's wrist calls, B answers from the wrist, both wrists show
  `MEET` with the same number, and when B's phone comes back it shows the
  match.
- **Then** *The firmware has run on two wristbands, for one day*.

### 16. Who is near: what four bands can show

*Who is near has not met a crowd.* The list is the five heard most strongly,
and with three other bands heard there are never more than five to choose
from, so this step cannot be settled with four bands: it needs enough people,
several times as many bands as there are in a five. What four can show is how
strong each is to the others over a real floor.

- **Do**: run the walk of step 6 again, with the other bands worn by people
  who stay put instead of standing as a marker. It records band-to-band
  strength against the same spots, as the first run recorded the marker's.
- **Then** add the readings to the bullet, and say plainly that the ranking of
  a crowd is still only modelled. Whether to borrow or buy more bands for a
  crowd test is our call.

### 17. Battery for a night

- **Do**: start both bands from full on their own cells, with no cable; at the
  start and again at the end, type `show` and write down the battery and, on
  the Plus, the mA it says.
- **Passes when** both bands are still on and `(on it)` when the show ends,
  and neither has warned at 15%. A warning counts as a failure. It comes with
  about an hour of battery left, so there is time to write it down.
- **Then** *The firmware has run on two wristbands, for one day* (the battery
  half).

## After

### 18. A restart with people in the room (optional, our call)

`docs/show-night.md` says that the night carries on through a restart: rooms, cards,
matches, clips and sign-ins stay, bands go back to their people by themselves,
phones reconnect on the next look, and any pairing waiting for `YES` is lost.
That has been shown with stand-ins, and on Fly with the two bands, not with a
room of people.

- **Do**: with the wearers mid-show, `npm run cf:deploy` with nothing changed.
  Time it on a phone: no figure from Cloudflare exists yet.
- **Passes when** nobody has to pair again, no match is lost, and the staff
  devices are still signed in.

### 19. Close the night

- Write each result into its bullet in docs/not-done.md, in the style the bullets already
  have.
- Open the day's figures (dashboard, *Workers & Pages*, `on-the-beat`, *Metrics*, and
  the Durable Object's own) and write down the requests, the GB-s, the rows written,
  any error, and the most people on at once from the staff page. They are the first
  figures from Cloudflare itself, whatever the crowd was; `docs/show-night.md`,
  *What the free plan allows in a day*, says what was worked out beforehand.
- Collect the bands; `marker off` on any marker; charge everything.
- The night file goes by itself at 06:00 venue time. Run `npm run preflight`
  the next day to see the relay as it is when nobody is in the room.

### 20. What came after this sheet, by hand

Built after 5 Oct 2026, so none of it is in the steps above; try it during
the show, between steps 11 and 17.

- **Do**: on the bands, raise a wrist and wave on `SOMEONE WAVED`; knock two
  bands together on a meeting number; finish a meeting from the wrist, and
  UNPAIR past OFF. On phones, let a third person into a meeting, send a note
  between `MEET` and found, and hold the number up with HOLD IT UP.
- **Passes when** each does what docs/wristband-guide.md and the README say,
  by hand and in the show's noise, and the third person meets under the
  meeting's own number.
- **Then** the bullets in docs/not-done.md on found, on UNPAIR and LET'S
  FINISH, and on meetings of three or four.

### 21. The December 2026 work, by hand

Nothing built in December 2026 has run on a phone or a band. Run
`npm test` and fix what it finds before this night. Then, with two guest
phones, one paired band and one staff device, in this order: the parts that
keep people safe come first.

1. **Block and report with no signal.** Flight mode on, block one person and
   report another within a few seconds, flight mode off. *Passes when* the
   phone never said it was done while it was not, staff see one report, not
   two, and the two never see each other again.
2. **GET HELP**, from a phone, from a band, and from a phone with no signal.
   *Passes when* staff devices sound each time, call again after two minutes
   if nobody answers, and a phone that could not send it says so.
3. **GET HELP with *Keep it off my screen*.** Hand the phone to somebody who
   does not know. *Passes when* they cannot tell from it that help was asked
   for, before and after staff tap ON THE WAY and write back.
4. **Pause the app**, with people on cards and one meeting under way.
   *Passes when* both phones and the band change within seconds, nothing can
   be started, GET HELP still works, and everybody is back where they were
   after LET IT GO ON.
5. **TAKE MINE BACK.** One clip on the floor and one sent straight back to
   somebody, then take both back. *Passes when* neither opens on any other
   phone, and an open page of the floor loses them within seconds.
6. **The camera.** Leave its screen while the phone still asks for permission,
   and switch to another app and back, on an iPhone and an Android. *Passes
   when* the camera light is off whenever its screen is not up, and the
   picture is there again on return.
7. **Notifications for guests**, phone locked, one Android and one iPhone
   (added to the Home Screen first). *Passes when* a match calls, and the
   words on the lock screen name nobody.
8. **Moving a meeting**, ON MY WAY from the phone and COMING from the band.
   *Passes when* the other phone and band say so.
9. **I'm at the spot**, from the phone, and as `HERE` from a flashed band.
   *Passes when* the other phone says since when and their wrist says
   `THEY'RE HERE`.
10. **Not for me.** Take somebody off the list, then have them wave. *Passes
    when* neither the phone nor the wristband calls, and UNDO brings the wave.
11. **A time to go**, two minutes ahead, with the phone locked and in NOT NOW.
    *Passes when* the wristband, or a notification, says so.
12. **Two who came together.** Link two phones, ask YOU OK?, answer from the
   band.
13. **Chinese**, simplified and traditional, on one whole evening's screens,
   read by somebody who reads it. Then *Easier to read*, *Larger* text and a
   screen reader over the home screen, a card and GET HELP.
14. **The staff page on a small phone**: every panel of the three tabs opens
   and its buttons can be tapped.
15. **Paper and the big screen.** Print the four sheets and scan each code.
    Send an important notice with the poster up: the whole screen says it.
16. **Help taken back.** GET HELP on a phone that is then locked; staff tap
    ON THE WAY, then NOT COMING AFTER ALL. *Passes when* the phone and the
    wristband both say so, and the staff page calls again if nobody answers.
17. **I'm OK now, with somebody on the way.** *Passes when* the staff page says
    it, and the person walking over is not left with a card that just went.
18. **A spot closed under two people walking to it**, both phones locked.
    *Passes when* both phones and both wristbands say the meeting moved.
19. **Two of the team on one ask.** Two staff phones tap ON THE WAY for the same ask in the same
    second, then one takes it back. *Passes when* both see who is going, and the phone that
    asked goes on saying that somebody is on the way.
20. **A staff phone changed** in the middle of the show, as `docs/show-night.md` has it. *Passes
    when* the new phone shows the open asks, sounds, and is notified while locked.
21. **YOU OK? left unanswered** for five minutes. *Passes when* the one who
    asked is told once, with GET HELP beside it.

- **Then** *The December 2026 work has been walked in a browser,
  not on a real phone* in
  docs/not-done.md: strike what ran, and say on which phones.

## What this night cannot settle

- **How many people one machine holds.** A rehearsal's crowd is small. The
  number to plan a door around, about 100 a venue, still comes from the laptop
  rig (`docs/show-night.md`, *How many people fit*). The night's figures show what a
  small crowd costs on Cloudflare; they do not show how a full room feels.
- **A crowd's WHO'S NEAR** (step 16): four bands cannot rank anything.
- **The beat, fully.** It joined the bands on 14 Oct 2026 after a 120 BPM
  click track (docs/not-done.md). A lit card watched during the show says
  whether it keeps time to that night's music, and no more.
- **Saying *found* with a knock while worn.** Two bands knocked on two
  wrists were not recognised in testing (docs/not-done.md); two bands
  touched together off the wrist are.
