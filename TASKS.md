# TASKS

Rule: finish one milestone, run it, hand over a manual test checklist, and **wait for owner approval**
before starting the next one.

Legend: `[x]` done, `[ ]` to do.

## Milestone 1: Project setup (done and approved 2026-11-19)

- [x] Vite + TypeScript + Phaser 4 project
- [x] Docs: README.md, CLAUDE.md, GAME_DESIGN.md, TASKS.md
- [x] Folder structure (`scenes/`, `objects/`, `systems/`, `art/`, `ui/`, `utils/`)
- [x] Responsive canvas (Phaser `Scale.EXPAND`, base 720 x 1080, portrait and landscape)
- [x] Bundled Fredoka font, loaded before the first frame
- [x] Placeholder art drawn in code: Milo, cup, road, sidewalks, skyline, clouds
- [x] Basic game loop: scrolling road with parallax, running Milo, distance counter
- [x] Touch input (left / right half, multi-touch safe) and keyboard input (Arrows, A / D)
- [x] Linear tilt preview so input is visible (real physics comes in Milestone 3)
- [x] Scene flow: Home -> Game -> Game Over -> Game (restart) / Home
- [x] Debug mode `?debug=1` (FPS, input, tilt, END button) to reach Game Over before Milestone 2
- [x] Unit tests for pure logic (input direction stack, seeded random)
- [x] Static build for Cloudflare Pages (`dist/`, relative base, cache headers)

Verified: typecheck, 13 unit tests, production build, browser check at 375 x 812, 390 x 844, 1024 x 768
and 1280 x 720 with 0 console errors. Touch was verified with mouse events and mobile emulation; a real
phone still needs a manual pass.

## Milestone 2: Core movement (done and approved 2026-11-19)

- [x] Auto-running courier with a distance-based speed curve (5.5 m/s rising toward 13 m/s)
- [x] Side-scrolling road driven by distance
- [x] Obstacle base class and distance-based planner (seeded, introduces each type once, no triple repeats)
- [x] Placeholder versions of all 8 obstacles (Milo hops, dips, leaps, weaves and ducks; no cup effects yet)
- [x] Collision detection: swept 1D zones against Milo's body and cup (enter, stay, exit)
- [x] Game over on major collision: manhole landing over 45 deg, car door without ducking (CUP DROPPED!)
- [x] Fail beat: cup flies, Milo skids, Game Over after 0.65 s
- [x] Restart system under 1 second, input guard on Game Over (kept from Milestone 1)
- [x] Debug: hit zone outlines, next obstacle, `&only=<type>`

Verified: typecheck, 37 unit tests, production build, 0 console errors at 60 fps. Scripted runs:
no input passes every obstacle and fails at the first car door (373 m, about 59 s); following the
right-pad hint passes 3 doors in a row; manhole passes level and drops the cup at 60 deg either way;
each type checked at its contact moment at 390 x 844 and 1280 x 720. Real phone still needs a
manual pass.

## Milestone 3: Coffee balance (done and approved 2026-11-19)

- [x] Damped-spring cup tilt with a running drift (GAME_DESIGN section 5), tuned with simulated players
- [x] Coffee level system and spill rate
- [x] World-level coffee surface that keeps its volume, with slosh, ripples and foam bubbles
- [x] Spill splash particles (pour from the low rim, burst on impacts)
- [x] Coffee meter UI under the distance (red and pulsing under 25%)
- [x] Game over when coffee is empty (SPILLED!)
- [x] Per-obstacle cup effects for all 8 obstacles (GAME_DESIGN section 6)
- [x] Dog and car door rules check the press (hold left / hold right), so drift cannot make them impossible
- [x] Balance scoring hooks: PERFECT +10 and STEADY +3 bonus meters; score = meters + bonus
- [x] Fix: leaning back pushes the cup forward so it no longer swings over Milo's face

Verified: typecheck, 55 unit tests, production build, 0 console errors. Simulated players through
the real game: idle dies at the first car door (about 60 s), novice 73 to 91 s, tapper 155 to 193 s,
perfect bot about 250 s; the bot passes every door and dog. Visual checks at 390 x 844: level
coffee at -70 to +41 deg, pour and burst particles, perched bird, dog hit, red meter, SPILLED!
screen. Real phone still needs a manual pass.

