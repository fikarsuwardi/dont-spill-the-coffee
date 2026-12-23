# DON'T SPILL THE COFFEE

**Deliver the coffee. Don't spill it.**

A one-thumb endless runner and balance arcade game for the browser. Milo the coffee courier runs on
his own. You hold the left or right side of the screen to keep his oversized cup of coffee level
while the city throws obstacles at him.

Built with Vite, TypeScript and Phaser 4. Static build on Cloudflare Pages, plus an online top
scorer board on Firebase (free Spark plan), a private visit and device log (one Pages Function
and a D1 database, Cloudflare free plan) and a private review form (since 1.3.0: reviews go to the
owner's report site and are never shown publicly). Since 1.6.0 an optional card on the first Game
Over asks for a rough location (about 1 km) for the owner's statistics; nothing is asked before the
player agrees.

**Live: https://dont-spill-the-coffee.pages.dev**

## Quick start

Requirements: Node 22.11 or newer, npm.

```bash
npm install
npm run dev
```

Open the URL Vite prints (default http://localhost:5173).

### Test on a phone

The dev server listens on your local network. Connect the phone to the same Wi-Fi and open the
`Network:` URL that `npm run dev` prints, for example `http://192.168.1.20:5173`.

### Debug mode

Add `?debug=1` to the URL to show FPS, speed, input, tilt, the next obstacle, hit zones and an
**END** button (or press **K**) that ends the run.

Hit zones: green outline = Milo's body, blue outline = his cup, orange = an obstacle zone, red = an
obstacle zone that is touching Milo right now.

Add `&only=<type>` to spawn a single obstacle type, for example `?debug=1&only=carDoor`. Types:
`speedBump`, `pothole`, `cones`, `puddle`, `bird`, `dog`, `manhole`, `carDoor`.

## Controls

| Device | Tilt left | Tilt right |
|---|---|---|
| Touch | Hold left half | Hold right half |
| Keyboard | Left Arrow or A | Right Arrow or D |

Space or Enter presses the main button on Home and Game Over. Tap anywhere on Game Over to run again.

The cup drifts on its own while Milo runs: tap against the lean to keep it level. Past about 15 deg
coffee pours out; when it is empty the run ends (SPILLED!). Holding a side too long always spills.

Holding right also makes Milo duck, holding left lifts the cup. The game coaches the three
obstacles that need a specific press: a van door opening (hold right to duck until past it), a dog
about to jump (hold left), a bird sitting on the rim (hold the side away from it). The first times,
a bubble explains what is coming and the side to hold glows with "HOLD LEFT!" or "HOLD RIGHT!";
after two clean passes of an obstacle only the small pad ring pulses.
Landing a manhole leap with the cup tilted too far drops it (CUP DROPPED!).

### Names and top scorers

On the first open the game asks for a name (2 to 12 letters, digits, space, `.`, `_`, `-`; change
it in Settings). Bests are posted to an online board: all time, and TODAY (the best runs of your
local day). Home shows the #1, the run shows the #1 to beat, Game Over shows your rank (ALL TIME
after a new best, TODAY otherwise), and the trophy (or T) opens the TOP 10. Offline, everything still works and your best is posted later.

New text (name, board, coaching, tips) follows the device language: Indonesian or English. Add
`?lang=id` or `?lang=en` to the URL to force one, `?offline=1` to turn the board off.

The number at the top is meters run plus bonus meters: PERFECT +10, STEADY +3, SO CLOSE +15 (a
last-moment press). Five clean obstacles in a row start a combo (x2, up to x5) that multiplies the
bonuses; an impact or a sloppy spill breaks it.

Sound and music start after the first tap or key press (browsers block audio before that). All
audio is synthesized in code.

Home: PLAY (or Space / Enter), the gear opens Settings (sound, music, reset best, credits, and WRITE A REVIEW after your first run),
the speaker mutes everything. After your first finished run a pause button appears in the run (or
press Esc / P).

The route changes scenery every 300 to 450 m (morning city, busy street, construction zone, rainy
street, night neon, dream route) and difficulty comes in waves with a short recovery, where a cafe
awning sometimes drips a coffee refill: keep the cup level to catch it.

### Links

`LINKS` in `src/config.ts`: `game` (leave empty to share the page's own address), `support`
(the owner's Ko-fi page) and `trakteer` (the owner's Trakteer page, since 1.2.2). Both support
links are buttons under "SUPPORT THE DEVELOPER" in Settings only; a button hides when its link is
empty.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | TypeScript check only |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run preview` | Serve the production build locally (default http://localhost:4173) |

Firestore rules for the board: `firebase deploy --only firestore:rules --project dont-spill-the-coffee`.
Visit log table: `wrangler d1 execute dstc-visits --remote --file=schema.sql` (already applied).

## Project structure

```
index.html            Page shell, viewport and touch settings
public/               Copied as-is into dist/ (favicon)
functions/api/visit.ts  Cloudflare Pages Function: POST /api/visit into D1 (visit log)
schema.sql            D1 table for the visit log
wrangler.toml         Pages settings: output dir and the D1 binding
src/
  main.ts             Entry: loads fonts, then starts Phaser
  game.ts             Phaser game config and scene list
  config.ts           Base size, palette, fonts, tuning values, debug flag
  styles.css          Full-screen, no-scroll, no-select page styles
  art/                Placeholder art drawn in code with Canvas 2D
  objects/            Game objects (Milo, world layers, obstacles/)
  scenes/             Boot, Home, Game, GameOver, Pause, Settings, Leaderboard
  systems/            Gameplay logic: input, speed curve, obstacle catalog and planner,
                      contact detection. Everything except BalanceInput.ts is plain
                      TypeScript without Phaser and has unit tests.
  audio/              Web Audio synth: sound effects and the music loop
  online/             Top scorer board (Firestore REST client and request helpers) and the
                      visit log sender and its shared cleaning rules, review request helpers,
                      location card rules
  i18n.ts             Text that follows the device language (Indonesian or English)
  ui/                 Buttons, HUD, coffee meter, combo badge, floating feedback, coaching,
                      name dialog, review dialog, location card
  utils/              Pure helpers (seeded random, colors)
```

Design lives in [GAME_DESIGN.md](GAME_DESIGN.md), the milestone checklist in [TASKS.md](TASKS.md),
and working rules for AI assistants in [CLAUDE.md](CLAUDE.md).

## Deploy to Cloudflare Pages

The output is a plain static site in `dist/` with relative asset paths, so it works on any domain or
sub-path.

### Direct upload with Wrangler (what this project uses)

The Pages project `dont-spill-the-coffee` already exists (created 2026-11-19 with `--force`, which
Wrangler 4.15x needs once to make a classic Pages project instead of a Worker; never pass it
again). Every release:

```bash
npm run deploy
```

That builds and runs `wrangler pages deploy dist --project-name dont-spill-the-coffee --branch main`.
Production: https://dont-spill-the-coffee.pages.dev. Each deploy also gets its own preview URL.
Run it from the project folder: Wrangler then also uploads `functions/` and reads the D1 binding
from `wrangler.toml`.

### Git integration (alternative)

| Setting | Value |
|---|---|
| Framework preset | None (or Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | 22.11.0 (read from `.node-version`) |

Every file is revalidated (the Cloudflare Pages default), so a new deploy is picked up on the next
visit. Do not add a `_headers` file with `immutable` or a long `max-age`: for up to about 30 seconds
after a deploy, Pages can answer a new JS file with `index.html` and status 200; the browser then
keeps it for a year and the player sees a blank page (it happened in Rumah Terakhir on 2026-12-23).
Since 1.7.1 that rule is gone and the build files moved from `assets/` to `app/`.

Before a release, go through [PLAYTEST.md](PLAYTEST.md) on real devices.

## Assets and licenses

- All art is placeholder art drawn in code at boot. No image files.
- All audio is synthesized with the Web Audio API. No audio files.
- Font: Fredoka, SIL Open Font License 1.1, bundled via `@fontsource/fredoka`.
- Phaser: MIT License.
