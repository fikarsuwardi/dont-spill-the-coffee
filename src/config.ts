/**
 * Single source of truth for sizes, colors, fonts and tuning values.
 * Scenes and objects import from here instead of hard-coding numbers.
 */

/** Minimum visible area in world units. Phaser.Scale.EXPAND grows one side to fill the screen. */
export const BASE_WIDTH = 720;
export const BASE_HEIGHT = 1080;

/** Canvas pixel budget: keeps fill rate safe on mid-range phones. */
const MAX_CANVAS_PIXELS = 3_000_000;

/**
 * How many canvas pixels one world unit gets. The canvas is rendered closer to the screen's
 * physical resolution (capped at 2 and at the pixel budget) and every scene camera zooms by the
 * same factor, so world coordinates never change while text and vector graphics stay sharp on
 * high-DPI phones. Fixed at startup.
 */
export const RENDER_SCALE = ((): number => {
  if (typeof window === 'undefined') return 1;
  const dpr = window.devicePixelRatio || 1;
  const cssW = window.innerWidth || BASE_WIDTH;
  const cssH = window.innerHeight || BASE_HEIGHT;
  // EXPAND fits the base area inside the screen: CSS pixels per world unit.
  const cssPerUnit = Math.min(cssW / BASE_WIDTH, cssH / BASE_HEIGHT);
  const units = (cssW / cssPerUnit) * (cssH / cssPerUnit);
  const ideal = dpr * cssPerUnit;
  const budget = Math.sqrt(MAX_CANVAS_PIXELS / units);
  const scale = Math.min(2, ideal, budget);
  return Math.max(1, Math.floor(scale * 20) / 20);
})();

/** The user asked the system for less motion: no screen shake, calmer idle animation. */
export const REDUCED_MOTION =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

/** Brand palette from the design brief. */
export const PALETTE = {
  sky: 0xa8d8f0,
  road: 0x4a4e57,
  sidewalk: 0xe6dccb,
  courier: 0xf7c948,
  cup: 0xffffff,
  coffee: 0x5c3a21,
  cta: 0xff6b35,
  danger: 0xff4d5a,
  success: 0x3ecf8e,
  text: 0x1f2430,
} as const;

/** Supporting colors for placeholder art. Kept next to the palette so they stay consistent. */
export const ART = {
  ink: PALETTE.text,
  skyHorizon: 0xdff1f9,
  helmet: 0xff9f1c,
  helmetShade: 0xe8830a,
  backpack: 0x2fae6b,
  backpackShade: 0x24905a,
  courierShade: 0xe0ad2a,
  skin: 0xffd9b5,
  cheek: 0xff9e9e,
  pants: 0x3b4a6b,
  shoe: 0x1f2430,
  coffeeCrema: 0x9a6a43,
  lid: 0xdff3ff,
  roadLine: 0xf4f1e8,
  roadSpeck: 0x41454d,
  sidewalkJoint: 0xcfc3ae,
  curb: 0xbfb29b,
  buildingA: 0xc5d9e4,
  buildingB: 0xd3e1e9,
  buildingC: 0xb8cdda,
  buildingWindow: 0xeef5f9,
  buildingInk: 0x8aa0b0,
  cloud: 0xffffff,
  ctaShade: 0xd9531f,
  white: 0xffffff,
  // Obstacles (foreground, so saturated).
  bump: 0xffd23f,
  potholeRim: 0x5d626c,
  potholeHole: 0x2b2e35,
  manholeRim: 0x7c828c,
  manholeHole: 0x15171b,
  manholeCover: 0x8d939c,
  puddle: 0x6ec6f0,
  puddleShade: 0x3f9fd0,
  dog: 0xc98a4b,
  dogShade: 0x8f5a2e,
  collar: 0xff4d5a,
  cone: 0xff7a1a,
  car: 0x46b1c9,
  carShade: 0x2f8fa6,
  glass: 0xcdeefc,
  wheel: 0x2a2d34,
  hub: 0xb9c0cc,
  bird: 0x9aa5b1,
  birdShade: 0x7a8592,
  birdBelly: 0xe9edf2,
  beak: 0xffa53d,
} as const;

