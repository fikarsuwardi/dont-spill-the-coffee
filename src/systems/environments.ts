import type { ObstacleType } from './obstacleCatalog';

/**
 * The route changes scenery every 300 to 450 m (about 40 to 50 s), then loops (GAME_DESIGN
 * section 12). Each environment changes the sky, background tint, lighting, road pattern,
 * weather, which obstacles show up most, and the music.
 */

export type RoadStyle = 'dashed' | 'doubleYellow' | 'hazard' | 'wet' | 'neon' | 'checker';
export type Weather = 'none' | 'rain';
export type Decor = 'none' | 'dream';

export interface MusicVariant {
  bpm: number;
  /** Semitones relative to C. */
  transpose: number;
  minor: boolean;
  lead: OscillatorType;
  /** Hi-hat level, 0 to 1. */
  hats: number;
}

export interface EnvDef {
  id: string;
  name: string;
  lengthM: number;
  skyTop: number;
  skyBottom: number;
  /** Multiplied into the skyline and the far sidewalk (keeps the background calmer). */
  backTint: number;
  cloudAlpha: number;
  /** Lighting over the background layers only, so gameplay objects stay readable. */
  light: { color: number; alpha: number };
  road: RoadStyle;
  weather: Weather;
  decor: Decor;
  /** Obstacle focus: pick weight multipliers. */
  focus: Partial<Record<ObstacleType, number>>;
  music: MusicVariant;
}

export const ENVIRONMENTS: readonly EnvDef[] = [
  {
    id: 'morning',
    name: 'MORNING CITY',
    lengthM: 300,
    skyTop: 0xa8d8f0,
    skyBottom: 0xdff1f9,
    backTint: 0xffffff,
    cloudAlpha: 1,
    light: { color: 0xfff1c9, alpha: 0 },
    road: 'dashed',
    weather: 'none',
    decor: 'none',
    focus: { speedBump: 2, pothole: 2, cones: 1.5 },
    music: { bpm: 108, transpose: 0, minor: false, lead: 'sine', hats: 0.8 },
  },
  {
    id: 'busy',
    name: 'BUSY STREET',
    lengthM: 350,
    skyTop: 0x8fcdf0,
    skyBottom: 0xf3f0d8,
    backTint: 0xfff4e6,
    cloudAlpha: 0.9,
    light: { color: 0xffe9a8, alpha: 0.12 },
    road: 'doubleYellow',
    weather: 'none',
    decor: 'none',
    focus: { dog: 2, carDoor: 2, bird: 1.5 },
    music: { bpm: 116, transpose: 2, minor: false, lead: 'triangle', hats: 1 },
  },
  {
    id: 'construction',
    name: 'CONSTRUCTION ZONE',
    lengthM: 350,
    skyTop: 0xf3c98b,
    skyBottom: 0xf7e3c0,
    backTint: 0xf2d2a8,
    cloudAlpha: 0.6,
    light: { color: 0xff9f43, alpha: 0.14 },
    road: 'hazard',
    weather: 'none',
    decor: 'none',
    focus: { cones: 3, manhole: 2, pothole: 1.5 },
    music: { bpm: 112, transpose: 3, minor: false, lead: 'square', hats: 1 },
  },
  {
    id: 'rainy',
    name: 'RAINY STREET',
    lengthM: 400,
    skyTop: 0x7f93a8,
    skyBottom: 0xb9c6d2,
    backTint: 0xb8c4d2,
    cloudAlpha: 0.85,
    light: { color: 0x5a6f8a, alpha: 0.18 },
    road: 'wet',
    weather: 'rain',
    decor: 'none',
    focus: { puddle: 3, bird: 1.5 },
    music: { bpm: 100, transpose: -3, minor: true, lead: 'sine', hats: 0.5 },
  },
  {
    id: 'night',
    name: 'NIGHT NEON',
    lengthM: 450,
    skyTop: 0x241a4a,
    skyBottom: 0x5a2d6e,
    backTint: 0x6b5a9e,
    cloudAlpha: 0.25,
    light: { color: 0x2a1d5c, alpha: 0.3 },
    road: 'neon',
    weather: 'none',
    decor: 'none',
    focus: {},
    music: { bpm: 120, transpose: 5, minor: true, lead: 'square', hats: 1 },
  },
  {
    id: 'dream',
    name: 'DREAM ROUTE',
    lengthM: 450,
    skyTop: 0xf6b8d8,
    skyBottom: 0xc9c2f5,
    backTint: 0xf3d6f0,
    cloudAlpha: 1,
    light: { color: 0xffc8f0, alpha: 0.12 },
    road: 'checker',
    weather: 'none',
    decor: 'dream',
    focus: { bird: 2, puddle: 1.5, cones: 1.5 },
    music: { bpm: 92, transpose: 7, minor: false, lead: 'triangle', hats: 0.6 },
  },
];

export const ROUTE_LOOP_M = ENVIRONMENTS.reduce((sum, e) => sum + e.lengthM, 0);

export interface EnvState {
  env: EnvDef;
  index: number;
  /** How many times the full route has looped. */
  lap: number;
  /** Meters since this environment started. */
  intoM: number;
}

export function envAt(distanceM: number): EnvState {
  const d = Math.max(0, distanceM);
  const lap = Math.floor(d / ROUTE_LOOP_M);
  let into = d - lap * ROUTE_LOOP_M;
  for (let i = 0; i < ENVIRONMENTS.length; i++) {
    const env = ENVIRONMENTS[i];
    if (into < env.lengthM) return { env, index: i, lap, intoM: into };
    into -= env.lengthM;
  }
  const last = ENVIRONMENTS.length - 1;
  return { env: ENVIRONMENTS[last], index: last, lap, intoM: ENVIRONMENTS[last].lengthM };
}
