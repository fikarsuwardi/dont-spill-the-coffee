import Phaser from 'phaser';
import { ART, COACH, COMBO, CUP_PHYSICS, DEPTH, EFFECTS, OUTLINE } from '../../config';
import { CAR_DOOR, OB, OB_ORIGIN } from '../../art/obstacleTextures';
import { WORLD_ORIGIN, WORLD_TEX } from '../../art/worldTextures';
import { XMAS_TEX } from '../../art/christmasTextures';
import { christmasOn } from '../../systems/christmas';
import { CUP, innerHalfWidthAt } from '../../art/cupGeometry';
import type { ContactPhase } from '../../systems/contacts';
import type { CupInfluence } from '../../systems/cupPhysics';
import type { ZoneSpec } from '../../systems/obstacleCatalog';
import { Obstacle, PPM, PassTracker, arc, clamp01, type ObstacleHost } from './Obstacle';

/** Height of the top of the cup above Milo's feet when he stands upright, px. */
const CUP_TOP_ABOVE_FEET = 174;

/**
 * Construction cones. Milo weaves in front of the first and third cone and behind the second, and
 * every cone kicks the cup the other way: a rhythm to counter. The cones are separate images with
 * their own depth instead of container children.
 */
export class Cones extends Obstacle {
  private static readonly AT = [0.6, 1.8, 3.0];
  private readonly cones: Phaser.GameObjects.Image[];
  private readonly pass = new PassTracker();

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'cones', atM);
    this.cones = Cones.AT.map((_, i) =>
      scene.add
        .image(0, 0, OB.cone)
        .setOrigin(OB_ORIGIN.cone.x, OB_ORIGIN.cone.y)
        .setDepth(i % 2 === 0 ? DEPTH.behindMilo : DEPTH.inFront),
    );
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    Cones.AT.forEach((m, i) => this.cones[i].setPosition(this.x + m * PPM, host.groundY + 4));
    this.pass.sample(host);
  }

  /** Weave: toward the camera past cones 1 and 3, away from it past cone 2. */
  miloOffsetY(rel: number): number {
    if (rel <= 0 || rel >= 3.6) return 0;
    const envelope = Math.min(1, rel / 0.4, (3.6 - rel) / 0.4);
    return 18 * Math.cos((Math.PI * (rel - 0.6)) / 1.2) * envelope;
  }

  protected onContact(zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    const index = Number(zone.id.slice(-1));
    if (phase === 'enter') {
      if (index === 0) this.pass.start(host);
      host.kick(index % 2 === 0 ? -EFFECTS.coneKick : EFFECTS.coneKick);
      host.cue('coneTap');
      // The brushed cone wobbles.
      const cone = this.cones[index];
      this.scene.tweens.add({ targets: cone, angle: index % 2 === 0 ? -14 : 14, duration: 90, yoyo: true, repeat: 1 });
    } else if (phase === 'exit' && index === Cones.AT.length - 1) {
      this.pass.finish(host, this.kind, 10);
    }
  }

  destroy(fromScene?: boolean): void {
    this.cones.forEach((c) => c.destroy());
    super.destroy(fromScene);
  }
}

/**
 * A dog crosses from the far sidewalk to the near one and jumps at the cup right as it passes
 * overhead. The left pad pulses: hold left at the jump so Milo lifts the cup away, or lose a big
 * gulp. The rule is about the press, not the angle, so the running drift can never make it
 * impossible; holding still tilts the cup back and costs a little coffee.
 */
