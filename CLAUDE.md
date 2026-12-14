# Project Rules

- This is a standalone browser game project.
- Use TypeScript and Phaser.
- Keep the game mobile-first and desktop-compatible.
- Use English for all player-facing text.
- Keep the first-time user experience under 3 seconds before gameplay.
- Do not add backend, login, analytics, ads, or payments unless explicitly requested.
- Use placeholder assets first.
- Do not use copyrighted assets.
- Build in small milestones.
- After each milestone, run the project and provide a manual test checklist.
- Do not proceed to the next milestone without explicit approval.
- Preserve these rules during context compaction.

## Additional rules

- Never use em dashes or en dashes anywhere (code, comments, docs, UI text, commit messages).
- Chat with the owner (Fikar) in Bahasa Indonesia. Code, comments, docs and in-game text stay in English.
- Work only inside this folder. Do not create or modify any other project.
- Initial download must stay under 3 MB. No runtime requests to third-party servers, except the
  online top scorer board (Firebase), which the owner explicitly requested on 2026-11-24, the
  player review form (the owner's report site, requested 2026-12-02), the player count on Home
  (the same report site, requested 2026-12-02) and the optional location card (the same report
  site, confirmed by the owner in chat on 2026-12-08).
- Never use copyrighted characters, music, logos or assets. Audio is synthesized with Web Audio.
- Language (owner decision 2026-11-24): text added since 1.1 (name entry, top scorers, coaching,
  tips) goes through `src/i18n.ts` and follows the device language: Indonesian on devices set to
  Indonesian, English otherwise. The 1.0 text stays English unless the owner asks.
- Firebase: free Spark plan only. Never suggest or enable Blaze or billing.
- Donation links (owner request 2026-11-26 for Ko-fi, 2026-11-30 for Trakteer): Settings links to
  the owner's Ko-fi and Trakteer pages. They are plain outbound links: no payment code, SDK or
  tracking in the game, and no other donation or payment feature unless the owner asks.
- Visit and device log (owner request 2026-11-26): one same-origin `POST /api/visit` per page load
  into Cloudflare D1, free plan only. Never store IP addresses. The browser's location may be asked
  for only through the optional location card below (owner decision 2026-12-08). If the log
  starts recording something new, update the notice text (`dataNotice` in `src/i18n.ts`).
- Location card (owner request 2026-12-08, 1.6.0, GAME_DESIGN section 14f): on the first Game
  Over of a page load, until answered, a small HTML card asks for a rough location (NO / SURE).
  The browser's permission is asked only after SURE; the position is cut to 2 decimals (about
  1 km) and posted once from the live site to `https://laporan-game.pages.dev/api/lokasi` with
  the device id (`dstc:device`). Any answer is kept in `dstc:location` and the card never comes
  back. Not on itch.io; the game never waits and every failure is ignored. Code:
  `src/online/location.ts` (pure, tested), `src/ui/LocationCard.ts`, `GameOverScene.layout`.
- itch.io (owner request 2026-12-02): the same build is also published at
  https://fikarsuwardi.itch.io/dont-spill-the-coffee, where itch runs it in an iframe on
  `html-classic.itch.zone` (`src/online/itch.ts`). There the visit goes to the live
  `/api/visit` as a simple no-cors text POST with the version marked " itch", and the share link
  is the itch page. Reviews from itch are accepted by laporan-game. Update the itch upload (zip of
  `dist/`, without `_headers`) after each release.
- Player reviews (owner request 2026-12-02): Settings has WRITE A REVIEW (EDIT REVIEW once sent)
  after the first run (`save.playedOnce`), nowhere else: no pop-ups, nothing on Game Over. It
  posts to the owner's private report `https://laporan-game.pages.dev/api/review` (its own project
  `../laporan-game`, never changed from here). Only the owner reads reviews; one per device (sending
  again replaces it); no IP is stored. It is the second allowed runtime request to another server
  (Firebase is the first). Code: `src/online/review.ts` (pure, tested), `src/ui/ReviewDialog.ts`,
  last sent review in `dstc:review`. The server only accepts the live origin, so localhost gets 403.