## Milestone 4: Feel and juice (done and approved 2026-11-19)

- [x] Squash and stretch: running bounce, stretch in the air, springy punch on landings and hits, cone wobble
- [x] Screen shake (impacts, leap landings, cup dropped)
- [x] Floating feedback text (PERFECT, STEADY, SO CLOSE, -20%, BONK!, 100 m!) and the COMBO x3 banner
- [x] Combo system (x2 to x5, badge next to the distance, breaks on impacts and spill)
- [x] Near-miss detection (late press for dog and door, manhole landing just under the limit)
- [x] Synthesized sound effects (spill, splash, thud, chimes, combo, milestone, bark, alert, crash, game over, steps)
- [x] Synthesized music loop (ducks on Game Over)
- [x] Haptics where supported
- [x] Balance tweaks found while testing: speed bump STEADY window (12 deg), combo grace after pad hints

Verified: typecheck, 62 unit tests, production build, 0 console errors or warnings at 60 fps.
Audio context runs after the first key press and the music plays; every effect fired during a
scripted run. Simulated players: novice x1, tapper x2 to x4, bot x5; a late press on dog and door
gives SO CLOSE. Shake and squash confirmed at runtime; screenshots of every feedback word, the
banner and the badge at 390 x 844. Sound was checked by API only (headless browser): it still
needs a listen on real speakers and a phone.

## Milestone 5: Retention systems (done and approved 2026-11-19)

- [x] Local best score (LocalStorage, safe when storage is blocked) and "You were X m from your best"
- [x] Wave difficulty: easy, moderate, recovery, hard; quick pairs; gaps shrink per cycle
- [x] Daily challenge (local-date seed, separate best, Home badge, DAILY tag, dated share line) (removed in 1.5.0)
- [x] Coffee refill drip (cafe awning, catch it level), only in Recovery waves
- [x] 100 m flags with confetti, and NEW BEST! with 0.8 s slow motion (once per run)
- [x] Environment progression (6 environments: sky, tint, lighting, road, weather, decor, music, obstacle focus)
- [x] Share result: text plus a 1080 x 1080 image card (Web Share API, clipboard fallback)
- [x] Home: best, Daily button, sound toggle, settings, credits and support link
- [x] Settings: sound, music, reset best (two taps), credits, support (when the link is set)
- [x] Pause button after the first finished run (also Esc or P), Pause overlay with RESUME and HOME
- [x] Owner to provide: public game URL (optional) and the Support link (`LINKS` in src/config.ts):
  Ko-fi link given 2026-11-26, see 1.2.1

Verified: typecheck, 84 unit tests, production build, 0 console errors or warnings, 60 fps in the
rain. Scripted checks: best saved and shown, gap line, daily route identical twice and normal runs
different, settings saved and reset works, pause freezes the run and taps on the pause button are
not balance input, share sends text and the PNG card (clipboard fallback works), all 6
environments render. Simulated players with waves and refills: idle 55 s, novice 66 to 85 s,
tapper 192 to 207 s (combo x3 to x5), bot 400 s plus through all environments. Real Web Share
sheet, real phone and sound still need a manual pass.

## Milestone 6: Polish and QA (done 2026-11-19, live)

- [x] Mobile responsiveness: phone portrait and landscape, small Android, tablet portrait and landscape
  (Home buttons stack or sit side by side by available room; cards grow up to 1.3x on wide screens)
- [x] Hi-DPI crispness: render scale up to 2x with camera zoom; sharp text and vector graphics
- [x] Performance pass: 0.3 ms logic per frame, no object, tween or memory growth in real time
- [x] Accessibility basics: reduced motion, contrast, larger tap area for small links, keys for every action, ARIA label
- [x] Error handling: blocked storage, blocked audio, Canvas fallback, lost WebGL context notice, start failure notice
- [x] Auto-pause when the tab or app is hidden mid-run
- [x] Playtest checklist (PLAYTEST.md)
- [x] Production build 1.0.0 (about 460 KB gzipped), Open Graph tags, `npm run deploy`
- [x] Cloudflare Pages deploy (approved by the owner): https://dont-spill-the-coffee.pages.dev
  (live check on an emulated iPhone: Home ready in 2.5 s over the internet, run and Game Over work,
  share line uses the live URL, assets cached immutable, HTML revalidated, 0 console errors)
