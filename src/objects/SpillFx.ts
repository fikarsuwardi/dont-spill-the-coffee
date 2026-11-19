import Phaser from 'phaser';
import { DEPTH } from '../config';
import { TEX } from '../art/textures';
import type { Pt } from '../art/coffeeSurface';

const DROPS_PER_PCT = 1.6;

/**
 * Coffee splash particles. A steady pour from the low rim while the cup leans past the safe
 * angle, and a burst on impacts. Angles are in degrees, 0 = right, -90 = up.
 */
export class SpillFx {
  private readonly pourRight: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly pourLeft: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly burstFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private carry = 0;

  constructor(scene: Phaser.Scene) {
    const pour = (angle: { min: number; max: number }) =>
      scene.add
        .particles(0, 0, TEX.drop, {
          emitting: false,
          lifespan: { min: 450, max: 750 },
          speed: { min: 120, max: 300 },
          angle,
          gravityY: 1500,
          scale: { start: 1, end: 0.35 },
          alpha: { start: 1, end: 0.7 },
        })
        .setDepth(DEPTH.inFront);
    this.pourRight = pour({ min: -55, max: 15 });
    this.pourLeft = pour({ min: 165, max: 235 });
    this.burstFx = scene.add
      .particles(0, 0, TEX.drop, {
        emitting: false,
        lifespan: { min: 400, max: 800 },
        speed: { min: 200, max: 460 },
        angle: { min: -165, max: -15 },
        gravityY: 1500,
        scale: { start: 1.2, end: 0.3 },
      })
      .setDepth(DEPTH.inFront);
  }

  /** Continuous pour at `ratePct` percent per second from `at`, toward `side`. */
  pour(at: Pt, side: 1 | -1, ratePct: number, dt: number): void {
    this.carry += ratePct * dt * DROPS_PER_PCT;
    const n = Math.floor(this.carry);
    if (n <= 0) return;
    this.carry -= n;
    (side > 0 ? this.pourRight : this.pourLeft).emitParticleAt(at.x, at.y, n);
  }

  /** Splash burst for an instant loss of `amountPct`. */
  burst(at: Pt, amountPct: number): void {
    const n = Phaser.Math.Clamp(Math.round(amountPct * 1.3), 5, 32);
    this.burstFx.emitParticleAt(at.x, at.y, n);
  }
}
