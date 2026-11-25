import Phaser from 'phaser';
import { TUNING } from '../../config';
import { MILO_ZONES, stepContact, type ContactPhase } from '../../systems/contacts';
import type { Direction, Side } from '../../systems/DirectionStack';
import { OBSTACLES, type ObstacleSpec, type ObstacleType, type ZoneSpec } from '../../systems/obstacleCatalog';
import type { Pt } from '../../art/coffeeSurface';
import type { CupInfluence } from '../../systems/cupPhysics';
import type { AwardKind, CoachRequest, EndReason, MistakeKind } from '../../systems/run';
import type { TaughtKind } from '../../systems/saveData';

export const PPM = TUNING.pxPerMeter;

/** What an obstacle can read from, and ask of, the running game. */
export interface ObstacleHost {
  readonly miloX: number;
  readonly groundY: number;
  readonly roadTop: number;
  readonly walkFarTop: number;
  readonly pavingTop: number;
  readonly tiltDeg: number;
  /** What the player is holding right now: -1 left, 0 nothing, 1 right. */
  readonly input: Direction;
  /** How long the current input has been held, seconds (near-miss timing). */
  readonly holdTime: number;
  /** Coffee left, 0 to 100. */
  readonly coffee: number;
  /** Current run speed, meters per second. */
  readonly speed: number;
  /** Seconds since the run started (for idle animation only, never for rules). */
  readonly time: number;
  fail(reason: EndReason): void;
  /** Pulse the touch pad on this side this frame. */
  hint(side: Side): void;
  /** Instant change of the cup's angular velocity, deg/s (positive = forward). */
  kick(degPerSec: number): void;
  /** Instant coffee loss (impact), percent of a full cup. */
  spill(pct: number): void;
  /** Coffee caught from a refill drip, percent of a full cup. */
  refill(pct: number): void;
  /** Balance bonus for handling this obstacle well. */
  award(kind: AwardKind, source: ObstacleType): void;
  /** A point in cup coordinates, in screen coordinates (for things that sit on the cup). */
  cupPoint(local: Pt): Pt;
  /** Audio and feel cues (bark, alert, ...). Purely cosmetic. */
  cue(event: ObstacleCue): void;
  /** Teaching callout: this obstacle needs a press on a side soon (see src/ui/Coach.ts). */
  coach(req: CoachRequest): void;
  /** The player did the wrong thing here: explained on screen and used for the Game Over tip. */
  mistake(kind: MistakeKind): void;
  /** The player handled a coached obstacle the right way (the coaching calms down after a few). */
  learned(kind: TaughtKind): void;
}

export type ObstacleCue = 'dogCrouch' | 'doorAlert' | 'birdLand' | 'leap' | 'coneTap';

/** 0 outside [from, to], rising to 1 in the middle (half sine). */
export function arc(rel: number, from: number, to: number): number {
  if (rel <= from || rel >= to) return 0;
  return Math.sin((Math.PI * (rel - from)) / (to - from));
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Base for every obstacle. Local x = 0 is the obstacle start (`atM` in world meters). Rules are
 * driven only by `rel` (Milo's distance minus `atM`, negative while the obstacle is ahead), so they
 * are frame-rate independent.
 */
export abstract class Obstacle extends Phaser.GameObjects.Container {
  readonly kind: ObstacleType;
  readonly atM: number;
  readonly spec: ObstacleSpec;
  private readonly touching = new Map<string, boolean>();

  constructor(scene: Phaser.Scene, kind: ObstacleType, atM: number) {
    super(scene, 0, 0);
    this.kind = kind;
    this.atM = atM;
    this.spec = OBSTACLES[kind];
    scene.add.existing(this);
  }

  /** Moves the obstacle for Milo at `distanceM` and runs its animation. */
  sync(distanceM: number, host: ObstacleHost): void {
    const rel = distanceM - this.atM;
    this.x = host.miloX - rel * PPM;
    this.animate(rel, host);
  }

  /** Runs contact detection for every zone between two frames. */
  checkContacts(prevM: number, nowM: number, host: ObstacleHost): void {
    for (const zone of this.spec.zones) {
      const was = this.touching.get(zone.id) ?? false;
      const world = { from: this.atM + zone.from, to: this.atM + zone.to };
      const result = stepContact(was, world, MILO_ZONES[zone.target], prevM, nowM);
      this.touching.set(zone.id, result.touching);
      for (const phase of result.phases) this.onContact(zone, phase, host);
    }
  }

  isTouching(zoneId: string): boolean {
    return this.touching.get(zoneId) ?? false;
  }

  /** Vertical offset this obstacle applies to Milo (hop, dip, leap, weave). */
  miloOffsetY(_rel: number): number {
    return 0;
  }

  /** Continuous effect on the cup this frame (puddle, perched bird), or null. */
  cupInfluence(_rel: number, _host: ObstacleHost): Partial<CupInfluence> | null {
    return null;
  }

  /** True once the obstacle has scrolled far enough behind Milo to be removed. */
  isPast(distanceM: number, host: ObstacleHost): boolean {
    return (distanceM - this.atM - this.spec.lengthM) * PPM > host.miloX + 260;
  }

  protected abstract animate(rel: number, host: ObstacleHost): void;

  protected onContact(_zone: ZoneSpec, _phase: ContactPhase, _host: ObstacleHost): void {}
}

/**
 * Tracks one pass through an obstacle for the balance bonus: the coffee at the start and the
 * largest tilt seen. Nothing spilled earns STEADY; nothing spilled and a calm cup earns PERFECT.
 */
export class PassTracker {
  private coffeeAtStart = 0;
  private maxTilt = 0;
  private active = false;

  start(host: ObstacleHost): void {
    this.active = true;
    this.coffeeAtStart = host.coffee;
    this.maxTilt = Math.abs(host.tiltDeg);
  }

  sample(host: ObstacleHost): void {
    if (this.active) this.maxTilt = Math.max(this.maxTilt, Math.abs(host.tiltDeg));
  }

  /** Ends the pass without a bonus (another award replaced it). */
  cancel(): void {
    this.active = false;
  }

  /** Ends the pass and awards a bonus if it was clean. */
  finish(host: ObstacleHost, source: ObstacleType, perfectMaxTilt: number): void {
    if (!this.active) return;
    this.active = false;
    if (host.coffee < this.coffeeAtStart - 0.05) return;
    host.award(this.maxTilt <= perfectMaxTilt ? 'perfect' : 'steady', source);
  }
}