/** Christmas theme colors (src/systems/christmas.ts, GAME_DESIGN section 12b). */
export const XMAS = {
  red: 0xe8414b,
  redShade: 0xb92d37,
  green: 0x2fae6b,
  greenDark: 0x1d7a48,
  gold: 0xffd23f,
  snow: 0xffffff,
  snowShade: 0xd9e7f2,
  /** Bulb colors of the string lights, in order along the wire. */
  bulbs: [0xff4d5a, 0x3ecf8e, 0xffd23f, 0x3ee6ff, 0xff9f1c],
} as const;

/** Christmas theme motion: snowfall and the twinkle of the string lights. */
export const XMAS_FX = {
  /** New snowflake every this many ms. */
  snowEveryMs: 70,
  snowLifeMs: 12_000,
  snowFallMin: 90,
  snowFallMax: 170,
  /** Flakes move with the scenery at this share of the road speed (between skyline and road). */
  snowParallax: 0.55,
  /** Glow of the lights by day and at night (neon), and how much it twinkles. */
  glowDay: 0.35,
  glowNight: 1,
  twinkle: 0.3,
} as const;

/** World outline thickness for the chunky cartoon look. */
export const OUTLINE = 6;

export const FONT_FAMILY = 'Fredoka';

/** Movement, obstacle and input tuning. Marked (tune) values in GAME_DESIGN.md live here. */
export const TUNING = {
  /** World pixels per meter of distance. */
  pxPerMeter: 60,
  /** Speed curve: start + (max - start) * (1 - exp(-distance / rampM)), meters per second. */
  speedStart: 5.5,
  speedMax: 13,
  speedRampM: 1400,
  /** Where the first obstacle of a run sits, meters. */
  firstObstacleM: 30,
  /** Extra breathing room after a major obstacle, seconds. */
  majorExtraGapS: 1.2,
  /** Open manhole: landing with more tilt than this drops the cup, degrees. */
  manholeMaxLandingTilt: 45,
  /** Time between a fatal hit and the Game Over overlay, so the player sees what happened. */
  failDelayMs: 650,
  /** Ignore taps on the Game Over screen for this long, so a held finger does not restart. */
  gameOverInputGuardMs: 350,
} as const;

/**
 * Cup physics: a damped spring with player torque (GAME_DESIGN section 5). Holding one side
 * settles near torque / spring = 40 deg, so a held press always ends up spilling. Tuned with
 * simulated players (idle, novice with 0.25 s reaction, tapper, perfect bot) so that skill pays
 * off and a novice who over-corrects still survives.
 */
export const CUP_PHYSICS = {
  /** Player torque while a side is held, deg/s^2. */
  torque: 600,
  /** Pull back toward neutral, 1/s^2 (natural frequency about 3.9 rad/s). */
  spring: 15,
  /** Velocity damping, 1/s (damping ratio 0.8: a little slosh, no endless wobble). */
  damping: 6.2,
  maxTilt: 70,
  /** No spill at or below this tilt, degrees. */
  safeTilt: 15,
  /** Spill rate at max tilt, percent of a full cup per second. */
  spillMaxPctPerSec: 35,
  /** Tilt window for PERFECT, degrees. */
  perfectTilt: 5,
  /**
   * Slow drift torque from running, deg/s^2. Left alone, the cup wanders to about 20 deg, so the
   * player has to keep balancing all the time (that is the game).
   */
  drift: 340,
  /** Small fast jitter on top of the drift, deg/s^2, so the coffee always looks alive. */
  wobble: 60,
} as const;

/** What each obstacle does to the cup (GAME_DESIGN section 6). Kicks are in deg/s. */
export const EFFECTS = {
  /** Speed bump: within this tilt at contact the cup survives the jolt (STEADY), degrees. */
  bumpSafeTilt: 12,
  bumpLossBase: 3,
  bumpLossPerDeg: 0.55,
  potholeKick: 240,
  manholeTakeoffKick: -150,
  manholeLandingKick: 180,
  coneKick: 110,
  dogHitLoss: 20,
  dogHitKick: 120,
  /** Seconds before contact that the pad hint starts pulsing (dog, car door). */
  hintLeadS: 0.75,
  birdTorque: 560,
  /** How far Milo carries the bird before it flies off, meters. */
  birdPerchM: 13,
  puddleInputScale: 1.8,
  puddleSpringScale: 0.3,
  puddleSlipTorque: 450,
  /** Coffee refill drip: how much it adds, and how level the cup must be to catch it. */
  refillPct: 20,
  refillMaxTilt: 10,
} as const;

