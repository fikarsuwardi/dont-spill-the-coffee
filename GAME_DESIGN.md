# DON'T SPILL THE COFFEE: Game Design

> Tagline: **Deliver the coffee. Don't spill it.**

Status: living document. Numbers marked *(tune)* are starting values to be adjusted in playtests.

---

## 1. Pillars

1. **Readable in 3 seconds.** One cup, one thumb, two halves of the screen.
2. **Playable in 3 seconds.** PLAY is the biggest thing on the home screen. No tutorial screen.
3. **The coffee is the star.** It sloshes, tilts, bubbles and spills. Every mistake is visible in the cup.
4. **Fail fast, retry faster.** Restart in under 1 second, one tap.
5. **Something new every few seconds.** See the anti-boredom cadence in section 11.

## 2. Concept

Milo, an overconfident coffee courier, runs automatically through a chaotic city holding an
oversized cup of coffee. The player never steers Milo. The player only controls the **tilt of the
cup**. Every obstacle pushes the cup in a different way, and the player must counter it.

The run ends when:

- the coffee is fully spilled (**SPILLED!**), or
- the cup hits a major obstacle and falls (**CUP DROPPED!**).

## 3. Core loop

1. Tap PLAY.
2. Milo starts running immediately.
3. Hold the left or right half of the screen to tilt the cup.
4. Obstacles disturb the cup. Counter them.
5. Too much tilt or a bad hit spills coffee.
6. Survive as far as possible.
7. On failure, tap anywhere to run again.

Target: first run lasts 30 to 90 seconds. A new player survives at least 15 seconds.

## 4. Controls

| Input | Action |
|---|---|
| Hold left half of screen | Tilt cup left (back, toward Milo) |
| Hold right half of screen | Tilt cup right (forward, away from Milo) |
| Release | Cup eases back toward neutral |
| Left Arrow / A | Tilt left |
| Right Arrow / D | Tilt right |
| Tap anywhere on Game Over | Restart |
| Space / Enter | Press the main button on Home and Game Over |

Rules:

- Multi-touch: the **most recently pressed** side wins. Releasing it falls back to the other side if
  it is still held.
- Sliding a finger across the middle switches sides.
- Window blur or tab switch releases all inputs (no stuck keys).

## 5. Cup physics (Milestone 3)

The cup is a damped spring with player torque, so it feels like liquid with momentum.

```
angularAccel = input * PLAYER_TORQUE
             - tilt * RETURN_SPRING
             - angularVel * DAMPING
             + obstacleTorque + runWobble
angularVel += angularAccel * dt
tilt       += angularVel * dt   (clamped to +/- MAX_TILT)
```

| Parameter | Value *(tune)* | Meaning |
|---|---|---|
| `PLAYER_TORQUE` | 600 deg/s^2 | While a side is held |
| `RETURN_SPRING` | 15 /s^2 | Natural frequency about 3.9 rad/s |
| `DAMPING` | 6.2 /s | Damping ratio 0.8: a little slosh, no endless wobble |
| Hold angle | about 40 deg | Torque / spring: a held press always ends up spilling |
| `MAX_TILT` | 70 deg | Hard clamp |
| `SAFE_TILT` | 15 deg | No spill below this |
| Spill rate | `35%/s * ((abs(tilt) - SAFE) / (MAX - SAFE))^1.5` | Grows with severity and duration |
| `PERFECT_TILT` | 5 deg | Window for PERFECT bonuses |
| Coffee | 100 units | 0 = SPILLED! |

**Running drift.** A slow, smooth disturbance (deterministic in distance) pushes the cup around all
the time. Left alone, the cup wanders to about 20 deg, so the player must keep balancing: this is
the core of the game. A small fast jitter on top keeps the coffee alive. Both grow a little with
speed.

**How the numbers were chosen.** Four simulated players were run through the real game with
obstacles: idle (never touches), novice (0.25 s reaction, holds until the cup is back inside 10
deg), tapper (0.25 s reaction, taps against the tilt only while it grows) and a perfect bot. With
the values above: idle dies at the first car door (about 60 s, it loses most coffee to the dog and
the bird), novices last 73 to 91 s, tappers 155 to 193 s, the bot about 250 s. A first draft with a
much stronger torque made novices over-correct and spill out in 12 s.

- The coffee **surface stays level with the world** while the cup rotates (the coffee keeps its
  volume), lags a little behind fast moves (slosh) and ripples on every impulse. Foam bubbles drift
  on top. This is how the player reads the danger before any number moves.
