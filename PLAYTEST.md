# PLAYTEST CHECKLIST

Run this on real devices before every release. Tick each line, note anything odd next to it.
Use a normal browser window first, then once in private / incognito mode.

Devices to cover: one iPhone (Safari), one Android phone (Chrome), one tablet, one desktop
browser (Chrome, plus Safari or Firefox).

## 1. First 10 seconds (new player, no explanation given)

- [ ] Home appears within 2 seconds of opening the link
- [ ] The tester finds PLAY without help and is running within 3 seconds
- [ ] The tester understands "hold left / right to balance" within the first obstacle
- [ ] First run lasts 30 to 90 seconds (write the time down: ____ s)
- [ ] After the first Game Over the tester presses PLAY AGAIN without being asked

## 2. Controls

- [ ] Holding the left half tilts the cup left, the right half tilts it right
- [ ] Releasing lets the cup drift back; it never feels stuck
- [ ] Two fingers: the last pressed side wins, lifting it falls back to the other
- [ ] Sliding a finger across the middle switches sides
- [ ] Taps on buttons (pause, settings, share) never tilt the cup
- [ ] Keyboard: Left / A and Right / D, Space / Enter to play, Esc / P to pause, S for settings
- [ ] No page scroll, zoom, text selection or long-press menu anywhere

## 3. Obstacles (use `?debug=1&only=<type>` to repeat one)

- [ ] Speed bump: level gives PERFECT, tilted spills
- [ ] Pothole: leaning back before it keeps the coffee in
- [ ] Open manhole: Milo leaps; landing tilted too far drops the cup
- [ ] Puddle: the cup feels slippery while crossing
- [ ] Dog: left pad pulses; holding left dodges, otherwise -20%
- [ ] Cones: three alternating kicks, Milo weaves
- [ ] Van door: "!" and right pad pulse; holding right ducks, otherwise CUP DROPPED
- [ ] Bird: perches on the rim and pulls the cup; countering works
- [ ] Coffee refill: the awning drip adds +20% when passing level

## 4. Coffee and feedback

- [ ] The coffee surface stays level and ripples; it pours from the low rim when tilted
- [ ] Coffee meter matches the cup and turns red near empty
- [ ] PERFECT / STEADY / SO CLOSE / COMBO words are readable and never cover Milo for long
- [ ] Screen shake and vibration (Android) on hits feel right, not annoying
- [ ] Sound: footsteps, spill, chimes, bark, crash, music are balanced; nothing is too loud
- [ ] Music changes with the scenery; rain has a soft hiss

## 5. Retention

- [ ] Best score survives closing and reopening the browser
- [ ] Game Over shows "You were X m from your best" correctly, and NEW BEST when beaten
- [ ] NEW BEST slow motion happens once per run, mid-run
- [ ] TOP 10, TODAY tab: a normal run from today shows there; Game Over shows the TODAY rank
  (ALL TIME after a new best)
- [ ] Share on a phone opens the share sheet with the image; on desktop it copies the text
- [ ] The shared link opens the game
- [ ] Settings: sound and music toggles stick; reset best needs two taps
- [ ] Pause button appears only after the first finished run; switching apps pauses the run

## 6. Devices and situations

- [ ] Portrait and landscape both usable; rotating mid-run does not break the layout
- [ ] Notched phones: nothing important hidden under the notch or home bar
- [ ] Private / incognito mode: the game works (best may not be kept)
- [ ] Airplane mode after loading: the game keeps working
- [ ] Leaving the tab for a minute and coming back: paused, resumes cleanly
- [ ] Battery saver / low-end phone: still smooth (no long stutters)
- [ ] System "reduce motion" on: no screen shake

## 7. Questions to ask testers

1. What did you think you had to do in the first seconds?
2. Which obstacle felt unfair, and why?
3. Did you want to play again right away? What made you stop?
4. Anything you could not read or tap comfortably?
