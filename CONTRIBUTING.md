# Contributing

Bug reports, fixes and reports from real use are all welcome. Two things help most: a platform limit that has changed, with a link to the platform's own page, and a video that is read wrongly.

## Reporting a problem

[Open an issue](https://github.com/evlamo/social-posting-hq-open/issues) with the browser and version, computer or phone, what you pressed, and the exact message. Issues are public, so don't attach a video or a backup you want to keep private.

For a security problem, follow [SECURITY.md](SECURITY.md) instead.

## Setting up

For the full check use [Node.js](https://nodejs.org/) 22.18 or later in the 22 series, 24.x, or 26 and up. See the [build and test requirements](README.md#run-your-own-copy). The browser tests also need [ffmpeg](https://ffmpeg.org/) with libx264, libvpx-vp9, libopus and libmp3lame, to make their own small test clips.

```sh
git clone https://github.com/evlamo/social-posting-hq-open.git
cd social-posting-hq-open
npm install
npx playwright install chromium
npm run check
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the page with live reload at `http://localhost:4391/social-posting-hq-open/` |
| `npm run check` | Everything below, in order: lint, types, build, unit tests, browser tests |
| `npm run lint` | Looks for common mistakes |
| `npm run types` | Checks types |
| `npm run build` | Writes the static site to `dist/` |
| `npm test` | Unit tests |
| `npm run e2e` | Browser tests in Chromium, at computer and phone size. Run the build first |
| `npm run e2e:more` | The main ones in Google Chrome, Firefox and WebKit. Needs Chrome, and `npx playwright install firefox webkit`. WebKit did not start on the Mac this was made on, so its tests have never run |
| `npm run preview` | Serves `dist/` at `http://localhost:4392/social-posting-hq-open/`, as a static host would |
| `npm run picture` | Makes the pictures in `docs/images` again. Run the build first. Needs Google Chrome |

[How it works inside](docs/how-it-works.md) explains the folders.

## Changing a platform limit

All of them are in `src/limits.ts`. Read the platform's own page first. Then change the number in `MAX`, the link and the date. The Limits page and every message are built from that number, so there is nothing else to change in the code. `tests/unit/messages.test.ts` has each sentence written out by hand and fails until you change it there too. That is on purpose, so no limit moves by accident. A test also fails if a limit is called confirmed without a page from the platform itself.

## Rules worth knowing before a change

- **It never posts, signs in or drives another site.** A change that does will not be accepted.
- **Nothing leaves the browser.** No analytics, no remote fonts, no calls to other servers.
- **Not known is never a pass.** If the browser can't tell, the page says so.
- **Approval means these exact words and this exact file.** Every change to a post goes through `settle` in `src/posts.ts`.
- **Saved work is never lost silently.** Old backups must still open, and a failure says what happened.
- **One main button on a screen.** Everything works with a keyboard and has a name for screen readers.

## Pull requests

Keep each one to a single change, and add a test that fails without it. If you add a package, its license has to allow it to be shared.

Interface text and docs use plain words and no em dashes. Don't claim something was tested unless it was.

By contributing you agree that your work is released under the MIT license.