- [ ] Owner: real-device pass with PLAYTEST.md, sound check, support link

Verified: typecheck, 84 unit tests, production build, 0 console errors or warnings. Emulated
iPhone (390 x 844 at 3x, touch): canvas 1152 x 2493, real touch tap and hold work, Home ready in
225 ms locally. Layouts checked at 360 x 640, 390 x 844, 768 x 1024, 1024 x 768 and 844 x 390.
Canvas renderer runs at 56 fps; lost WebGL shows and clears the notice; reduced motion has no
shake; hiding the page mid-run opens Pause (also on the first run).

## 1.1: Names, top scorers and clearer coaching (requested 2026-11-24)

- [x] Name entry on first open (HTML dialog, RANDOM, rude-word filter), change it in Settings
- [x] Online top scorer board: all time plus today's daily challenge (Firebase Spark, Firestore
  REST, anonymous sign-in, rules that only let a player raise their own score)
- [x] Top scorer shown on Home, in the run HUD (NEW TOP SCORER!), on Game Over (rank, score to
  beat) and on the TOP 10 screen
- [x] Coaching for the dog, bird and van door: explaining bubble, glowing side with HOLD LEFT /
  RIGHT, learner slow motion, mistake explanations, Game Over tip by cause
- [x] New text follows the device language (Indonesian or English)
- [x] Cloudflare Pages deploy (approved by the owner 2026-11-25): live check shows the name dialog
  in 1.6 s on an emulated phone, the Firestore query answers 200 from the live site, 0 console errors
- [x] 1.1.1 (owner feedback 2026-11-25, the HOLD callout kept showing): bubble, glow, HOLD label,
  slow motion and mistake explanations only while learning an obstacle (2 clean passes); after
  that only the small pad ring, as in 1.0. Checked in the browser for a fresh and a learned save.
- [x] 1.1.2 (owner request 2026-11-25): RANDOM / ACAK name button removed, players type their own
  name. Deployed 2026-11-25 (owner approved); the live site serves the checked bundle.
- [ ] Owner: real-phone pass (keyboard on the name dialog, coaching feel)

Verified: typecheck, 95 unit tests, production build, 0 console errors. Live Firestore checks:
own score can be created and raised, not lowered; other players' entries, bad names, too-high
scores, extra fields, missing server time and wrong daily dates are refused; reads work without
sign-in. Browser (emulated iPhone in Indonesian and English, and 1280 x 720): name dialog
validation and that typing never starts a run, Home pill, TOP 10 tabs and own-row highlight,
rename re-posts the entry, dog / bird / door bubbles and HOLD labels on screen, dog mistake
explanation, Game Over rank, score to beat and door tip. Test entries were deleted afterwards.

## 1.2: Visit and device log (requested 2026-11-26)

- [x] Cloudflare D1 database `dstc-visits` (APAC, free plan) with the `visits` table (`schema.sql`)
- [x] Pages Function `POST /api/visit`: size limit, field cleaning, place from Cloudflare, no IP
- [x] Game sends one visit per page load from Home (after the name dialog on the first open),
  fire and forget, off with `?offline=1`, in debug and on the dev server
- [x] Notice line in the name dialog and in Settings (Indonesian or English)
- [x] Deploy (owner approved 2026-11-26): the live site serves the checked bundle; a ZZTest visit
  landed in D1 with city, region, country and provider filled by Cloudflare, bad JSON is refused
  (400), a GET on `/api/visit` only shows the game page; the test row was deleted
- [x] 1.2.1 (owner request 2026-11-26): SUPPORT THE DEVELOPER in Settings opens
  https://ko-fi.com/freebenchtools/tip/ (Settings only, not on Game Over). Checked in the browser:
  the button sits under the data notice with room above CLOSE, a tap opens the Ko-fi page in a
  new tab, Game Over still shows only SHARE and TOP 10.
