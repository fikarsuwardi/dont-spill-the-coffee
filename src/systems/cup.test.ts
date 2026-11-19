import { describe, expect, it } from 'vitest';
import { CUP_PHYSICS } from '../config';
import {
  clipHalfPlane,
  coffeeShape,
  cupInterior,
  polygonArea,
  rippleSurface,
  upInCup,
} from '../art/coffeeSurface';
import { runWobble, spillRate, stepCup, type CupState } from './cupPhysics';

function hold(input: -1 | 0 | 1, seconds: number, start: CupState = { tilt: 0, vel: 0 }): CupState {
  let s = start;
  for (let t = 0; t < seconds; t += 1 / 60) s = stepCup(s, input, 1 / 60);
  return s;
}

describe('cup physics', () => {
  it('stays still with no input', () => {
    expect(hold(0, 2)).toEqual({ tilt: 0, vel: 0 });
  });

  it('settles near torque / spring when a side is held', () => {
    const s = hold(1, 4);
    expect(s.tilt).toBeCloseTo(CUP_PHYSICS.torque / CUP_PHYSICS.spring, 0);
  });

  it('is symmetric left and right', () => {
    expect(hold(-1, 1).tilt).toBeCloseTo(-hold(1, 1).tilt, 6);
  });

  it('reaches the car door duck angle (25 deg) within the 0.75 s pad hint', () => {
    expect(hold(1, 0.55).tilt).toBeGreaterThan(25);
  });

  it('returns toward neutral after release, with a small overshoot', () => {
    const held = hold(1, 2);
    let s = held;
    let minTilt = Infinity;
    for (let t = 0; t < 2; t += 1 / 60) {
      s = stepCup(s, 0, 1 / 60);
      minTilt = Math.min(minTilt, s.tilt);
    }
    expect(Math.abs(s.tilt)).toBeLessThan(1);
    expect(minTilt).toBeLessThan(0);
    expect(minTilt).toBeGreaterThan(-10);
  });

  it('never passes the max tilt, even with a huge kick', () => {
    const s = stepCup({ tilt: 0, vel: 5000 }, 1, 0.5);
    expect(s.tilt).toBeLessThanOrEqual(CUP_PHYSICS.maxTilt);
  });

  it('gives nearly the same result for one long frame and many short ones', () => {
    const long = stepCup({ tilt: 10, vel: 50 }, 1, 0.05);
    let short: CupState = { tilt: 10, vel: 50 };
    for (let i = 0; i < 5; i++) short = stepCup(short, 1, 0.01);
    // Within 0.05 deg: frame rate must not change how the cup feels.
    expect(Math.abs(long.tilt - short.tilt)).toBeLessThan(0.05);
  });

  it('applies external torque and input scaling', () => {
    const pushed = stepCup({ tilt: 0, vel: 0 }, 0, 0.5, { torque: 650, inputScale: 1, springScale: 1 });
    expect(pushed.tilt).toBeGreaterThan(5);
    const twitchy = stepCup({ tilt: 0, vel: 0 }, 1, 0.1, { torque: 0, inputScale: 1.8, springScale: 1 });
    expect(twitchy.tilt).toBeGreaterThan(stepCup({ tilt: 0, vel: 0 }, 1, 0.1).tilt);
  });
});

describe('spill rate', () => {
  it('is zero inside the safe zone', () => {
    expect(spillRate(0)).toBe(0);
    expect(spillRate(CUP_PHYSICS.safeTilt)).toBe(0);
    expect(spillRate(-CUP_PHYSICS.safeTilt)).toBe(0);
  });

  it('grows with tilt and peaks at max tilt', () => {
    let prev = 0;
    for (let a = CUP_PHYSICS.safeTilt + 1; a <= CUP_PHYSICS.maxTilt; a++) {
      const r = spillRate(a);
      expect(r).toBeGreaterThan(prev);
      prev = r;
    }
    expect(spillRate(CUP_PHYSICS.maxTilt)).toBeCloseTo(CUP_PHYSICS.spillMaxPctPerSec, 6);
    expect(spillRate(-40)).toBe(spillRate(40));
  });

  it('holding a side for 1 s costs a noticeable but survivable amount', () => {
    let s: CupState = { tilt: 0, vel: 0 };
    let lost = 0;
    for (let t = 0; t < 1; t += 1 / 60) {
      s = stepCup(s, 1, 1 / 60);
      lost += spillRate(s.tilt) / 60;
    }
    expect(lost).toBeGreaterThan(2);
    expect(lost).toBeLessThan(15);
  });
});

describe('run wobble', () => {
  it('is deterministic and bounded', () => {
    expect(runWobble(123.4, 6)).toBe(runWobble(123.4, 6));
    const bound = (CUP_PHYSICS.drift + CUP_PHYSICS.wobble * 1.6) * 1.61;
    for (let d = 0; d < 500; d += 0.37) {
      expect(Math.abs(runWobble(d, 13))).toBeLessThan(bound);
    }
  });

  it('drifts the cup past the safe angle if nobody balances, but not wildly', () => {
    let s: CupState = { tilt: 0, vel: 0 };
    let maxTilt = 0;
    const v = 5.5;
    for (let t = 0; t < 30; t += 1 / 60) {
      s = stepCup(s, 0, 1 / 60, { torque: runWobble(t * v, v), inputScale: 1, springScale: 1 });
      maxTilt = Math.max(maxTilt, Math.abs(s.tilt));
    }
    expect(maxTilt).toBeGreaterThan(CUP_PHYSICS.safeTilt);
    expect(maxTilt).toBeLessThan(35);
  });
});

describe('coffee surface', () => {
  const interior = cupInterior();
  const full = polygonArea(interior);

  it('clips a square in half', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 0 },
    ];
    expect(polygonArea(clipHalfPlane(square, { x: 1, y: 0 }, 1))).toBeCloseTo(2, 9);
  });

  it('keeps the coffee volume at any cup angle', () => {
    for (const deg of [-70, -35, 0, 20, 55, 70]) {
      const shape = coffeeShape(interior, (deg * Math.PI) / 180, 0.6);
      expect(polygonArea(shape.poly) / full).toBeCloseTo(0.6, 3);
    }
  });

  it('keeps the surface level with the world', () => {
    const angle = (30 * Math.PI) / 180;
    const up = upInCup(angle);
    // Rotating "up" back into the world by the cup angle gives straight up (0, -1).
    const worldX = up.x * Math.cos(angle) - up.y * Math.sin(angle);
    const worldY = up.x * Math.sin(angle) + up.y * Math.cos(angle);
    expect(worldX).toBeCloseTo(0, 9);
    expect(worldY).toBeCloseTo(-1, 9);
  });

  it('is empty when the cup is empty and the whole interior when full', () => {
    expect(coffeeShape(interior, 0.3, 0).poly).toEqual([]);
    expect(polygonArea(coffeeShape(interior, 0.3, 1).poly)).toBeCloseTo(full, 6);
  });

  it('adds ripple points only along the surface', () => {
    const shape = coffeeShape(interior, 0.2, 0.5);
    const flat = rippleSurface(shape, () => 0, 8);
    expect(flat.surface.length).toBe(9);
    expect(polygonArea(flat.poly)).toBeCloseTo(polygonArea(shape.poly), 6);
    const wavy = rippleSurface(shape, (s) => Math.sin(s * Math.PI * 2) * 3, 8);
    expect(wavy.poly.length).toBe(shape.poly.length + 7);
  });
});