- Spilling pours brown drops from the low rim; impacts throw a burst.
- Leaning back pushes the cup forward so it never swings over Milo's face, and his arm stretches
  to keep holding it.
- Coffee level is shown inside the cup and in a small meter under the distance. The meter turns red
  and pulses under 25%.

## 6. Obstacles

Milo traverses every obstacle automatically (hops, steps, ducks). The player's job is to handle what
the obstacle does **to the cup**. Each obstacle tests a different balance skill.

| # | Obstacle | What it does to the cup | Skill tested | Failure |
|---|---|---|---|---|
| 1 | Speed bump | Vertical jolt. Spill burst scales with tilt at the moment of contact. | **Be level** at a precise moment | Coffee loss |
| 2 | Pothole | Milo dips. Strong forward (right) kick. | **Pre-lean back** just before it | Coffee loss |
| 3 | Open manhole | Milo leaps. Takeoff kicks the cup back, landing kicks it forward. | **Two-beat counter** (right, then left) | Bad landing (tilt over 45 deg) = CUP DROPPED |
| 4 | Puddle | Slippery: input is 1.8x stronger, return-to-neutral drops to 30%, small random slips. | **Feather taps**, fine control | Coffee loss |
| 5 | Dog crossing | Dog crouches, then jumps at the cup. Hold left at the jump so Milo lifts the cup away. | **Hold away, then recover** (holding too long spills) | Bump = 20% coffee loss plus a kick |
| 6 | Construction cones | Row of 3 to 5 cones. Milo weaves, each cone gives an alternating kick on a beat. | **Rhythm** alternation | Coffee loss |
| 7 | Parked car door | Van rocks (telegraph), then a tall door swings open at head height. Hold right while passing so Milo ducks under it. | **Risky lean**: accept a little spill to survive | Hit = CUP DROPPED |
| 8 | Bird flying low | Bird lands on one side of the rim for 2 to 3 s, adding constant weight. | **Sustained counter-force** | Coffee loss |

Major obstacles (can end the run instantly): open manhole, parked car door.

### Leaning is also posture

- Holding **right** (and leaning forward) makes Milo crouch: head, body and cup drop lower. This is
  how he ducks under the car door.
- Holding **left** lifts the cup up and away (used against the dog).
- The dog and door rules check the **press**, not the angle. With an angle rule the running drift
  could, at the wrong moment, cancel the player's torque and make a correct press fail. The press
  still tilts the cup, so the cost of spilling stays.

### Milestone 3 effect numbers *(tune)*

| Obstacle | Effect |
|---|---|
| Speed bump | Tilt at contact under 5 deg: PERFECT; under 12 deg: STEADY. Otherwise lose `3% + 0.55% per deg over 12`, plus a small slosh |
| Pothole | Forward kick of 240 deg/s on entry |
| Open manhole | Takeoff kick -150 deg/s, landing kick +180 deg/s; landing over 45 deg drops the cup |
| Puddle | Player torque x1.8, return spring x0.3, slip torque up to 450 deg/s^2 |
| Dog | Hint 0.75 s before the jump; not holding left: lose 20% and a +120 deg/s kick |
| Cones | Kicks of 110 deg/s, back, forward, back |
| Car door | Hint from 0.75 s before the door until past it; not holding right: CUP DROPPED |
| Bird | Perches on the front or back rim for 13 m, pulling with 560 deg/s^2 |

### Contact detection

Collision is detected on the distance axis, which is exact for a side view and frame-rate
independent:

- Milo has two hit zones that move with him: **body** (0.3 m either side of his feet) and **cup**
  (1.1 to 2.1 m ahead of his feet, where he holds it).
- Every obstacle declares zones in meters from its start, each aimed at the body or the cup.
- Each frame the zones are tested against Milo's swept zone (previous to current distance), so a
  fast frame can never skip an obstacle. A zone reports `enter`, `stay` and `exit`.
- Ground obstacles (bump, pothole, manhole, puddle, cones) and the car door hit the **body**. The dog
  and the bird go for the **cup**.

### Milestone 2 rules (before coffee exists)

| Obstacle | Milestone 2 behaviour |
|---|---|
| Speed bump | Milo hops over it |
| Pothole | Milo dips into it |
| Open manhole | Milo leaps over it. Landing with tilt over 45 deg: **CUP DROPPED** |
| Puddle | Milo runs through it |
| Dog | Crosses the street and jumps at the cup (effect added in Milestone 3) |
| Cones | Milo weaves in front of and behind the cones |
| Car door | Van rocks, door opens, the right pad pulses as a hint. Not ducking while passing: **CUP DROPPED** |
| Bird | Swoops down to the cup and flies off |

