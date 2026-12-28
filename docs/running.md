# Running it

## Run it

```
npm install
npm start            # build, then the relay and the app on http://localhost:8790/
npm test             # build, then every test
npm run dev          # Vite on :5178 for working on the app (run `npm run relay` beside it)
npm run tunnel       # an https address for real phones (cloudflared must be installed)
npm run staff-code   # one venue's staff passcode, as a line for STAFF_CODES (see The staff page)
npm run preflight    # is a relay ready for doors? read-only checks; takes another address too
npm run cf:try       # before a deploy: the packed relay in Cloudflare's own runtime, on this computer
npm run image-check  # hosting it yourself: will the Docker image build and its relay start? no Docker needed
npm run fonts        # after drawing a new icon: fetch the icon font again, cut to the icons the code draws
npm run mutate -- list.json   # break a guard and see its test go red; puts every file back and proves it byte for byte
```

**The night ends at 06:00 at the venue.** `NIGHT_TZ=Australia/Brisbane npm start`
names the venue's time zone (an IANA name); without it the relay uses its own
machine's.

**CI.** Every push to `main` and every pull request (`.github/workflows/ci.yml`):
actionlint over the workflows; `npm test` on Node 22 and on Node 24 (the
Dockerfile's); `npm audit` over the relay's runtime dependencies, failing on
high or critical; `npm run image-check`, then the real Dockerfile built and
its relay started as Fly starts it (`/data` root-owned, the relay checked to
run as `node` with `/data` handed to it) and `npm run preflight` against it;
and the wristband's firmware for both envs with PlatformIO. Each run keeps the
firmware as a download: each env's `firmware.bin`, and one image each that
flashes whole at `0x0`, bootloader and partition table included:
`otb-wristband-full.bin` for the M5StickC Plus, `otb-wristband-s3-full.bin`
for the StickS3. Nothing in CI deploys.

**A release.** Push a tag (`git tag v0.2.0 && git push origin v0.2.0`): the
same checks run, and only when every one passes, a GitHub Release is made with
the four firmware files (the apps renamed `otb-wristband-app.bin` and
`otb-wristband-s3-app.bin`) and their `SHA256SUMS`.

**Code scanning and updates.** CodeQL (`.github/workflows/codeql.yml`) reads
the JavaScript and the workflows on every push, pull request and weekly;
findings are under the Security tab. Dependabot (`.github/dependabot.yml`)
opens one grouped pull request a week for npm and one for the actions; CI runs
on each and none merges by itself.

**Phones need https.** The camera, the screen wake lock and the offline shell
are all refused on plain http, so a phone on the LAN gets an app with no
camera. `npm start` and then `npm run tunnel` gives every phone the same https
address and the same room.

**Always on, at https://onthebeat.lewisdong.com.** The relay has run on
Cloudflare Workers' free plan since 26 Dec 2026, so phones and wristbands need no
laptop: a phone opens the address, and a wristband is told it once with
`relay https://onthebeat.lewisdong.com`. A Worker takes every request and hands it to
one Durable Object, which is the relay: every room in one memory. The code in
`relay/` is the same everywhere; `cloudflare/` holds stand-ins for the parts of Node
a Worker does not have (`ws`, `node:http`, `node:fs`).

To ship a change:

```
npx wrangler@4 login     # once, in your own terminal
npm run cf:try           # the packed relay in Cloudflare's own runtime, on this computer: ends with READY
npm run cf:night         # the same with 100 phones: a rush, stops, help on bad lines, 06:00; prints what 5 hours cost. Ends THE NIGHT HELD
npm run cf:deploy        # builds the app, packs it with the relay, and puts it live
npx wrangler@4 deployments list -c cloudflare/wrangler.jsonc     # before a deploy: write down the last Version ID
npx wrangler@4 rollback <Version ID> -c cloudflare/wrangler.jsonc     # that version, live again; with no id, one step back only
```

- **A run that stops half way without a word.** On Windows, Node 24.15 sometimes ends a process that opens many
  connections to the same computer at once (exit code `0xC0000409`, which Git Bash shows as 127). That is a test's own
  process, `cf:night`'s or a test file's; the relay only answers connections. `cf:night` says so and cleans up: run it again.
- **What the free plan allows** (Cloudflare's pricing page, read 27 Dec 2026):
  100,000 requests, 13,000 GB-s and 100,000 rows written a day, from 10:00 to
  10:00 in Brisbane. Past a limit the app is down until the day turns, and nothing
  is charged. A show of 5 hours with 100 phones takes about a third
  of the requests, as `npm run cf:night` measures it
  (`docs/show-night.md`, *What the free plan allows in a day*).
- **A deploy carries the night on.** The object keeps the night in its own storage,
  saved every two seconds. People keep their rooms, cards, handles, blocks and
  matches; staff stay signed in with tonight's reports and all they had set; a
  wristband goes straight back to its person; the clips on the floor come back while
  they are within their hour. An ask for help and its cancel are saved before anybody is told
  of them. Of the rest up to two seconds can be lost, since a Worker is not
  told that it is about to stop, and a pairing waiting for YES does not come back.
  What is kept never holds a phone's id, a wristband's secret or a staff token, only
  their SHA-256; a night from another date is removed unread, and it all goes once
  the night holds nothing.
- **What is stored cannot be read once the night is over.** Cloudflare's documentation
  says that an object's storage can be put back to any point in the last 30 days (*Point
  In Time Recovery*, read 27 Dec 2026), and names no way to turn that off. So the night
  and its clips are sealed (AES-256-GCM) with a key made for that night alone
  (`cloudflare/seal.js`). The key is the one thing in a Workers KV namespace,
  `NIGHT_KEY`, and it has an end: KV deletes it by 06:15, whether or not anybody
  opens the app again. The KV pages read on 28 Dec 2026 name no way to get a deleted
  value back. The first `npm run cf:deploy` with it makes the namespace on the account and
  writes its id into `cloudflare/wrangler.jsonc`: commit that. It is in the free plan
  (1,000 writes a day; a night is one).
  - **If the key fails, nobody waiting for help is dropped** (`tests/night-key.test.js`, and `npm run cf:try`):

    | what goes wrong | what the relay does | what staff see |
    |---|---|---|
    | KV takes no key as a night begins | runs from memory, writes nothing down, tries again every half minute | *Tonight has not been saved since …* |
    | KV does not answer, or shows an old answer, as the relay starts again | waits up to 24 seconds, then starts without the night; what is stored is left alone, and the key is looked for every half minute. Once it is there both halves of the night are made one, and every line reconnects | signed out, with a sound: *The app started again without tonight's memory*. After the passcode, the same and the line above, until the night is back |
    | the key is gone from KV and stays gone | after three minutes gives up on what was stored, and keeps the night from then on under a new key | the first of the two lines, until somebody taps OK |
    | KV loses the key, or holds another, while the relay runs | looks every five minutes and puts its own back | nothing, or the first line if KV will not take it |

    A phone whose ask for help the relay has forgotten asks again by itself, and says its blocks again. What is lost for
    good, and only when the key itself is gone: matches, reports that are not asks for help, staff's own notes, and an ask
    from a phone that is off. The staff page asks them to walk the room for that last one.
  - **Until 06:00 the key and the storage are both on the account**, so whoever can ship
    code to it can read the night while it lasts, as they can the relay's memory.
  - **What was stored before this was shipped** is sealed as the new version starts, and what it was before that stays
    recoverable until its 30 days are over.
  - **A version from before the key cannot read a sealed night.** Going back to one starts tonight again, empty.
  - The relay's own keys for signing notifications are not sealed: they outlive a night
    and say nothing of one.
- **A match's id carries a mark of its room's own** (`m3-1a2b3c4d`), carried with the
  night, so a relay that did lose its night never hands out an id a phone already
  holds for someone else.
- **Settings.** `cloudflare/wrangler.jsonc` sets `NIGHT_TZ` and `APP_CSP`. The one
  secret is `STAFF_CODES`: `npx wrangler@4 secret put STAFF_CODES -c
  cloudflare/wrangler.jsonc` (docs/staff-page.md). Setting it ships a new version at
  once, so it restarts the relay.
- **Tonight's shows** are the ones in `relay/shows.json`: change that file and deploy.
- **It sleeps when nobody is there.** A minute or two after the last socket
  closes the object is let go, and the next visitor starts it again. A night
  that still holds something keeps it awake.
- **A silent line is dropped after three minutes.** A Worker cannot send a
  WebSocket ping, so it goes by what the phone or wristband last said.
- **Clips hold 20 MB in all**, half of what they may on a machine of your own,
  because an object has 128 MB.
- **It cannot time itself.** A Worker's clock stands still while its code runs, so
  there are no `load:` lines, and the gap between two pushes goes by how many people
  are in the room, not by what a push cost.
- **The log** is `npx wrangler@4 tail on-the-beat`, and only while it runs: nothing is kept (`observability`, in
  `cloudflare/wrangler.jsonc`), and *Logs* on the dashboard stays empty. Cloudflare's line for every request has the
  visitor's address and device in it, and would be there for days after the night; whether the relay's own lines are
  kept without them its documentation does not say. An error in
  the relay stays small: a message that throws closes its own socket (`socket: a wave
  threw (TypeError)`), and work the relay does by its own clock loses only that piece
  (`timer: view threw (TypeError at room.js:2650)`, once a minute for each kind). The
  night goes on for everyone else. Either line is a bug to fix the next day, and the
  place in it is where.
- **The phone app's policy has a switch.** `APP_CSP` is `full` (the default, also when
  unset or empty) or `framing-only`, the rule the live app has always run under. The
  two files that set it say `framing-only`, so a deploy does not carry the app's
  Content-Security-Policy until an iPhone has tried it (*What is not done*); any other
  value stops the relay starting. The staff page's policy is not in the switch.

