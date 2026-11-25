import Phaser from 'phaser';
import { COMBO, CUP_PHYSICS, DEPTH, EFFECTS, TUNING } from '../../config';
import { OB, OB_ORIGIN } from '../../art/obstacleTextures';
import type { ContactPhase } from '../../systems/contacts';
import type { CupInfluence } from '../../systems/cupPhysics';
import type { ZoneSpec } from '../../systems/obstacleCatalog';
import { Obstacle, PPM, PassTracker, arc, type ObstacleHost } from './Obstacle';

/**
 * Obstacles that lie flat on the road: speed bump, pothole, open manhole, puddle.
 * Milo crosses them automatically; each one disturbs the cup in its own way (GAME_DESIGN section 6).
 */

function flat(scene: Phaser.Scene, key: string, origin: { x: number; y: number }) {
  return scene.add.image(0, 0, key).setOrigin(origin.x, origin.y);
}

/** Be level at the moment of contact: the jolt spills in proportion to the tilt. */
export class SpeedBump extends Obstacle {
  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'speedBump', atM);
    this.add(flat(scene, OB.bump, OB_ORIGIN.bump));
    this.setDepth(DEPTH.ground);
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    this.y = host.groundY + 8;
  }

  /** Small hop while the body is over the bump. */
  miloOffsetY(rel: number): number {
    return -30 * arc(rel, -0.3, 1.9);
  }

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase !== 'enter') return;
    const tilt = Math.abs(host.tiltDeg);
    if (tilt <= CUP_PHYSICS.perfectTilt) {
      host.award('perfect', this.kind);
    } else if (tilt <= EFFECTS.bumpSafeTilt) {
      host.award('steady', this.kind);
    } else {
      host.spill(EFFECTS.bumpLossBase + (tilt - EFFECTS.bumpSafeTilt) * EFFECTS.bumpLossPerDeg);
    }
    // The jolt sloshes the coffee either way.
    host.kick(host.tiltDeg >= 0 ? 40 : -40);
  }
}

/** Pre-lean back: dipping in throws the cup forward. */
export class Pothole extends Obstacle {
  private readonly pass = new PassTracker();

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'pothole', atM);
    this.add(flat(scene, OB.pothole, OB_ORIGIN.pothole));
    this.setDepth(DEPTH.ground);
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    this.y = host.groundY + 4;
    this.pass.sample(host);
  }

  /** Milo dips into the hole. */
  miloOffsetY(rel: number): number {
    return 12 * arc(rel, -0.3, 1.9);
  }

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase === 'enter') {
      this.pass.start(host);
      host.kick(EFFECTS.potholeKick);
    } else if (phase === 'exit') {
      this.pass.finish(host, this.kind, 8);
    }
  }
}

/**
 * Major obstacle. Milo leaps over it: takeoff throws the cup back, landing throws it forward, and a
 * landing with too much tilt drops the cup.
 */
export class Manhole extends Obstacle {
  private static readonly LEAP_FROM = -1.2;
  private static readonly LEAP_TO = 3.0;
  private readonly pass = new PassTracker();

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'manhole', atM);
    const hole = flat(scene, OB.manhole, OB_ORIGIN.manhole);
    const cover = flat(scene, OB.manholeCover, OB_ORIGIN.manholeCover)
      .setPosition(2.35 * PPM, -6)
      .setRotation(0.12);
    this.add([cover, hole]);
    this.setDepth(DEPTH.ground);
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    this.y = host.groundY + 6;
    this.pass.sample(host);
  }

  miloOffsetY(rel: number): number {
    return -80 * arc(rel, Manhole.LEAP_FROM, Manhole.LEAP_TO);
  }

  protected onContact(zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (zone.id !== 'leap') return;
    if (phase === 'enter') {
      this.pass.start(host);
      host.kick(EFFECTS.manholeTakeoffKick);
      host.cue('leap');
    } else if (phase === 'exit') {
      const tilt = Math.abs(host.tiltDeg);
      if (tilt > TUNING.manholeMaxLandingTilt) {
        host.mistake('manhole');
        host.fail('dropped');
        return;
      }
      host.kick(EFFECTS.manholeLandingKick);
      if (tilt > COMBO.closeLandingTilt) {
        // Landed just under the drop limit.
        this.pass.cancel();
        host.award('close', this.kind);
        return;
      }
      // PERFECT needs a level landing; any clean leap is STEADY.
      this.pass.finish(host, this.kind, tilt <= CUP_PHYSICS.perfectTilt ? Infinity : -1);
    }
  }
}

/** Slippery: the cup gets twitchy, barely returns on its own, and slips randomly. */
export class Puddle extends Obstacle {
  private readonly water: Phaser.GameObjects.Image;
  private readonly pass = new PassTracker();

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'puddle', atM);
    this.water = flat(scene, OB.puddle, OB_ORIGIN.puddle);
    this.add(this.water);
    this.setDepth(DEPTH.ground);
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    this.y = host.groundY + 6;
    // Gentle shimmer so it reads as liquid.
    this.water.setScale(1 + Math.sin(host.time * 5) * 0.015, 1 + Math.cos(host.time * 5) * 0.04);
    this.pass.sample(host);
  }

  cupInfluence(rel: number): Partial<CupInfluence> | null {
    if (!this.isTouching('puddle')) return null;
    return {
      inputScale: EFFECTS.puddleInputScale,
      springScale: EFFECTS.puddleSpringScale,
      // Deterministic "random" slips along the puddle.
      torque: EFFECTS.puddleSlipTorque * Math.sin(rel * 4.3) * Math.cos(rel * 1.7 + 0.5),
    };
  }

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase === 'enter') this.pass.start(host);
    else if (phase === 'exit') this.pass.finish(host, this.kind, 8);
  }
}