Milestone 3 adds the cup effects from the table above on top of the same contact hooks.

### Obstacle introduction

Each type unlocks at a distance and is shown once as soon as it unlocks, so a new type appears about
every 10 s at the start: speed bump and pothole at 0 m, cones 60 m, puddle 120 m, bird 180 m, dog
240 m, open manhole 300 m, car door 360 m *(tune)*. After its introduction a type is picked by
weight, never three times in a row. The first obstacle comes at 30 m. Gaps are 3 to 4.5 s at the
current speed, plus 1.2 s after a major obstacle.

Telegraphing: every obstacle is visible at least 1.2 s *(tune)* before contact at the current speed,
with a readable silhouette and a short wind-up (car rocks, dog crouches, bird shadow).

Later variants (after MVP, also used as props): shopping cart (rolling, sustained drift), cardboard
boxes (stumble, random-direction kick).

### Coaching for the dog, bird and van door (added 2026-11-24)

Players said these three were unclear: they are the only obstacles that need a specific press, and
the 1.0 hint (a ring pulsing on a small pad, only 0.75 s before contact; nothing for the bird) was
easy to miss. Each one now reports a coaching request (side to hold, game seconds until the press)
and `src/ui/Coach.ts` shows it:

| Obstacle | Press | "Ready" bubble | "Now" |
|---|---|---|---|
| Dog | hold LEFT at the jump (lifts the cup away) | "A dog will jump at the cup! When it jumps: HOLD LEFT" | from 0.75 s before the jump |
| Van door | hold RIGHT until past the door (duck) | "A van door is opening! HOLD RIGHT to duck under it" | from 0.75 s before the door until past it |
| Bird | hold the side away from the bird (front rim: LEFT, back rim: RIGHT) | "A bird wants to sit on the cup! It pulls the cup: hold the other side" | while it sits on the rim |

- **Ready**: a speech bubble under the HUD from 2.8 s before the press, with a tail pointing at the
  obstacle.
- **Now**: the side to hold glows (orange gradient from the screen edge), a big "HOLD LEFT!" with a
  short line under it sits right above that pad, and the pad ring pulses.
- **Learning**: all of the above (and a slow motion, 0.45x eased, from 1.2 s before the press until
  0.6 s after it) only shows until the player handled that obstacle right `COACH.learnCount` (2)
  times (dog dodged, door passed, bird left with under 8% lost). Stored in save data. After that
  only the small pad ring pulses, as in 1.0 (changed 2026-11-25: the owner found the permanent
  "HOLD LEFT!" annoying). Slow motion changes only time, never distances, so a seed always gives
  the same route.
- **Mistakes**: while learning, a dog hit or spilling toward the bird shows a one-line explanation
  in the bubble. The Game Over card always shows a tip for the cause (van door, manhole landing,
  dog, bird, or plain spilling).
- Text follows the device language (Indonesian or English, see section 14b).

## 7. Difficulty: waves, not a ramp

One cycle is 40 s:

| Phase | Length | Content |
|---|---|---|
| Easy | 10 s | Single obstacles, one every 3.5 to 4.5 s |
| Moderate | 10 s | One every 2.5 to 3.5 s, occasional pairs |
| Recovery | 5 s | No obstacles. STEADY praise. Refill drip chance. |
| Hard | 15 s | +15% temporary speed, one every 2 to 3 s, multi-part sequences |

After each cycle, intensity +1: gaps -8% (floor 60%). Moderate and hard phases sometimes send a
quick pair (the second obstacle 1.3 to 1.8 s after the first, never right after a major one); the
chance is 25% in moderate and 40% in hard. The base speed keeps rising through the distance curve
below (about +1 m/s per cycle early on, flattening later), which replaces the fixed +0.6 m/s step.
Phases are laid out on the distance axis (each lasts its seconds at the speed of that stretch), so
a route stays identical on every device. Speed changes blend over 15 m.

Speed *(tune)*: start 5.5 m/s, cap 13 m/s. 1 m = 60 world px. The base curve is distance-based:
`speed = 5.5 + 7.5 * (1 - exp(-distance / 1400))`, which gives about 6.0 m/s at 100 m, 6.9 at 300 m,
8.0 at 600 m and 9.6 at 1000 m. Waves (Milestone 5) modulate on top of it.