**Hosting it yourself.** The `Dockerfile` builds the same relay for any machine that
runs containers, with a disk at `/data` to carry the night. `fly.toml` is what ran it on
one Fly.io machine in Sydney until 26 Dec 2026, and it still works for an app of your own
(give it your own name in `app`):

```
flyctl auth login                        # once, in your own terminal
flyctl deploy --ha=false --remote-only   # built on Fly's builder; the one machine restarts on it
```

Run `npm run image-check` first (about four seconds, no Docker, nothing on Fly
touched). It builds the image's two trees from the Dockerfile's own `COPY`
lines and `.dockerignore`'s own list, in a temporary folder, runs `vite build`
in the first, checks it makes the same files as the repository's own build,
starts the relay from the second (only the production dependencies, `fly.toml`'s
`[env]` and nothing else from your shell) and runs `npm run preflight`'s checks
against it. It catches what a deploy only tells you after it has started: a
folder `.dockerignore` stops letting through, a relay file that imports
something the runtime stage does not copy, a variable `fly.toml` sets that the
relay no longer reads, a `package.json` the lock file disagrees with. It cannot
see `npm ci` itself, the base image, `setpriv` or the volume's ownership.

- **Exactly one machine, and one volume.** Every room lives in the relay's
  memory, so a second machine would split phones from their wristbands.
  `--ha=false` keeps a deploy from starting two, and a machine with a volume
  is never given a second; `flyctl scale count 1` puts it back if it ever is.
