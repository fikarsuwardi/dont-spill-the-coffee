import { CUP_PHYSICS } from '../config';
import type { Direction } from './DirectionStack';

/**
 * The cup as a damped spring with player torque (GAME_DESIGN section 5):
 *
 *   accel = input * torque * inputScale - tilt * spring * springScale - vel * damping + external
 *
 * Integrated with semi-implicit Euler in fixed sub-steps so it behaves the same at any frame rate.
 */

export interface CupState {
  /** Degrees. Negative is left (back toward Milo), positive is right (forward). */
  tilt: number;
  /** Degrees per second. */
  vel: number;
}

/** Per-frame modifiers from obstacles (puddle, bird) and the running wobble. */
export interface CupInfluence {
  /** Extra torque, deg/s^2. */
  torque: number;
  /** Multiplies the player's torque (puddle makes it twitchy). */
  inputScale: number;
  /** Multiplies the return spring (puddle makes it slippery). */
  springScale: number;
}

export const NO_INFLUENCE: Readonly<CupInfluence> = { torque: 0, inputScale: 1, springScale: 1 };

const SUB_STEP = 1 / 240;

export function stepCup(
  state: CupState,
  input: Direction,
  dt: number,
  influence: Readonly<CupInfluence> = NO_INFLUENCE,
  params = CUP_PHYSICS,
): CupState {
  let { tilt, vel } = state;
  let remaining = Math.max(0, dt);
  while (remaining > 1e-9) {
    const h = Math.min(SUB_STEP, remaining);
    remaining -= h;
    const accel =
      input * params.torque * influence.inputScale -
      tilt * params.spring * influence.springScale -
      vel * params.damping +
      influence.torque;
    vel += accel * h;
    tilt += vel * h;
    if (tilt > params.maxTilt) {
      tilt = params.maxTilt;
      if (vel > 0) vel = 0;
    } else if (tilt < -params.maxTilt) {
      tilt = -params.maxTilt;
      if (vel < 0) vel = 0;
    }
  }
  return { tilt, vel };
}

/** Percent of a full cup spilled per second at this tilt. Zero inside the safe zone. */
export function spillRate(tiltDeg: number, params = CUP_PHYSICS): number {
  const over = Math.abs(tiltDeg) - params.safeTilt;
  if (over <= 0) return 0;
  const t = Math.min(1, over / (params.maxTilt - params.safeTilt));
  return params.spillMaxPctPerSec * Math.pow(t, 1.5);
}

/**
 * Always-on disturbance from running: a slow drift the player must keep countering plus a small
 * jitter. Deterministic in distance (never frame timing), and stronger and faster at higher speed
 * because the same distance passes in less time.
 */
export function runWobble(distanceM: number, speedMps: number, params = CUP_PHYSICS): number {
  const d = distanceM;
  const boost = 1 + Math.max(0, speedMps - 5.5) * 0.08;
  const drift = params.drift * (0.62 * Math.sin(d * 0.23) + 0.38 * Math.sin(d * 0.57 + 1.3));
  const jitter = params.wobble * (Math.sin(d * 1.3) + 0.6 * Math.sin(d * 2.9 + 1));
  return boost * (drift + jitter);
}