export class Dog extends Obstacle {
  private readonly dog: Phaser.GameObjects.Image;
  private resolved = false;
  private bonked = false;
  private barked = false;

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'dog', atM);
    this.dog = scene.add.image(0.75 * PPM, 0, OB.dog).setOrigin(OB_ORIGIN.dog.x, OB_ORIGIN.dog.y);
    this.add(this.dog);
  }

  protected animate(rel: number, host: ObstacleHost): void {
    // Crossing progress: far sidewalk (0), Milo's lane under the cup (0.5), near sidewalk (1).
    const p = clamp01((rel + 7) / 11.4);
    const far = host.walkFarTop + 62;
    const near = host.pavingTop + 70;
    const laneY = p < 0.5 ? Phaser.Math.Linear(far, host.groundY, p / 0.5) : Phaser.Math.Linear(host.groundY, near, (p - 0.5) / 0.5);
    const jump = -56 * arc(rel, -2.6, -0.2);
    const trot = p > 0 && p < 1 ? -Math.abs(Math.sin(host.time * 16)) * 6 : 0;
    // Crouch just before the jump (telegraph), with a bark.
    const crouching = rel > -3.2 && rel < -2.6;
    const crouch = crouching ? 0.82 : 1;
    if (crouching && !this.barked) {
      this.barked = true;
      host.cue('dogCrouch');
    }
    this.y = laneY;
    this.dog.y = jump + trot;
    this.dog.setScale(1, crouch);
    this.dog.setRotation(this.bonked && jump < -5 ? 0.5 : jump < -5 ? -0.25 : 0);
    this.setDepth(p < 0.5 ? DEPTH.behindMilo : DEPTH.inFront);
    // Hint shortly before the jump (contact at rel -1.5), so holding it is not too costly.
    if (!this.resolved && rel > -1.5 - host.speed * EFFECTS.hintLeadS && rel < -1.5) host.hint(-1);
    // Coaching: explain early, then "HOLD LEFT!" with the hint.
    if (!this.resolved && host.speed > 0) {
      const lead = (Dog.CONTACT_REL - rel) / host.speed;
      if (lead > 0 && lead <= COACH.readyLeadS) host.coach({ kind: 'dog', side: -1, lead, x: this.x + 0.75 * PPM });
    }
  }

  /** Milo's cup reaches the dog's jump zone at this rel. */
  private static readonly CONTACT_REL = -1.5;

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase !== 'enter' || this.resolved) return;
    this.resolved = true;
    if (host.input === -1) {
      // Pulled away at the last moment: near miss.
      host.award(host.holdTime < COMBO.closeHoldS ? 'close' : 'steady', this.kind);
      host.learned('dog');
    } else {
      this.bonked = true;
      host.spill(EFFECTS.dogHitLoss);
      host.kick(EFFECTS.dogHitKick);
      host.mistake('dog');
    }
  }
}

/**
 * A pigeon swoops down and perches on one side of the rim for a while, pulling the cup over with
 * its weight. Counter it by holding the other side in short presses. Flies off after a few meters.
 */