- [x] 1.2.2 (owner request 2026-11-30): Settings shows SUPPORT THE DEVELOPER with two buttons,
  KO-FI and TRAKTEER (https://trakteer.id/fikarsuwardi/tip). The panel grows to fit the row and
  stays centered. Checked in the browser at 1024 x 768 and 375 x 812 (Indonesian): both buttons
  open the right page in a new tab, CLOSE keeps its gap, no console errors.

Verified: typecheck, 104 unit tests (cleaning, the function against the columns of `schema.sql`,
error paths), production build, Wrangler bundles the function, the INSERT runs on a local D1 with
the real schema. Browser (emulated phone, Indonesian): notice in the name dialog and in Settings
above CLOSE, one POST to `/api/visit` per load, a device id is kept, no new console errors.

## 1.3: Player reviews (requested 2026-12-02)

- [x] Request body, score check and answer mapping in `src/online/review.ts` with unit tests;
  last sent review in `dstc:review`
- [x] Settings: WRITE A REVIEW / EDIT REVIEW only after the first run, panel reflows (checked in a
  browser at a short landscape desktop and at 375 x 812)
- [x] Review dialog: score required, text, name or anonymous, offline message, `?offline=1`,
  failure keeps the text, thank-you after sending, Settings stays open underneath
- [x] Taps on the dialog never reach the Settings buttons under it (Phaser also listens on the
  window; the dialog stops mouse and touch events)
- [x] Deployed (owner request covers it) and checked live on 2026-12-02 at 1280 x 800 and 375 x 812:
  the review reached the report, the button then said EDIT REVIEW, sound settings unchanged, no
  popup opened, offline kept the text, a run still plays. Test rows deleted afterwards
- [x] 1.3.1 on 2026-12-02: the name dialog had the same tap-through as the review form had: in
  Settings a tap on the name field pressed RESET BEST under it (two taps reset the best score).
  It now stops mouse and touch events like ReviewDialog. Reproduced on the live 1.3.0, then
  checked fixed at 1280 x 800 and 375 x 812: first-visit name on Home, Settings name field,
  Cancel and OK press nothing underneath, the best score stays, the Settings buttons still work

Verified: typecheck, 115 unit tests, production build; in a browser (desktop and 375 x 812,
English and Indonesian) against a local copy of the report server: sent, edited, offline, no new
console errors, a run still plays.

## 1.4: Player count on Home (requested 2026-12-02)

- [x] `src/online/players.ts` (milestone check, line in both languages, one GET per page load) and
  `save.players` (`dstc:players`, never goes down), with unit tests
- [x] Home: under the tagline on tall screens, under the credits link on wide ones; checked in a
  browser at 375 x 812 (English) and 1280 x 720 (Indonesian) with a stored 400, no console errors.
  Hidden below 100 players (the live game has 10 on 2026-12-02)

## 1.4.1: Ko-fi tip page (requested 2026-12-05)

- [x] KO-FI in Settings opens https://ko-fi.com/freebenchtools/tip/ (the tip form directly)
  instead of the full Ko-fi page

## 1.4.2: Times played on Home (requested 2026-12-07)

- [x] The player count line also says how many times the game was played, "Played by 500+
  people, 900+ times" ("Dimainkan 500+ orang, 900+ kali"), from `main` in the same report
  address, kept in `dstc:plays` and never lowered. Each number shows only from 100. Unit tests
  for every mix of the two numbers in both languages and for the stored number

## 1.5.0: TODAY from normal runs, Daily Challenge removed (owner decision 2026-12-07)

The TODAY tab was always empty: it only held Daily Challenge scores, and from 25 Nov to 7 Dec
2026 there was one (Player99, 775 m on 2 Dec). The owner chose "TODAY dari main biasa" and
"hapus aja daily challenge".

- [x] Every normal run counts for TODAY: the day's best (`save.todayBest`, kept under the old
  `dstc:daily` key) is posted to `daily/{local date}/scores` when it beats what was posted that
  day, next to the all-time best. Same Firestore path and rules, so no rules deploy