- **A deploy carries the night on.** The relay writes the night to
  `/data/night.json` within a second of any change, and once more when it is
  stopped; the new process reads it back. The clips on the floor are files in
  `/data/night-clips/`. The log says `night: carried on from /data/night.json — …`
  in counts.
- **Shows without a new image.** `fly.toml` points `SHOWS` at `/data/shows.json`. Put a
  file of the same shape as `relay/shows.json` there (check it first: `npm run shows
  -- shows.json`) and restart. A file that is missing, unreadable, not JSON or without
  one usable show leaves the list that ships with the relay, and the log says which;
  one bad entry among good ones is dropped and named. On Fly, `flyctl ssh sftp put
  shows.json /data/shows.json.new`, then `flyctl ssh console -C "mv
  /data/shows.json.new /data/shows.json"`, since `put` will not overwrite a file.
- **The volume.** One, made once:
  `flyctl volumes create night -r syd -s 1 --scheduled-snapshots=false`
  (1 GB, about US$0.15 a month). No snapshots: nothing of a night is kept
  past it on Fly's side. A volume is tied to one host: if that drive fails,
  the machine cannot start anywhere else. Make a new volume the same way and
  deploy, and the night starts empty; staff devices turn their notifications
  on again at their next sign-in.
- **Only what the image is built from reaches the builder.** `.dockerignore`
  lets through `package.json`, `package-lock.json`, `vendor/`,
  `vite.config.js`, `app/` and `relay/`, and nothing else: never
  `firmware/src/secrets.h`. The first deploy sent 465 kB.