export class Bird extends Obstacle {
  private readonly wing: Phaser.GameObjects.Image;
  private readonly pass = new PassTracker();
  /** +1 perches on the front rim (pulls forward), -1 on the back rim (pulls back). */
  private readonly side: 1 | -1;
  private perchFrom: number | null = null;
  private lastRel = -Infinity;
  private leaveAt = { x: 0, y: 0 };
  private left = false;
  private coffeeAtPerch = 0;
  private warned = false;

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'bird', atM);
    this.side = Math.floor(atM * 7) % 2 === 0 ? 1 : -1;
    const body = scene.add.image(0.5 * PPM, 0, OB.bird).setOrigin(OB_ORIGIN.bird.x, OB_ORIGIN.bird.y);
    this.wing = scene.add
      .image(0.5 * PPM + 14, -6, OB.birdWing)
      .setOrigin(OB_ORIGIN.birdWing.x, OB_ORIGIN.birdWing.y);
    this.add([body, this.wing]);
    this.setDepth(DEPTH.air);
  }

  private get perchEnd(): number {
    return (this.perchFrom ?? Infinity) + EFFECTS.birdPerchM;
  }

  private get perched(): boolean {
    return this.perchFrom !== null && this.lastRel < this.perchEnd;
  }

  protected animate(rel: number, host: ObstacleHost): void {
    this.lastRel = rel;
    if (this.perchFrom === null) {
      this.approach(rel, host);
    } else if (rel < this.perchEnd) {
      // Sitting on the rim: follow the cup.
      const rim = host.cupPoint({ x: this.side * (innerHalfWidthAt(CUP.height) + 2), y: -CUP.height - 6 });
      this.setPosition(rim.x - 0.5 * PPM, rim.y - 20);
      this.leaveAt = { x: this.x, y: this.y };
      this.wing.setRotation(Math.sin(host.time * 3) * 0.15);
      this.pass.sample(host);
      // Coaching: push against the bird (hold the other side) while it sits. The lead runs
      // negative while it sits, so the learner slow motion only covers the start of the perch.
      const sat = host.speed > 0 ? (rel - (this.perchFrom ?? rel)) / host.speed : 0;
      host.coach({ kind: 'bird', side: this.counter, lead: -sat, x: this.x + 0.5 * PPM });
      // Spilling toward the bird's side: explain once.
      if (!this.warned && host.tiltDeg * this.side > CUP_PHYSICS.safeTilt && host.input !== this.counter) {
        this.warned = true;
        host.mistake('bird');
      }
    } else {
      if (!this.left) {
        this.left = true;
        this.pass.finish(host, this.kind, Infinity);
        if (this.coffeeAtPerch - host.coffee < Bird.LEARNED_MAX_LOSS) host.learned('bird');
      }
      // Fly up and back.
      const t = rel - this.perchEnd;
      this.setPosition(this.leaveAt.x - t * 40, this.leaveAt.y - t * 90);
      this.wing.setRotation(Math.sin(host.time * 22) * 0.7);
    }
  }

  /** Dive from high up toward the cup. */
  private approach(rel: number, host: ObstacleHost): void {
    const cupTop = host.groundY - CUP_TOP_ABOVE_FEET;
    const high = cupTop - 240;
    const t = clamp01((rel + 12) / 10);
    this.y = Phaser.Math.Linear(high, cupTop - 24, t * t * (3 - 2 * t));
    this.wing.setRotation(Math.sin(host.time * 22) * 0.7);
    // Coaching while it dives: the "now" part only starts once it sits on the rim.
    if (rel > -12 && host.speed > 0) {
      const lead = Math.max(0, (Bird.PERCH_REL - rel) / host.speed) + COACH.nowLeadS + 0.01;
      host.coach({ kind: 'bird', side: this.counter, lead, x: this.x + 0.5 * PPM });
    }
  }

  /** The side to hold against the bird's pull. */
  private get counter(): 1 | -1 {
    return this.side === 1 ? -1 : 1;
  }

  /** About where the cup reaches the bird (zone 0 to 1 m against the cup zone at 1.1 to 2.1 m). */
  private static readonly PERCH_REL = -2.1;
  /** Losing less coffee than this while the bird sits counts as handling it. */
  private static readonly LEARNED_MAX_LOSS = 8;

  cupInfluence(): Partial<CupInfluence> | null {
    return this.perched ? { torque: this.side * EFFECTS.birdTorque } : null;
  }

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase !== 'enter' || this.perchFrom !== null) return;
    this.perchFrom = this.lastRel;
    this.coffeeAtPerch = host.coffee;
    this.pass.start(host);
    host.cue('birdLand');
  }

  isPast(distanceM: number): boolean {
    const rel = distanceM - this.atM;
    return this.perchFrom === null ? rel > 8 : rel > this.perchEnd + 6;
  }
}

/**
 * Major obstacle: a tall parked van. It rocks, a "!" pops, then the upper cab door swings open
 * toward the camera so its free edge hangs over Milo's lane at head height. Milo has to duck
 * (hold right) the whole time he passes under it, or the cup goes flying. Like the dog, the rule
 * is the press, so the drift can never make it impossible; the forward lean costs a little coffee.
 */