- [x] Daily Challenge removed: Home button and NEW ROUTE TODAY badge, D key, daily route seed
  (`dailySeed`, `hashString`), DAILY tag in the run, the date line on Game Over, the share line
  and the share card. No Daily Challenge text left in either language
- [x] Home: PLAY, then best and the credits link (one row under PLAY on wide, short screens, with
  the player count centered below)
- [x] Game Over ranks a new best on ALL TIME and any other run on TODAY ("YOU ARE #1 TODAY!" /
  "KAMU #1 HARI INI!" is new), and TOP 10 opens that tab
- [x] Old saves load: best, name, anonymous sign-in and posted scores are kept (unit test with a
  1.4 save)
- [x] Checked in a browser (localStorage never edited by hand, no name sent, so nothing was
  written to the live board): desktop 1024 x 768 English, 375 x 812 and 844 x 390 Indonesian.
  The TODAY tab reads the live board (2 Dec shows Player99 775 m, 7 Dec is still empty), a new
  best shows the ALL TIME rank, a shorter run the TODAY rank, no console errors from the game

## 1.6.0: optional location card (owner request 2026-12-08)

- [x] First Game Over of a page load: a small card asks for a rough location (NO / SURE, TIDAK /
  BOLEH), beside the result on wide screens, above it (the result moves down) on narrow ones
- [x] Only after SURE the browser asks for permission; the position goes once to laporan-game
  `/api/lokasi`, rounded to 2 decimals, live site only; any answer is kept in `dstc:location`
- [x] Not on itch.io or without geolocation; PLAY AGAIN, HOME or TOP 10 hide an unanswered card
- [x] `dataNotice` mentions the rough location in both languages
- [x] Unit tests for the body, rounding, hosts, the saved answer and the text; checked in a browser
  with `?offline=1&debug=1` (localStorage never edited by hand, each answer on its own fresh
  localhost origin): 375 x 812 Indonesian (TIDAK, no card after a reload), 1280 x 800 English
  (SURE, permission asked with the right options, nothing sent from localhost), landscape
  812 x 375 Indonesian (beside the result, TOP 10 hides it), Settings fits on 375 x 812

## 1.7.0: Christmas theme (owner request 2026-12-14)

- [x] Season 1 December to 6 January by the local date, `?xmas=1` / `?xmas=0` for testing; outside
  it the game is unchanged (no textures, no Settings row)
- [x] Snow on roofs and the near curb, string lights with a glow (brighter at night), falling snow
  except on the rainy street, all behind the gameplay objects
- [x] Santa hat, candy cane cup walls, lid band with holly, garland on the cafe awning,
  MERRY CHRISTMAS / SELAMAT NATAL ribbon on Home
- [x] Bell melody, sleigh bells and a bell chime at every 100 m (Web Audio only)
- [x] CHRISTMAS ON / OFF in Settings (season only), kept in `dstc:xmas`; 1.6 saves keep every key
  and read as ON (unit tests)
- [x] Skyline texture identical to 1.6.0 after moving its layout to `src/art/skyline.ts` (same
  pixel hash)
- [x] Checked in a browser with `?offline=1&debug=1` on localhost: 360 x 780 and 360 x 640
  Indonesian, 1280 x 800 English; Home, Settings (switch off, reload, on), a run on the morning,
  rainy (no snow) and night streets, the awning, Game Over; `?xmas=0`; reduced motion (no snow,
  steady lights); no console errors
- [ ] Not checked on a real phone yet

## 1.7.1: no more one-year cache (owner approved 2026-12-23)

- [x] `public/_headers` removed and build files moved from `assets/` to `app/`: a player who opened
  the site seconds after a deploy could keep a blank page for a year (see README, Cloudflare Pages)

## Backlog (after 1.0)

- Draw code textures at 2x for fully sharp art on high-DPI phones
- Texture atlas for the code-drawn art (fewer texture switches)
- Open Graph image once the public URL is known
- Shopping cart and cardboard box obstacles

## Not in scope (unless the owner asks)

- Ads, login, IAP, skins, multiplayer, story, achievements, analytics (leaderboard added in 1.1,
  private visit and device log in 1.2, private player reviews in 1.3)