/**
 * Coaching for the dog, bird and van door (GAME_DESIGN section 6b). Leads are game seconds before
 * the press is needed. A player counts as learning an obstacle until they handled it right
 * `learnCount` times; learners also get the explaining bubble and a short slow motion.
 */
export const COACH = {
  /** "HOLD LEFT!" with the glowing side and pulsing pad, from this long before the press. */
  nowLeadS: EFFECTS.hintLeadS,
  /** Explaining bubble (learners only), from this long before the press. */
  readyLeadS: 2.8,
  /** Slow motion (learners only), from this long before the press until it is done. */
  slowLeadS: 1.2,
  /** ...and for this long after it (holding under the door, the first moment of the bird). */
  slowHoldS: 0.6,
  slowScale: 0.45,
  learnCount: 2,
  /** How long a mistake explanation stays up, ms. */
  explainMs: 1800,
} as const;

/** Bonus meters (GAME_DESIGN section 8), multiplied by the combo. */
export const SCORE = {
  perfect: 10,
  steady: 3,
  /** Near miss: a dog dodged or a door ducked at the last moment, a landing just under the limit. */
  close: 15,
} as const;

/** Combo and near-miss rules (GAME_DESIGN section 8). */
export const COMBO = {
  /** Clean obstacles per multiplier step: 5 gives x2, 10 gives x3, ... */
  step: 5,
  maxMultiplier: 5,
  /** Spilling more than this (percent) between two clean obstacles breaks the combo. */
  spillLimitPct: 3,
  /** Spill while following a pad hint, and this long after it, does not count, seconds. */
  hintGraceS: 0.8,
  /** A press that started less than this long before the contact counts as a near miss, seconds. */
  closeHoldS: 0.3,
  /** Manhole landing tilt above this (but under the drop limit) is a near miss, degrees. */
  closeLandingTilt: 35,
} as const;

/** Share of the cup interior that is coffee when the cup is full. */
export const FULL_CUP_FRACTION = 0.9;

/**
 * Public links. Leave `game` empty to use the page's own address (works on any deploy, for
 * example a Cloudflare Pages *.pages.dev URL). `support` is the Ko-fi page shared with the owner's
 * Bench Tools (2026-11-26) and `trakteer` the owner's Trakteer page for supporters in Indonesia
 * (2026-11-30). Their buttons are in Settings only; an empty link hides its button.
 */
export const LINKS = {
  game: '',
  support: 'https://ko-fi.com/freebenchtools/tip/',
  trakteer: 'https://trakteer.id/fikarsuwardi/tip',
} as const;

/**
 * Online top scorer board (requested by the owner on 2026-11-24): Firebase project
 * `dont-spill-the-coffee` on the free Spark plan, Firestore REST plus anonymous sign-in, no SDK.
 * A Firebase web API key is public by design; the Firestore rules (firestore.rules) are what
 * protect the data. `?offline=1` turns the board off for testing.
 */
export const ONLINE = {
  enabled: !(typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('offline')),
  apiKey: 'AIzaSyBnkkATkoUWOcyLSGXFk9V6G33QMkXTWLs',
  projectId: 'dont-spill-the-coffee',
  /** Give up on a request after this long, ms. */
  timeoutMs: 8000,
  /** Reuse a fetched board for this long, ms (keeps reads inside the free quota). */
  cacheMs: 60_000,
  /** Rows on the leaderboard screen. */
  boardSize: 10,
} as const;

export const CREDITS: readonly string[] = [
  'Game design, code and art: Cipta Asa Digital',
  'Font: Fredoka (SIL Open Font License)',
  'Engine: Phaser (MIT License)',
  'All sound and music made in code',
];

/** Draw order. Higher is in front. */
export const DEPTH = {
  world: 0,
  ground: 4,
  parked: 5,
  behindMilo: 9,
  milo: 10,
  inFront: 11,
  air: 12,
  hud: 20,
  debug: 30,
} as const;

/** Scene keys. */
export const SCENES = {
  boot: 'Boot',
  home: 'Home',
  game: 'Game',
  gameOver: 'GameOver',
  pause: 'Pause',
  settings: 'Settings',
  leaderboard: 'Leaderboard',
} as const;

const params =
  typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);

/** `?debug=1` shows FPS, input, hit zones and an END button. Works in production builds too. */
export const DEBUG = params.has('debug');

/** `?debug=1&only=carDoor` spawns only one obstacle type (for testing). Ignored without debug. */
export const DEBUG_ONLY_OBSTACLE = DEBUG ? params.get('only') : null;