export class CarDoor extends Obstacle {
  /** How far down the free edge drops when fully open (it swings toward the camera). */
  private static readonly SWING_DROP = 30;
  private readonly van: Phaser.GameObjects.Image;
  private readonly gap: Phaser.GameObjects.Rectangle;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly door: Phaser.GameObjects.Graphics;
  private readonly alert: Phaser.GameObjects.Image;
  private hit = false;
  private drawnOpen = -1;
  private alerted = false;
  /** Ducked only at the last moment: a near miss. */
  private lateDuck = false;

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'carDoor', atM);
    this.van = scene.add.image(0, 0, OB.car).setOrigin(OB_ORIGIN.car.x, OB_ORIGIN.car.y);
    this.gap = scene.add
      .rectangle(CAR_DOOR.x, CAR_DOOR.top, CAR_DOOR.width, CAR_DOOR.bottom - CAR_DOOR.top, ART.ink, 0.85)
      .setOrigin(0, 0)
      .setAlpha(0);
    // Shadow on Milo's lane under the open door, so it reads as being in his way.
    this.shadow = scene.add.ellipse(CAR_DOOR.x + 30, 50, 70, 14, ART.ink, 0.3).setAlpha(0);
    this.alert = scene.add.image(2.1 * PPM, -270, OB.alert).setOrigin(OB_ORIGIN.alert.x, OB_ORIGIN.alert.y);
    this.alert.setVisible(false);
    this.add([this.shadow, this.van, this.gap, this.alert]);
    this.setDepth(DEPTH.parked);
    // Drawn live as a skewed panel, in front of Milo.
    this.door = scene.add.graphics().setDepth(DEPTH.inFront);
  }

  protected animate(rel: number, host: ObstacleHost): void {
    const openAt = -(host.speed * 1.4 + 1);
    const rockFrom = openAt - host.speed * 1.0;
    const rocking = rel > rockFrom && rel < openAt + 1.2;
    const rock = rocking ? Math.sin(host.time * 38) * 2.5 : 0;
    this.y = host.roadTop + 30 + rock;

    const open = this.hit ? 1 : clamp01((rel - openAt) / 1.2);
    this.gap.setAlpha(open);
    this.shadow.setAlpha(open);
    this.door.setPosition(this.x, this.y);
    if (Math.abs(open - this.drawnOpen) > 0.01) this.drawDoor(open);

    const showAlert = rel > rockFrom && rel < 1.1 && !this.hit;
    this.alert.setVisible(showAlert);
    if (showAlert && !this.alerted) {
      this.alerted = true;
      host.cue('doorAlert');
    }
    if (showAlert) this.alert.setScale(1 + Math.sin(host.time * 14) * 0.08);

    // Hint from shortly before Milo's head reaches the door (rel 1.1) until he is past it.
    if (!this.hit && rel > 1.1 - host.speed * EFFECTS.hintLeadS && rel < 2.7) host.hint(1);
    // Coaching: explain while the van rocks, then "HOLD RIGHT!" until Milo is past the door.
    if (!this.hit && rel < 2.7 && host.speed > 0) {
      const lead = (1.1 - rel) / host.speed;
      if (lead <= COACH.readyLeadS) host.coach({ kind: 'carDoor', side: 1, lead, x: this.x + (CAR_DOOR.x + CAR_DOOR.width / 2) });
    }
  }

  private drawDoor(open: number): void {
    this.drawnOpen = open;
    const g = this.door;
    g.clear();
    if (open <= 0) return;
    const { x, top, bottom, width } = CAR_DOOR;
    const w = width * (1 - 0.2 * open);
    const drop = CarDoor.SWING_DROP * open;
    const panel = [
      new Phaser.Math.Vector2(x, top),
      new Phaser.Math.Vector2(x + w, top + drop),
      new Phaser.Math.Vector2(x + w, bottom + drop),
      new Phaser.Math.Vector2(x, bottom),
    ];
    g.fillStyle(ART.car, 1);
    g.fillPoints(panel, true);
    // Glass, inset.
    const inset = (px: number, py: number) => new Phaser.Math.Vector2(x + 7 + (w - 14) * px, top + 7 + drop * px + (bottom - top - 14) * py);
    g.fillStyle(ART.glass, 1);
    g.fillPoints([inset(0, 0), inset(1, 0), inset(1, 0.8), inset(0, 0.8)], true);
    g.lineStyle(4, ART.ink, 1);
    g.strokePoints([inset(0, 0), inset(1, 0), inset(1, 0.8), inset(0, 0.8)], true);
    // Thick free edge so the door reads as a solid slab sticking out.
    g.fillStyle(ART.carShade, 1);
    g.fillRect(x + w - 8, top + drop, 8, bottom - top);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.strokePoints(panel, true);
  }

  protected onContact(zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (zone.id !== 'door' || this.hit) return;
    if (phase === 'exit') {
      host.award(this.lateDuck ? 'close' : 'steady', this.kind);
      host.learned('carDoor');
      return;
    }
    if (phase === 'enter' && host.input === 1 && host.holdTime < COMBO.closeHoldS) this.lateDuck = true;
    if (host.input !== 1) {
      this.hit = true;
      host.mistake('carDoor');
      host.fail('dropped');
    }
  }

  destroy(fromScene?: boolean): void {
    this.door.destroy();
    super.destroy(fromScene);
  }
}