**Obstacle spawning is distance-based, not time-based**, so a seed gives the same route on every
device and frame rate.

New personal best: 0.8 s of 0.6x slow motion with a **NEW BEST!** burst (once per run).

## 8. Scoring

Approved: **one number, in meters**.

- +1 m per meter travelled.
- Bonuses are awarded as bonus meters, multiplied by the combo:
  - **PERFECT**: obstacle crossed with tilt under 5 deg at the key moment: +10
  - **STEADY**: obstacle crossed with no coffee lost: +3
  - **SO CLOSE** (near miss): +15. The press for the dog or the door started less than 0.3 s
    before contact, or a manhole landing between 35 and 45 deg (just under the drop limit).
- Milestone 3 rules: bump PERFECT if level at contact. Pothole, puddle and cones: nothing spilled
  during the pass is STEADY, and PERFECT if the cup also stayed within 8 deg (cones 10 deg).
  Manhole: clean leap is STEADY, PERFECT with a level landing. Bird: PERFECT if nothing spilled
  while it perched. Dog dodged and door passed are STEADY (the press always costs a little coffee).
- **Combo**: 5 clean obstacles in a row (each one that earned PERFECT, STEADY or SO CLOSE) gives
  x2. Every further 5 gives +1 (x3, x4, ...), cap x5 *(tune)*. The multiplier applies to the
  bonus from the next obstacle on. It breaks on any impact loss, or when more than 3% spills between
  two clean obstacles. Spill while following a pad hint, and for 0.8 s after it, does not count:
  doing what the game asks must not cost the combo.
- Simulated players (section 5) reach: novice x1, tapper x2 to x4, perfect bot x5.

This keeps the share line simple: "I delivered 412 m without spilling my coffee."

## 9. Coffee meter and pickups

- The coffee level is visible **inside the cup** (cross-section style: white walls, brown coffee).
- A small coffee meter sits at the top of the screen.
- Refill pickup: a striped cafe awning on the far sidewalk drips coffee where the cup passes. Stay
  level (within 10 deg) while passing under it to catch +20% (REFILL pop). At most one per cycle,
  only in Recovery phases (50% chance in the first cycle, 70% later). The game never depends on it.

## 10. Feedback

| Event | Visual | Audio | Haptic |
|---|---|---|---|
| Running | Step bounce, coffee ripples and foam | Soft footstep ticks, music loop | none |
| Spill | Drops pour from the low rim | Slosh every 0.15 s, louder when faster | none |
| Impact loss (dog, bump) | Burst, "-20%" in red, screen shake, squash on Milo, meter pop | Splash | Medium buzz |
| Landing (hop, leap) | Squash punch, small shake after a leap | Thud | none |
| PERFECT / STEADY / SO CLOSE | Floating word with the bonus, squash pop (quick words stack) | Chime / blip / whoosh | Tick on SO CLOSE |
| Combo up | "COMBO x3" banner, "x3" badge next to the distance | Rising arpeggio, higher per level | Tick |
| Combo lost | Badge shrinks away | Falling blip | none |
| Milestone (every 100 m) | "100 m!" pop (flags and confetti in Milestone 5) | Fanfare blip | Tick |
| Telegraphs | Van "!", dog crouch, bird swoop | Alert ping, bark, coo, leap whoosh | none |
| Cup dropped | "BONK!", cup flies, big shake | Crash | Double buzz |
| Game over | Overlay pops in, music ducks | Sad descending tones | Long buzz |

All sound is synthesized with Web Audio (`src/audio/AudioEngine.ts`): an original I - V - vi - IV
loop in C major at 108 BPM and about 17 short effects. The audio context starts on the first tap or
key press (browser rule) and pauses while the tab is hidden. Phaser's own audio is disabled.
Haptics use `navigator.vibrate` where supported (Android). iOS Safari ignores it silently.

## 11. Anti-boredom cadence

| Every | Something new | Provided by |
|---|---|---|
| 0.5 to 1 s | Coffee slosh, step bob, steam puff, footstep tick | Cup physics, Milo animation |
| 3 to 5 s | An obstacle or skill moment | Wave spawner |
| 10 to 15 s | Tempo change, new obstacle type or speed step | Wave phases |
| 20 to 30 s | Reward, milestone or visual change | 100 m flags, combo banners, refill drip |
| 30 to 60 s | Environment change | Environment progression |

## 12. Environment progression

At average speed one environment lasts roughly 40 to 50 s. After the last one the route loops with
higher intensity.

