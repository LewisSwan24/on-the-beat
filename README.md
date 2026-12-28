<a name="on-the-beat"></a>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/hero-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/hero-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/hero-dark.webp"><img src=".github/images/hero-light.webp" width="880" alt="On The Beat. Get talking to a stranger at a live gig, then get out of the way. A phone app for one night at one venue, with a wristband if you want one, made for DECO3500 at the University of Queensland. Two phone screens: the SAY HI card waiting to be armed, and the blue screen that means hello, with one other person saying hi nearby."></picture>

<a href="https://onthebeat.lewisdong.com"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-app-dark.webp"><img src=".github/images/btn-app-light.webp" height="44" alt="Open the app"></picture></a> <a href="https://github.com/LewisSwan24/on-the-beat/wiki"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-wiki-dark.webp"><img src=".github/images/btn-wiki-light.webp" height="44" alt="Read the wiki"></picture></a> <a href="README.zh-CN.md"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-lang-dark.webp"><img src=".github/images/btn-lang-light.webp" height="44" alt="中文"></picture></a>

https://github.com/user-attachments/assets/4881ab35-b553-4f08-b1fe-21d7e0aba578

<details>
<summary>On a phone? The vertical cut (9:16)</summary>

https://github.com/user-attachments/assets/285e91b7-d538-46fe-ac64-047810623006

</details>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/cards-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/cards-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/cards-dark.webp"><img src=".github/images/cards-light.webp" width="880" alt="Arm one of four cards. When two people both say yes, and only then, each learns the other&#x27;s first name and where to meet. SAY HI: your screen turns blue, which means hello. FIRST SONG?: guess the opening track, and like other people&#x27;s guesses. LET&#x27;S DANCE!: five seconds of you dancing, or one pose, on a shared floor. LET&#x27;S GUESS!: answer tonight&#x27;s quiz, then team up with someone else who finished."></picture>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/meet-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/meet-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/meet-dark.webp"><img src=".github/images/meet-light.webp" width="880" alt="Then find each other. The phones and the wristbands in a match all show the same two-digit number. Two screens from two different matches. On a phone: you both said yes, meet by the door, look for a wristband or phone showing 62. On a wristband in another match: MEET 45. A meeting can grow to three or four, people in it can say where they are in a few words, and LET&#x27;S FINISH ends it kindly."></picture>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/promises-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/promises-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/promises-dark.webp"><img src=".github/images/promises-light.webp" width="880" alt="Four promises, kept by the relay. Nobody sees where you are, never closer than an area like near the bar. No name or photo until you both say yes. One tap on NOT NOW makes you invisible. If someone declines, you never see each other again tonight, and neither side is told."></picture>

## Try it

Open https://onthebeat.lewisdong.com on two phones. No account or password is needed. The relay runs on Cloudflare and starts when somebody opens it, and the night ends at 06:00 venue time.

## The wristband

The wristband is an M5StickC Plus, and the firmware also builds for an M5StickS3. You don't need one: a phone alone gets the same night.

It pairs to a phone by four letters and a number you check on the wrist. Then it lights in the colour of the card you armed and pulses on the room's beat, and its side button changes the card. It calls when someone waves, and you wave back by holding a button or by raising your wrist. When you meet, it shows the same number as the other person's band or phone, and knocking two bands together says you found each other.

A band that knows no Wi-Fi nearby is set up from any phone: hold its side button. Every image to flash is on the [releases page](https://github.com/LewisSwan24/on-the-beat/releases), and the wiki has [the whole wristband](https://github.com/LewisSwan24/on-the-beat/wiki/Wristband).

## For a venue

- **The staff page**, `/staff`, is for the venue's own team: reports and asks for help from the floor, a notice to every phone, a quiet set, moved set times, and naming the opening song.
- **The poster**, `/poster/<venue>`, goes on a wall or a screen by the door. It says what this is and how to play, has a code into the app, and shows tonight live from the relay.

One relay machine is planned for about 100 people a venue. [What is not done](docs/not-done.md) has the measurements behind that number.

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/parts-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/parts-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/parts-dark.webp"><img src=".github/images/parts-light.webp" width="880" alt="Three parts. The phone app is React in the browser, with no install. The relay is one Node process with WebSockets, which holds the night and keeps the four promises. The wristband is an M5StickC Plus that shows your card, calls when someone waves, and shows the meeting number."></picture>

## Run it

You need Node 22 or later.

```
npm install
npm start            # build, then the relay and the app on http://localhost:8790/
npm test             # build, then every test
npm run dev          # Vite on :5178 for working on the app (run `npm run relay` beside it)
npm run tunnel       # an https address for real phones (cloudflared must be installed)
```

Phones need https, because the camera, the screen wake lock and the offline shell are refused on plain http. Use `npm run tunnel` for real phones. Set the venue's time zone with `NIGHT_TZ=Australia/Brisbane`. Every other command, CI, deploying and the staff passcodes are in [docs/running.md](docs/running.md).

<details>
<summary><b>All the documents</b></summary>
<br>

| Read | For |
|---|---|
| [docs/how-it-works.md](docs/how-it-works.md) | The four promises and where each is kept, and how the relay and the app are built |
| [docs/running.md](docs/running.md) | Every command, CI, deploying and the passcodes |
| [docs/staff-page.md](docs/staff-page.md) | The staff page, signing in and notifications |
| [docs/wristband.md](docs/wristband.md) | The wristband's firmware: pairing, waves, meeting, markers and power |
| [docs/wristband-guide.md](docs/wristband-guide.md) | The wristband step by step: turning it on, Wi-Fi, pairing, every button, trouble |
| [docs/canvas.md](docs/canvas.md) | Where this build differs from the design canvas, on purpose |
| [docs/abuse-resistance.md](docs/abuse-resistance.md) | Every guard against misuse, each with its test |
| [docs/not-done.md](docs/not-done.md) | Known limits and capacity numbers |
| [docs/show-night.md](docs/show-night.md), [docs/rehearsal-night.md](docs/rehearsal-night.md) | Running a real night, and a rehearsal before it |
| [docs/a2-poster.png](docs/a2-poster.png) | The team's A2 poster: research, both rounds of testing and the theory behind the design |

</details>

<details>
<summary><b>Where the code lives</b></summary>
<br>

This repository is the working build and its whole history. It is built from the Claude Design canvas `On The Beat.dc.html`, which is not in this repository. The DECO3500 team repository (`cimi2232/DECO3500`) holds a copy under `prototype/` for the course: work happens here and is copied there, never pushed from here. A `pre-push` hook refuses any remote under the team account. Git does not clone hooks, so after a fresh clone put it back with `cp tools/hooks/pre-push .git/hooks/pre-push`.

| Folder | What's in it |
|---|---|
| `app/` | The phone app, the staff page and the poster (React, built with Vite) |
| `relay/` | The Node relay: the pages, and one room per venue over a WebSocket |
| `firmware/` | The wristband (PlatformIO) |
| `tests/` | The tests that `npm test` runs |
| `scripts/`, `tools/` | Passcodes, checks before a night, load tests and the git hook |

</details>

The wiki has the [design process](https://github.com/LewisSwan24/on-the-beat/wiki/Design-Process-Overview) and the [ethical considerations](https://github.com/LewisSwan24/on-the-beat/wiki/Ethical-Considerations). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

The code and documents are under the [MIT license](LICENSE). Work from elsewhere keeps its own: the two fonts in `app/fonts/` (notices in `app/fonts/LICENSE.md`) and the `jsqr` tarball in `vendor/` (Apache-2.0, with its license inside the tarball).