/**
 * Pickup: a cafe awning on the far sidewalk drips coffee right where the cup passes. Keep the cup
 * level (within 10 deg) while passing under it to catch a refill. Appears mostly in Recovery waves
 * and never decides a run on its own.
 */
export class Refill extends Obstacle {
  private readonly drops: Phaser.GameObjects.Image[] = [];
  private caught = false;

  constructor(scene: Phaser.Scene, atM: number) {
    super(scene, 'refill', atM);
    // The spout sits above the middle of the drip zone (1.2 m).
    const awning = scene.add
      .image(1.2 * PPM - 162, 0, WORLD_TEX.awning)
      .setOrigin(WORLD_ORIGIN.awning.x, WORLD_ORIGIN.awning.y);
    this.add(awning);
    if (christmasOn()) {
      // Snow and a garland on the awning (looks only).
      this.add(
        scene.add.image(awning.x, 0, XMAS_TEX.garland).setOrigin(WORLD_ORIGIN.awning.x, WORLD_ORIGIN.awning.y),
      );
    }
    for (let i = 0; i < 3; i++) {
      const drop = scene.add.image(0, 0, WORLD_TEX.drip).setDepth(DEPTH.behindMilo);
      this.drops.push(drop);
    }
    this.setDepth(DEPTH.parked);
  }

  protected animate(_rel: number, host: ObstacleHost): void {
    this.y = host.walkFarTop + 64;
    const spoutY = this.y - 250 + 84;
    const cupTop = host.groundY - CUP_TOP_ABOVE_FEET - 6;
    this.drops.forEach((drop, i) => {
      const t = (host.time * 1.8 + i / this.drops.length) % 1;
      drop
        .setPosition(this.x + 1.2 * PPM, Phaser.Math.Linear(spoutY, cupTop, t * t))
        .setScale(0.7 + t * 0.3)
        .setAlpha(this.caught ? 0 : t < 0.95 ? 1 : 0);
    });
  }

  protected onContact(_zone: ZoneSpec, phase: ContactPhase, host: ObstacleHost): void {
    if (phase === 'exit' || this.caught) return;
    if (Math.abs(host.tiltDeg) <= EFFECTS.refillMaxTilt) {
      this.caught = true;
      host.refill(EFFECTS.refillPct);
    }
  }

  destroy(fromScene?: boolean): void {
    this.drops.forEach((d) => d.destroy());
    super.destroy(fromScene);
  }
}