| # | Environment | Starts at *(tune)* | Palette and lighting | Road pattern | Obstacle focus | Ambient |
|---|---|---|---|---|---|---|
| 1 | Morning city | 0 m | Soft blue sky, warm sun | Clean dashed lane | Bump, pothole, cones | Birds, light traffic |
| 2 | Busy street | 300 m | Brighter, busier skyline | Double yellow line | + dog, car door | Horns, chatter |
| 3 | Construction zone | 650 m | Dusty orange haze | Hazard stripes, patches | + manhole, many cones | Jackhammer rhythm |
| 4 | Rainy street | 1000 m | Grey blue, rain streaks | Wet reflections | Puddles, birds | Rain loop |
| 5 | Night neon street | 1400 m | Dark purple, neon rim light | Glowing lane lines | Everything, faster | Synth pad |
| 6 | Surreal dream route | 1850 m | Pastel gradient, floating cups | Checkerboard | Mixed, playful skins | Dreamy chimes |

Background layers are always less saturated than gameplay objects.

Implementation: each environment blends in over 1.4 s (sky gradient, skyline tint, cloud alpha,
lighting over the background only, road pattern cross-fade). The name pops under the HUD (BUSY
STREET, ...). Night adds neon signs and lit windows, the rainy street adds rain streaks and a rain
hiss, the dream route adds floating pastel cups. The music switches to the environment's variant
(tempo, key, major or minor feel, lead sound, hats) at the next bar. Obstacle focus multiplies the
pick weights (for example cones x3 in the construction zone, puddles x3 in the rain).

## 12b. Christmas theme (added 2026-12-14, 1.7.0)

Owner request 2026-12-14 ("update game dont spill coffee dengan tema natal"), plan approved the
same day. Looks and sound only: routes, obstacles, rules, physics and scores are exactly the same.

- When: 1 December to 6 January by the device's local date, fixed at page load
  (`src/systems/christmas.ts`). Outside it the game boots exactly as before (no theme textures, no
  switch in Settings). `?xmas=1` and `?xmas=0` force the season on or off for testing.
- Switch: CHRISTMAS ON / OFF (TEMA NATAL NYALA / MATI) in Settings, under MUSIC, only in the season.
  Stored in its own key `dstc:xmas` (only an explicit OFF is stored as false), so older saves and
  the sound settings are untouched. RESET BEST keeps it. Switching updates Home at once.
- Street: snow on every roof and rooftop box, string lights on every building (a soft glow that
  twinkles, brighter on the night street), snow piled on the near curb, falling snow behind all
  gameplay objects that drifts with the scenery. The rainy street keeps its rain (no snow there).
  The overlays use the same seeded skyline layout as the buildings (`src/art/skyline.ts`).
- Milo: a Santa hat over the helmet; candy cane stripes on the cup walls only (the coffee stays
  easy to read) and a red lid band with a holly sprig.
- Cafe awning (refill pickup): snow and a garland with baubles.
- Home: a red "MERRY CHRISTMAS" ("SELAMAT NATAL") ribbon on the logo.
- Sound (Web Audio, no files): the same song with a bell melody and sleigh bells instead of hats;
  the 100 m flag rings a bell chime.
- Reduced motion: no falling snow and no twinkle; the static decorations stay.
- Cost: the frame time on a 360 x 780 view went from about 4.0 to 4.4 ms (median, stepped frames),
  the JS bundle grew by about 3 KB gzip.

## 13. Daily challenge (removed in 1.5.0)

From 1.0 to 1.4 Home had a DAILY CHALLENGE button: one fixed route per local date with its own
best and the TODAY board. Hardly anyone played it (one score from 25 Nov to 7 Dec 2026), so the
TODAY board stayed empty. The owner decided on 2026-12-07 to remove the mode (button, badge, D
key, daily route and its text) and fill TODAY with normal runs instead (section 14b). Every run
uses a random seed.

## 14. Screens

1. **Home**: logo, Milo holding coffee, large PLAY, best distance, sound
   toggle, support / credits link, and from 100 players a rounded player count (section 14e).
2. **Gameplay**: distance at top center, coffee meter at top, combo when active. Pause button only
   after the player has finished at least one run.
3. **Game Over**: SPILLED! or CUP DROPPED!, distance, best, "You were X m from your best.", the
   player's rank (ALL TIME after a new best, TODAY otherwise, since 1.5.0), big PLAY AGAIN, Share,
   TOP 10 (opens that board). (Support is in Settings only, owner decision 2026-11-26.)
4. **Share result**: text plus a generated image card. Web Share API when available, otherwise copy
   to clipboard. Includes the game link.