- `fly.toml` sets `NIGHT_TZ=Australia/Brisbane`,
  `CLIENT_IP_HEADER=fly-client-ip` (see Abuse resistance), and
  `PUSH_KEYS_FILE=/data/push-keys.json`: the keys staff devices'
  notifications are signed with, made at the first start and kept on the
  volume, so a deploy leaves every device's notifications on.
- **The relay says its own load.** Its log (`flyctl logs` on Fly)
  carries `load:` lines: one at start, with the ceiling V8 puts on the
  process's heap and the memory the machine has, and one a minute while
  anyone is on it: phones, worn wristbands and staff devices (counted,
  never named), then cpu, how late the event loop ran, rss and heap. An empty
  relay says nothing. `LOAD_EVERY_MS` sets the minute (0 turns it off);
  `docs/show-night.md` says how to read the lines, and `scripts/load.mjs`
  reads the same ones from the relay it starts.

**Showing it with one phone.** `node scripts/crowd.mjs [venue] [how many]`
puts a few demo people in a venue: they show blue, pick tracks, wave back at
anyone who waves, like every pick and keep every match. Every one of them has
`demo` in their name, so a match with one cannot pass for a real person. They
never dance, because a clip from them would be made up. Nothing in the app starts
them.

**Running a real show night.** `docs/show-night.md` is the operator's
one-pager: what to carry, the relay health checks before doors, wristband
triage during the night, marker placement, and what a restart costs
mid-show. `npm run preflight` is the part of its *Before doors* that a
computer can see, in about two seconds and read-only: it opens the app and
the staff page, reads the shows, joins and leaves a throwaway venue, checks
that a page from another site is turned away from the socket, and reads the
relay's certificate the way a wristband does. It exits 1 if anything fails
(a note is not a failure), and never touches a pairing or a sign-in.
`docs/rehearsal-night.md` is the run-sheet for the first night with people:
every item in *What is not done* that waits on a hand, an ear, an eye or a
real phone, in the order the day runs, each with its pass line and the bullet
that records it. `node scripts/load.mjs` re-measures how many people one
machine holds. It is a local-only rig of simulated phones and paired bands on the
real protocols, never pointed at the live relay (*What is not done* has the numbers).
`scripts/venue-walk.py` makes the venue walk data instead of impressions:
run with PlatformIO's python (the one that has pyserial), it types `near`
at the walking band's console every few seconds, records what each listen
heard (markers and other bands, in dBm) beside a line the walker types at
each spot, and draws every source's curve on one page against the two
loudnesses that name an area (-56 dBm) and hold a name (-60). `--fake` runs
the whole pipeline with generated listens and no band.