- Player count on Home (owner request 2026-12-02, 1.4.0): "Played by 400+ people" ("Sudah
  dimainkan 400+ orang"), a rounded number (100+, 200+ ... 900+, 1,000+ ...) that shows only from
  100 players and never goes down. One `GET https://laporan-game.pages.dev/api/pemain?game=dont-spill-the-coffee`
  per page load (read only, nothing about the device is sent; any origin may read it), off with
  `?offline=1`. Last number in `dstc:players`. The exact count stays private to the owner's report.
  Since 1.4.2 (owner request 2026-12-07) the line also says how many times the game was played
  (`main` from the same address, last number in `dstc:plays`): "Played by 500+ people, 900+
  times"; each number shows only from 100.
  Code: `src/online/players.ts`, `HomeScene.refreshPlayers` (under the tagline on tall screens,
  under the credits link on wide ones, hidden when neither fits).
- Christmas theme (owner request 2026-12-14, 1.7.0, GAME_DESIGN section 12b): 1 December to
  6 January by the local date, looks and sound only (never routes, rules or scores). Players can
  turn it off in Settings (`dstc:xmas`). Code: `src/systems/christmas.ts` (pure, tested),
  `src/art/christmasTextures.ts`, overlays in `StreetWorld`, `Milo` and the `Refill` awning.
  `?xmas=1` / `?xmas=0` force it for testing.

## Stack

- Phaser 4.2 (WebGL), TypeScript 5.9 strict, Vite 6, Vitest 4.
- Vite 6 is deliberate: this machine runs Node 22.11, and Vite 7+ needs Node 22.12+.
- Font: Fredoka via `@fontsource/fredoka` (bundled, OFL).
- Static output in `dist/` for Cloudflare Pages. LocalStorage for everything on the device.
- Online top scorer board: Firebase project `dont-spill-the-coffee` (account fikarsuwardi@gmail.com,
  Spark plan, Firestore `asia-southeast2`, anonymous sign-in), used through its REST APIs with
  plain `fetch` (no Firebase SDK). See GAME_DESIGN section 14b.
- Visit and device log: Cloudflare Pages Function `functions/api/visit.ts` writing to the D1
  database `dstc-visits` (APAC, binding `DB` in `wrangler.toml`, table in `schema.sql`). See
  GAME_DESIGN section 14c.

## Commands

```bash
npm run dev         # dev server (LAN enabled for phone testing)
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # typecheck + production build to dist/
npm run preview     # serve dist/ locally
```

Before reporting a milestone as done: `npm run typecheck`, `npm test` and `npm run build` must pass,
and the game must be opened in a browser and checked (no console errors, flows work).

## Architecture

- `src/config.ts` is the single source for base size, palette, fonts and tuning numbers. Do not
  hard-code colors or magic numbers in scenes.
- Layout uses `Phaser.Scale.EXPAND` with a 720 x 1080 base. The visible area grows in one direction,
  so every scene lays out in world units and handles the `resize` event.
- The canvas renders at `RENDER_SCALE` (up to 2x). Never read `this.scale.width / height` for
  layout: call `applyView(this)` at the start of `layout()` (it zooms the camera and returns world
  w / h) and `viewSize(this)` elsewhere. Text styles must include `resolution: RENDER_SCALE`
  (`displayText` and `bodyText` already do).
- `REDUCED_MOTION` (config) must turn off any new shake or looping decorative motion.
- Placeholder art is drawn with Canvas 2D into Phaser canvas textures in `src/art/`. Replace it with
  real art later by keeping the same texture keys.
- Pure logic (input stack, random, scoring, physics) lives in plain TypeScript without Phaser
  imports so it can be unit tested.
- Obstacle spawning must be distance-based, never time-based (a seed always gives the same route).
- Obstacles: data and hit zones in `src/systems/obstacleCatalog.ts`, route planning in
  `ObstaclePlanner.ts`, contacts in `contacts.ts`. Phaser visuals in `src/objects/obstacles/`.
  Rules and Milo motion depend only on `rel` (Milo distance minus obstacle start, meters);
  `host.time` is for idle animation only.
- Test a single obstacle with `?debug=1&only=<type>`. In a hidden or throttled browser tab, drive
  frames by hand: `__game.loop.sleep()` then `__game.step(t, 16.67)` (renders) or
  `__game.scene.update(t, 16.67)` (no render, about 100x faster for long simulations).
- Balance changes (cup physics, effects, spacing) must be re-checked with simulated players
  through the real game (idle, novice with 0.25 s reaction, tapper, perfect bot; see GAME_DESIGN
  section 5). Targets: idle is clearly worse than playing, a novice lasts 30 to 90 s, and a correct
  press must never fail (rules that need a press check the press, not the angle).
- Save data: `src/systems/saveData.ts` (`dstc:` keys, every access in try/catch). Local date and
  the Game Over board choice in `today.ts`. Waves in `waves.ts`, environments in `environments.ts`;
  both are pure data used by the planner, so a route stays deterministic.
- Daily Challenge removed in 1.5.0 (owner decision 2026-12-07): the TODAY tab of the top scorers
  holds the best normal runs of the local day (`save.todayBest`, Firestore `daily/{date}/scores`,
  same rules). Do not bring the mode back unless the owner asks.
- Links (game URL, support) and credits live in `config.ts`. Support is the owner's Ko-fi page
  (https://ko-fi.com/freebenchtools/tip/, shared with their Bench Tools) and Trakteer page
  (https://trakteer.id/fikarsuwardi/tip, since 1.2.2), two buttons in Settings only.
- Phaser tweens run on the real clock, so screenshots taken while stepping frames by hand can show
  half-finished tweens: wake the loop for a moment before judging visuals.
- Audio: our own Web Audio synth in `src/audio/AudioEngine.ts` (Phaser audio is disabled with
  `audio.noAudio`). Unlocked by the first gesture in `main.ts`. Never add audio files. In debug
  builds `window.__audio` exposes it for checks.
- Phaser 4 differences to remember: FX and masks are Filters, `setTintFill` is gone, `Geom.Point`
  is gone (use `Vector2`), `Math.TAU` is 2 * PI, `roundPixels` defaults to false. Phaser ships
  reference skills in `node_modules/phaser/skills/` (start with `v3-to-v4-migration`).
- Avoid naming Scene class fields or methods after Scene properties (`input`, `events`, `time`,
  `data`, `scale`, `sound`, `add`, `cameras`, `load`): they would overwrite them.
- Online board: `src/online/leaderboard.ts` (requests, sign-in, cache, sync of bests) and
  `src/online/firestoreRest.ts` (pure request bodies and parsing, unit tested). It must fail soft:
  offline, blocked or over quota, the game works exactly as before. `?offline=1` turns it off.
  Data rules live in `firestore.rules`; deploy them with
  `firebase deploy --only firestore:rules --project dont-spill-the-coffee` (ask the owner first).
- Testing against the live board leaves real entries: use names starting with `ZZTest` and delete
  them afterwards (`firebase firestore:delete scores/<uid> --project dont-spill-the-coffee --force`).
- Player name: `src/ui/NameDialog.ts` is an HTML dialog (real keyboard on phones); it stops key
  events so Phaser never sees them. Name rules in `src/systems/playerName.ts` match firestore.rules.
- Coaching: obstacles call `host.coach({ kind, side, lead, x })` with the game seconds until the
  press; `src/ui/Coach.ts` draws the bubble, glow and "HOLD LEFT!", and GameScene owns the learner
  slow motion. Text keys and `?lang=id` / `?lang=en` for testing are in `src/i18n.ts`.
- Visit log: `src/online/visits.ts` sends (`logVisit()`, once per page load, from Home);
  `src/online/visitRecord.ts` holds the pure mapping and the server-side cleaning, shared by the
  game and the function and unit tested in `src/systems/visit.test.ts`. The function's INSERT must
  keep matching `schema.sql` (a test checks it). The local preview has no function, so a 501 on
  `/api/visit` there is expected.
- Visit reports for the owner: from a neutral folder (for example the scratchpad), run
  `"$W" d1 execute dstc-visits --remote --command "SELECT ..."`. Times are UTC (WIB = +7 h).
  Test rows use names starting with `ZZTest`; delete them afterwards
  (`DELETE FROM visits WHERE name LIKE 'ZZTest%'`).

## Release

- Live at https://dont-spill-the-coffee.pages.dev (Cloudflare Pages, account fikarsuwardi@gmail.com).
- The Firebase side (rules, anonymous auth) is deployed separately with the Firebase CLI from this
  folder (`firebase.json`, `.firebaserc`); `npm run deploy` only uploads the static game.
- `npm run deploy` builds and uploads `dist/` to Cloudflare Pages (project `dont-spill-the-coffee`,
  branch `main`). Deploying publishes the game: always ask the owner first.
- A logged-in Wrangler 4.157 exists at `~/Documents/Cipta Asa Digital/reseller/worker/node_modules/.bin/wrangler`
  (do not modify that project). Deploy with it:
  `"$W" pages deploy dist --project-name dont-spill-the-coffee --branch main --commit-dirty=true`.
  The project already exists; never pass `--force` again (only `pages project create` needed it).
  Run the deploy from this folder: that is how Wrangler picks up `functions/` and the D1 binding
  in `wrangler.toml`.
- Go through `PLAYTEST.md` on real devices before a public release.

## Docs

- `GAME_DESIGN.md`: the design source of truth, including open decisions.
- `TASKS.md`: milestone checklist. Tick items only after they are verified.