5. **Settings**: name, sound, music, reset best, WRITE A REVIEW (after the first run, section
   14d), credits. Never blocks gameplay.
6. **Name** (added 2026-11-24): an HTML dialog on the first open ("WHAT'S YOUR NAME?"). The player
   types their own name (the RANDOM button was removed in 1.1.2 at the owner's request). 2 to 12 characters (letters, digits, space, `.`, `_`, `-`), rude
   words in English and Indonesian are refused. Change it later in Settings.
7. **Top scorers** (added 2026-11-24): ALL TIME and TODAY (best normal runs of the local day) tabs with the 10 best
   names; the player's row is highlighted, or their rank shows below when they are not in the top
   10. Opened from the trophy on Home, the top scorer pill on Home, T, or TOP 10 on Game Over.

## 14b. Online top scorer board (added 2026-11-24)

Requested by the owner to make the game more competitive. Decisions: an all-time board plus one
TODAY board per local date (the daily challenge's until 1.4, normal runs since 1.5.0), names visible to everyone, Firebase Firestore on the free Spark
plan, text follows the device language (Indonesian on Indonesian devices, English otherwise; the
1.0 text stays English).

- Firebase project `dont-spill-the-coffee` (personal account), Firestore in `asia-southeast2`,
  anonymous sign-in. The client talks to the REST APIs directly (no Firebase SDK, about 6 KB).
- Data: `scores/{uid}` and `daily/{YYYY-MM-DD}/scores/{uid}`, each `{ name, score, updatedAt }`.
  Since 1.5.0 every normal run counts for both: the all-time best goes to `scores`, the day's best
  (`dstc:daily`, kept from the daily challenge so old saves load) to `daily/{date}`. The path and
  the rules stayed the same, so no rules deploy was needed.
- `firestore.rules`: anyone can read; a player can only write their own entry, only with exactly
  those fields, a valid name, a whole score from 1 to 100000 and the server time, and a score can
  only go up. Nothing can be deleted from the client.
- The anonymous account is created the first time the player has a score to post. A best is posted
  when it beats what the board already has (`dstc:synced`), so offline runs are posted later.
- Reads are cached for a minute and Home asks only for the #1, to stay inside the free daily quota
  (50,000 reads, 20,000 writes). When the quota is used up or the player is offline, the board
  just hides and the game works as before; nothing is ever billed.
- Shown: Home (the #1 replaces the tagline), the run HUD (#1 under BEST, "NEW TOP SCORER!" when it
  is passed), Game Over (your rank and the score to beat) and the Top scorers screen.
- Known limit: scores are posted by the game itself, so a determined cheater could post a fake
  score up to 100000. Moderation (deleting an entry) is done in the Firebase console.

## 14c. Visit and device log (added 2026-11-26)

Requested by the owner to learn which devices people play on and roughly where they are.
Decisions: approximate city from the network (no permission prompt), one record every time the
game is opened, stored privately (never shown on the boards), read by the owner by asking Claude.

- One `POST /api/visit` per page load, sent from Home once the player has a name (on the first
  open: right after the name dialog). Fire and forget: a failure is ignored and never retried, and
  the game never waits for it. Not sent with `?offline=1`, `?debug=1` or from the dev server.
- Sent by the game: a random device id (`dstc:device`, made by the game, not a fingerprint), the
  player name and uid when known, the game version, the user agent, phone model and Android version
  (User-Agent Client Hints: Chromium browsers only, empty on iPhone), language, platform, time zone,
  screen and window size (CSS pixels), CPU cores and memory in GB (Chromium only).
- Added by the server: the time (UTC) and city, region, country and internet provider from
  Cloudflare (`request.cf`). The IP address is not stored.
- Storage: Cloudflare D1 database `dstc-visits` (free plan, 100,000 writes a day), table `visits`
  in `schema.sql`. The Pages Function `functions/api/visit.ts` rejects bodies over 4 KB, trims
  every field (`src/online/visitRecord.ts`, unit tested) and inserts one row. Nothing can be read
  back over the web. The Firestore quota of the boards is not touched.
- Players are told in one line in the name dialog and in Settings (Indonesian law UU PDP asks for
  notice): the game records the device type and approximate city for statistics.
- Reports: Claude queries D1 with `wrangler d1 execute dstc-visits --remote --command "..."`.
  Times are UTC; WIB is 7 hours later.
- Known limits: a city read from mobile data is often the carrier's hub (often Jakarta), and
  anyone could post fake rows (no sign-in), which only affects the statistics.

## 14d. Player reviews (added 2026-12-02, 1.3.0)

Requested by the owner to hear what players think. Decisions: score 1 to 10 (required), text
(optional, up to 1000 characters), a name or anonymous; only the owner reads them, never shown
publicly; the only entry point is Settings, and only after the first finished run.

- Settings shows WRITE A REVIEW once `save.playedOnce` is set (EDIT REVIEW after one was sent). No
  pop-ups, nothing on Game Over, nothing during a run.
- The form is an HTML dialog (`src/ui/ReviewDialog.ts`) like the name dialog: ten score buttons
  (a radio group), a text area, the name (prefilled) with "Send anonymously", a hidden honeypot
  field for bots and a note that only the developer reads reviews and that sending again replaces
  the earlier one.
- Sent with `fetch` to `https://laporan-game.pages.dev/api/review` (the owner's report site, its
  own project), JSON as plain text so there is no CORS preflight: game, device id, score, text,
  name, anonymous, version, language and the honeypot. 204 saved, 429 too many right now, anything
  else (or a failed request) could not send. Offline or `?offline=1`: nothing is sent and the
  form says so. What the player typed is never cleared on failure.
- One review per device and game; sending again replaces it. The server stores no IP. The last
  sent review is kept in `dstc:review` to prefill the form.
- The server accepts only https://dont-spill-the-coffee.pages.dev, so local builds always fail to
  send (expected).

## 14e. Player count on Home (added 2026-12-02, 1.4.0)

Requested by the owner: players see how many people have played. Decisions: always visible on
Home, rounded down to a milestone (100+, 200+ ... 900+, then 1,000+, 2,000+ ... then 10,000+ ...),
nothing below 100 players.

- "Played by 400+ people" / "Sudah dimainkan 400+ orang" (device language, `playedBy` in
  `src/i18n.ts`), white with the ink outline, under the tagline (or the top scorer pill) when there
  is room above Milo's head, otherwise under the credits link, otherwise hidden.
- One `GET https://laporan-game.pages.dev/api/pemain?game=dont-spill-the-coffee` per page load,
  never waited for. The owner's report site counts unique devices in `dstc-visits` (no bots, no
  `ZZTest` rows), recounts at most once an hour and only ever returns the rounded number. The
  game keeps the last one in `dstc:players` so it shows at once and offline; it never goes down.
- Since 1.4.2 (owner request 2026-12-07) the line also says how many times the game was played
  (visits, `main` from the same address, kept in `dstc:plays`): "Played by 500+ people, 900+
  times" / "Dimainkan 500+ orang, 900+ kali" (`playedByTimes`), or `playedTimes` when only that
  number has reached 100. Each number shows only from 100 and never goes down.

## 14f. Optional location card (added 2026-12-08, 1.6.0)

Requested by the owner (relayed 2026-12-08) for more accurate player locations than the city from
the network, as an optional extra. Decisions: the browser's location permission, asked only after
the player agrees on a small card; rounded to about 1 km; never required, never repeated.

- The first Game Over of a page load shows a small HTML card (`src/ui/LocationCard.ts`) 0.7 s after
  it pops in: "Mind telling us roughly where you are? Only for player statistics, stored roughly to
  about 1 km." / "Boleh tahu kira-kira lokasimu? Hanya untuk statistik pemain, disimpan kasar
  sekitar 1 km." with NO / SURE (TIDAK / BOLEH). Never during a run, never on Home.
- Placement: in the top left corner beside the result when there is room, otherwise across the top
  with the Game Over card moved below it (`GameOverScene.layout`). Taps and keys on the card never
  reach the game. PLAY AGAIN, HOME or TOP 10 without answering hide it until the next page load.
- Only after SURE: `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy` false, a
  15 s timeout and a fix up to a day old. The position is cut to 2 decimals and posted once, as
  JSON in plain text (no CORS preflight), to `https://laporan-game.pages.dev/api/lokasi`:
  `{game, device, lat, lon, akurasi}` with the visit log's device id (`dstc:device`). Nothing is
  read back; a refused permission or failed request is ignored.
- Any answer is kept in `dstc:location` (`save.locationAnswer`) and the card never shows again.
- Not on itch.io (`html-classic.itch.zone`) or without `navigator.geolocation`. Sent only from
  https://dont-spill-the-coffee.pages.dev, never with `?offline=1`, `?debug=1` or from the dev
  server (the card still shows there, for testing).
- The notice in the name dialog and Settings (`dataNotice`) says the rough location is recorded
  only if the player allows it.

## 15. Art direction: Chunky Cartoon Coffee Chaos

- Thick dark outlines (6 to 8 world px, color `#1F2430`), bold silhouettes, large shapes.
- Bright saturated foreground, desaturated background.
- Squash and stretch on every step, hop and hit.
- Expressive faces: Milo's eyes follow the tilt and he panics when the cup is in danger.
- No pixel art, no realism, no flat minimalism.

### Milo

Chibi courier: big head, small body, orange helmet with a "NO SPILLS" sticker, green backpack,
yellow jacket (`#F7C948`), big eyes, oversized white cup held in front.

### Palette

| Role | Hex |
|---|---|
| Sky | `#A8D8F0` |
| Road | `#4A4E57` |
| Sidewalk | `#E6DCCB` |
| Courier | `#F7C948` |
| Cup | `#FFFFFF` |
| Coffee | `#5C3A21` |
| Primary CTA | `#FF6B35` |
| Danger | `#FF4D5A` |
| Success | `#3ECF8E` |
| Text and outlines | `#1F2430` |

Supporting colors (helmet orange, backpack green, skin, pants, building tones) live in
`src/config.ts` next to the palette.

### Typography

Fredoka (SIL Open Font License), bundled locally via `@fontsource/fredoka`, weights 600 and 700.

### Audio

All sound effects and music are synthesized at runtime with the Web Audio API. Zero audio files,
zero copyright risk, zero download weight.

## 16. Decisions

Items 1 to 4 were approved by the owner on 2026-11-19. Item 5: the game is live at
https://dont-spill-the-coffee.pages.dev and the share link uses the page's own address. The
Support links are the owner's Ko-fi page https://ko-fi.com/freebenchtools/tip/ (2026-11-26) and
Trakteer page https://trakteer.id/fikarsuwardi/tip (2026-11-30, for supporters in Indonesia),
shown as KO-FI and TRAKTEER under "SUPPORT THE DEVELOPER" in Settings only. They live in `LINKS`
in `src/config.ts`.

1. **Control model**: tilt only. Milo traverses obstacles automatically; "avoiding" an obstacle
   means handling its effect on the cup with the right timing. No jump or lane button.
2. **Orientation**: portrait-first side view. Landscape works too: the view simply gets wider
   (more look-ahead), obstacle timing stays distance-based.
3. **Score**: one number in meters (distance plus bonus meters), as in section 8.
4. **TODAY board date**: device local date (was the daily seed date until 1.4).
5. **Links for Milestone 5**: the public game URL (for example a Cloudflare Pages
   `*.pages.dev` address or a custom domain) and the "Support the developer" target.

## 17. Out of scope (MVP)

Ads, login, in-app purchases, multiple characters, skin shop, multiplayer, story, achievements,
analytics. (The online top scorer board with anonymous sign-in was added on request, section 14b,
a private visit and device log, section 14c, private player reviews, section 14d, and a rounded
player count on Home, section 14e.)

## 18. Technical budget

- Initial download under 3 MB (target under 1 MB gzipped). Measured for 1.0.0: about 460 KB
  gzipped (Phaser 380 KB, game 34 KB, CSS 13 KB, two Fredoka weights 32 KB); 1.8 MB on disk.
- No runtime requests to third-party servers (fonts are bundled), except the owner-approved top
  scorer board (Firebase, section 14b), the review form (the owner's report site, section 14d,
  only when the player taps SEND) and the player count (the same site, section 14e, one read per
  page load). The game never waits for them.
- 60 fps on mid-range phones. Placeholder art is drawn in code at boot. Game logic costs about
  0.3 ms per frame; a 45 s real-time run keeps 35 objects, under 10 tweens and a flat 30 MB heap.
- Rendering: the canvas renders at up to 2x world units (RENDER_SCALE, capped at 3 million canvas
  pixels) and every camera zooms back, so text and vector graphics are sharp on high-DPI phones.
  Code-drawn textures stay at 1x (next step if needed: draw them at 2x and scale images by 0.5).
- LocalStorage keys are prefixed `dstc:` and every access is wrapped in try/catch.
- Accessibility: system "reduce motion" turns off screen shake and idle pulsing; key text has at
  least about 4:1 contrast; small links have enlarged tap areas; every action has a key.
- Resilience: WebGL falls back to Canvas; a lost WebGL context shows a reload notice; a failed
  start shows a plain HTML message; leaving the tab or app pauses the run.
