import Phaser from 'phaser';
import { ART, FULL_CUP_FRACTION, PALETTE } from '../config';
import { coffeeShape, cupInterior, rippleSurface, type Pt } from '../art/coffeeSurface';
import { CUP, innerHalfWidthAt } from '../art/cupGeometry';
import { ORIGIN, TEX } from '../art/textures';
import { XMAS_ORIGIN, XMAS_TEX } from '../art/christmasTextures';
import { CHRISTMAS_SEASON, christmasOn } from '../systems/christmas';

type Mood = 'happy' | 'worried' | 'shocked';

/** Rest positions of each part, relative to Milo's feet (container origin). */
const POSE = {
  legBack: { x: -6, y: -56 },
  legFront: { x: 12, y: -56 },
  backpack: { x: -38, y: -98 },
  body: { x: 2, y: -92 },
  head: { x: 8, y: -168 },
  arm: { x: 20, y: -112 },
  cup: { x: 96, y: -74 },
} as const;

const EYES: ReadonlyArray<{ x: number; y: number }> = [
  { x: 12, y: 10 },
  { x: 40, y: 8 },
];
const EYE_W = 26;
const EYE_H = 32;
const MOUTH = { x: 30, y: 32 } as const;
/** Leg length from hip pivot to sole, px. */
const LEG_LENGTH = 58;
/** Arm length from shoulder pivot to hand center at scale 1, px. */
const ARM_LENGTH = 50;
/** Where the hand grips the cup, in cup coordinates. */
const GRIP: Pt = { x: -CUP.bottomHalfWidth + 6, y: -16 };
/** Forward lean makes Milo duck: px of crouch per degree past 8 deg, capped. */
const CROUCH_PER_DEG = 1.5;
const CROUCH_MAX = 36;
/** Holding right always ducks at least this much (car door), px. */
const DUCK = 32;
/** Holding left lifts the cup away from a jumping dog, px. */
const LIFT = 18;
/**
 * Leaning back pushes the cup forward this many px per degree (capped), so its top corner never
 * swings over his face: at -48 deg the corner sits about 102 px behind the pivot.
 */
const BACK_LEAN_PUSH = 1.7;
const BACK_LEAN_PUSH_MAX = 86;

/** Phaser 4's Graphics point methods want Vector2 instances. */
function toV2(points: Pt[]): Phaser.Math.Vector2[] {
  return points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
}

/**
 * Milo, the overconfident coffee courier. Placeholder art assembled from code-drawn parts so
 * each part can animate on its own (legs, bob, lean, face, cup, live coffee).
 *
 * The container origin is at his feet. Facing right. Call `setGround` for where he stands and
 * `setMotion` each frame for hops, leaps and weaves; `tick` applies both.
 */
export class Milo extends Phaser.GameObjects.Container {
  private readonly legBack: Phaser.GameObjects.Image;
  private readonly legFront: Phaser.GameObjects.Image;
  private readonly backpack: Phaser.GameObjects.Image;
  private readonly torso: Phaser.GameObjects.Image;
  private readonly arm: Phaser.GameObjects.Image;
  private readonly headRig: Phaser.GameObjects.Container;
  private readonly eyes: Phaser.GameObjects.Graphics;
  private readonly mouth: Phaser.GameObjects.Graphics;
  private readonly cupRig: Phaser.GameObjects.Container;
  private readonly coffee: Phaser.GameObjects.Graphics;
  private readonly steam: Phaser.GameObjects.Image[] = [];
  private readonly interior = cupInterior();
  /** Santa hat, candy cane cup walls and lid trim (only made in the Christmas season). */
  private readonly xmasParts: Phaser.GameObjects.Image[] = [];

  private running = false;
  private phase = 0;
  private tiltDeg = 0;
  private tiltVel = 0;
  private prevTiltVel = 0;
  private coffeePct = 100;
  /** Coffee surface lag behind the cup, degrees (liquid inertia). */
  private slosh = 0;
  private sloshVel = 0;
  /** Ripple height on the surface, px. Kicked up by impacts, decays on its own. */
  private ripple = 0;
  private ripplePhase = 0;
  private mood: Mood | null = null;
  private look = 99;
  private baseX = 0;
  private baseY = 0;
  private motionY = 0;
  private cupDropped = false;
  private shocked = false;
  /** Eased 0 to 1: holding right (duck) and holding left (lift the cup). */
  private duck = 0;
  private lift = 0;
  private hold: -1 | 0 | 1 = 0;
  /** Squash-and-stretch punch from landings and hits: strength and seconds since it started. */
  private punch = 0;
  private punchTime = 0;
  private wasAirborne = false;
  private airTime = 0;
  /** Called on every footstep while running on the ground. */
  onStep: (() => void) | null = null;
  /** Called when he touches down after a hop or leap, with the seconds he was in the air. */
  onLand: ((airSeconds: number) => void) | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);

    this.legBack = this.part(TEX.miloLeg, POSE.legBack, ORIGIN.miloLeg).setTint(0xd9dde8);
    this.backpack = this.part(TEX.miloBackpack, POSE.backpack);
    this.torso = this.part(TEX.miloBody, POSE.body);
    this.legFront = this.part(TEX.miloLeg, POSE.legFront, ORIGIN.miloLeg);

    // Head with live face.
    this.headRig = scene.add.container(POSE.head.x, POSE.head.y);
    const head = scene.add.image(0, 0, TEX.miloHead);
    const cheek = scene.add.ellipse(46, 30, 18, 12, ART.cheek, 0.6);
    this.eyes = scene.add.graphics();
    this.mouth = scene.add.graphics();
    const helmet = scene.add
      .image(-2, -14, TEX.miloHelmet)
      .setOrigin(ORIGIN.miloHelmet.x, ORIGIN.miloHelmet.y);
    this.headRig.add([head, cheek, this.eyes, this.mouth, helmet]);
    if (CHRISTMAS_SEASON) {
      const hat = scene.add.image(-2, -14, XMAS_TEX.hat).setOrigin(XMAS_ORIGIN.hat.x, XMAS_ORIGIN.hat.y);
      this.headRig.add(hat);
      this.xmasParts.push(hat);
    }

    // Cup, pivoted at its base where Milo holds it.
    this.cupRig = scene.add.container(POSE.cup.x, POSE.cup.y);
    const shell = scene.add
      .image(0, 0, TEX.cupShell)
      .setOrigin(ORIGIN.cupShell.x, ORIGIN.cupShell.y);
    this.coffee = scene.add.graphics();
    const lid = scene.add
      .image(0, -CUP.height + 3, TEX.cupLid)
      .setOrigin(ORIGIN.cupLid.x, ORIGIN.cupLid.y);
    this.cupRig.add([shell, this.coffee, lid]);
    if (CHRISTMAS_SEASON) {
      // The stripes cover only the cup walls (under the coffee), the trim sits on the lid band.
      const stripes = scene.add
        .image(0, 0, XMAS_TEX.cupStripes)
        .setOrigin(ORIGIN.cupShell.x, ORIGIN.cupShell.y);
      const trim = scene.add
        .image(0, -CUP.height + 3, XMAS_TEX.lidTrim)
        .setOrigin(ORIGIN.cupLid.x, ORIGIN.cupLid.y);
      this.cupRig.addAt(stripes, 1);
      this.cupRig.add(trim);
      this.xmasParts.push(stripes, trim);
    }
    for (let i = 0; i < 3; i++) {
      const puff = scene.add.image(-10 + i * 10, -CUP.height - 24, TEX.puff).setAlpha(0);
      this.steam.push(puff);
      this.cupRig.add(puff);
    }

    this.arm = this.part(TEX.miloArm, POSE.arm, ORIGIN.miloArm);

    // Back to front.
    this.add([this.legBack, this.backpack, this.torso, this.legFront, this.headRig, this.cupRig, this.arm]);

    this.drawCoffee(0, 0);
    this.setFace('happy', 0);
    this.startSteam();
    this.setChristmas(christmasOn());
    scene.add.existing(this);
  }

  /** Christmas look on or off (Settings can switch it while Home shows him). */
  setChristmas(on: boolean): this {
    for (const part of this.xmasParts) part.setVisible(on);
    return this;
  }

  /** Where Milo stands (feet). Motion offsets are added on top in `tick`. */
  setGround(x: number, y: number): this {
    this.baseX = x;
    this.baseY = y;
    this.setPosition(x, y + this.motionY);
    return this;
  }

  /** Vertical offset for this frame: negative is up (hop, leap), positive is down or nearer. */
  setMotion(offsetY: number): this {
    this.motionY = offsetY;
    return this;
  }

  /** True while a leap or hop lifts him clearly off the road. */
  get airborne(): boolean {
    return this.motionY < -20;
  }

  setRunning(running: boolean): this {
    this.running = running;
    return this;
  }

  /** Cup tilt in degrees (negative left/back, positive right/forward) and its angular velocity. */
  setTilt(deg: number, velDegPerSec = 0): this {
    this.tiltDeg = deg;
    this.tiltVel = velDegPerSec;
    return this;
  }

  /** Which side the player holds: right ducks, left lifts the cup away. */
  setHold(dir: -1 | 0 | 1): this {
    this.hold = dir;
    return this;
  }

  /** Coffee left, 0 to 100 percent of a full cup. */
  setCoffee(pct: number): this {
    this.coffeePct = Phaser.Math.Clamp(pct, 0, 100);
    return this;
  }

  /** Makes the coffee surface ripple (impacts, kicks). */
  splash(strength: number): void {
    this.ripple = Math.min(14, this.ripple + strength);
  }

  /** Squash and stretch: a springy wobble of the whole body (landings, hits). 0 to 1. */
  impact(strength: number): void {
    this.punch = Math.max(this.punch * Math.exp(-7 * this.punchTime), Math.min(1, strength));
    this.punchTime = 0;
  }

  /** Locks the shocked face (run over). */
  setShocked(): void {
    this.shocked = true;
    this.steam.forEach((p) => p.setVisible(false));
  }

  /** Fail animation: the cup flies out of his hands and Milo is shocked. */
  dropCup(): void {
    if (this.cupDropped) return;
    this.cupDropped = true;
    this.setShocked();
    const rig = this.cupRig;
    const { x, y } = rig;
    this.scene.tweens.add({ targets: rig, x: x + 180, rotation: rig.rotation + 7, duration: 650 });
    this.scene.tweens.add({
      targets: rig,
      y: y - 150,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.scene.tweens.add({ targets: rig, y: y + 70, duration: 390, ease: 'Quad.easeIn' });
      },
    });
  }

  /** A point given in cup coordinates, in scene (screen) coordinates. */
  cupPointWorld(local: Pt): Pt {
    const r = this.cupRig.rotation;
    const cx = this.cupRig.x + local.x * Math.cos(r) - local.y * Math.sin(r);
    const cy = this.cupRig.y + local.x * Math.sin(r) + local.y * Math.cos(r);
    return { x: this.x + cx * this.scaleX, y: this.y + cy * this.scaleY };
  }

  /** The rim corner on the low side, where spilled coffee pours out. */
  lowRimWorld(): Pt {
    const side = this.tiltDeg >= 0 ? 1 : -1;
    return this.cupPointWorld({ x: side * (innerHalfWidthAt(CUP.height) + CUP.wall * 0.5), y: -CUP.height + 4 });
  }

  /** Advances animation. Call once per frame. */
  tick(dtSec: number, speedMps: number): void {
    const stepsPerSec = this.running ? 2.4 + speedMps * 0.18 : 0.6;
    const prevPhase = this.phase;
    this.phase += dtSec * stepsPerSec * Math.PI * 2;
    // One footstep every half cycle, only on the ground.
    if (this.running && !this.airborne && Math.floor(this.phase / Math.PI) > Math.floor(prevPhase / Math.PI)) {
      this.onStep?.();
    }
    // Touchdown after a hop or a leap.
    if (this.airborne) this.airTime += dtSec;
    if (this.wasAirborne && !this.airborne) {
      this.impact(Math.min(1, 0.35 + this.airTime));
      this.onLand?.(this.airTime);
      this.airTime = 0;
    }
    this.wasAirborne = this.airborne;

    const swing = Math.sin(this.phase);
    const bounce = this.running ? Math.abs(swing) : (swing + 1) * 0.25;
    const headBounce = this.running ? Math.abs(Math.sin(this.phase - 0.35)) : bounce;

    // Holding right or leaning forward ducks the whole upper body; the hips drop and the legs bend
    // to keep the feet down. Holding left lifts the cup.
    const ease = 1 - Math.exp(-14 * dtSec);
    this.duck += ((this.hold === 1 ? 1 : 0) - this.duck) * ease;
    this.lift += ((this.hold === -1 ? 1 : 0) - this.lift) * ease;
    const crouch = Math.max(
      this.duck * DUCK,
      Math.min(CROUCH_MAX, Math.max(0, this.tiltDeg - 8) * CROUCH_PER_DEG),
    );
    const legScale = (LEG_LENGTH - crouch * 0.5) / LEG_LENGTH;
    const air = this.airborne;
    this.legFront.setRotation(air ? -0.7 : this.running ? swing * 0.6 : 0);
    this.legBack.setRotation(air ? 0.55 : this.running ? -swing * 0.6 : 0);
    this.legFront.setY(POSE.legFront.y + crouch * 0.5).setScale(1, legScale);
    this.legBack.setY(POSE.legBack.y + crouch * 0.5).setScale(1, legScale);

    this.torso.y = POSE.body.y - bounce * 6 + crouch;
    this.backpack.y = POSE.backpack.y - headBounce * 6 + crouch;
    this.backpack.setRotation(this.running ? Math.sin(this.phase * 2) * 0.05 : 0);
    this.headRig.y = POSE.head.y - headBounce * 8 + crouch;
    this.arm.y = POSE.arm.y - bounce * 5 + crouch * 0.8;
    this.setPosition(this.baseX, this.baseY + this.motionY);

    // Squash and stretch, anchored at the feet: the running bounce, a stretch while airborne, and a
    // springy punch after landings and hits.
    this.punchTime += dtSec;
    const punch = this.punch * Math.exp(-7 * this.punchTime) * Math.cos(this.punchTime * 26);
    const stretch = this.airborne ? -0.06 : 0;
    const squash =
      (this.running ? Math.cos(this.phase * 2) * 0.035 : Math.sin(this.phase) * 0.012) + punch * 0.2 + stretch;
    this.setScale(1 + squash, 1 - squash);

    // Lean with the cup. Leaning back pushes the cup forward so it clears his face.
    const tiltRad = Phaser.Math.DegToRad(this.tiltDeg);
    const back = Math.max(0, -this.tiltDeg);
    if (!this.cupDropped) {
      this.cupRig.setPosition(
        POSE.cup.x + Math.min(BACK_LEAN_PUSH_MAX, back * BACK_LEAN_PUSH),
        POSE.cup.y - bounce * 5 + crouch * 0.8 - back * 0.3 - this.lift * LIFT,
      );
      this.cupRig.setRotation(tiltRad);
      this.reachForCup();
    }
    this.torso.setRotation(tiltRad * 0.1);
    this.headRig.setRotation(tiltRad * 0.08);

    this.updateCoffee(dtSec, bounce);

    // Face: eyes follow the cup, panic when it leans too far.
    const look = Phaser.Math.Clamp(this.tiltDeg / 40, -1, 1);
    const mood: Mood = this.shocked ? 'shocked' : Math.abs(this.tiltDeg) > 30 ? 'worried' : 'happy';
    this.setFace(mood, this.shocked ? 0 : look);
  }

  private part(
    key: string,
    pos: { x: number; y: number },
    origin: { x: number; y: number } = { x: 0.5, y: 0.5 },
  ): Phaser.GameObjects.Image {
    return this.scene.add.image(pos.x, pos.y, key).setOrigin(origin.x, origin.y);
  }

  /** Points and stretches the arm so the hand stays on the cup at any tilt. */
  private reachForCup(): void {
    const r = this.cupRig.rotation;
    const gx = this.cupRig.x + GRIP.x * Math.cos(r) - GRIP.y * Math.sin(r);
    const gy = this.cupRig.y + GRIP.x * Math.sin(r) + GRIP.y * Math.cos(r);
    const dx = gx - this.arm.x;
    const dy = gy - this.arm.y;
    this.arm.setRotation(Math.atan2(-dx, dy));
    this.arm.setScale(1, Phaser.Math.Clamp(Math.hypot(dx, dy) / ARM_LENGTH, 0.6, 1.8));
  }

  /** Liquid inertia, ripples and the redraw of the coffee. */
  private updateCoffee(dt: number, bounce: number): void {
    if (dt > 0) {
      const accel = Phaser.Math.Clamp((this.tiltVel - this.prevTiltVel) / dt, -8000, 8000);
      this.prevTiltVel = this.tiltVel;
      const sloshAcc = -70 * this.slosh - 8 * this.sloshVel + accel * 0.02;
      this.sloshVel += sloshAcc * dt;
      this.slosh = Phaser.Math.Clamp(this.slosh + this.sloshVel * dt, -18, 18);
      this.ripple *= Math.exp(-3 * dt);
      this.ripplePhase += dt * 10;
    }
    this.drawCoffee(this.ripple + 0.8 + bounce * 1.2, this.ripplePhase);
  }

  private drawCoffee(amplitude: number, phase: number): void {
    const g = this.coffee;
    g.clear();
    const angle = this.cupDropped ? this.cupRig.rotation : Phaser.Math.DegToRad(this.tiltDeg - this.slosh);
    const shape = coffeeShape(this.interior, angle, (FULL_CUP_FRACTION * this.coffeePct) / 100);
    if (shape.poly.length >= 3) {
      const { poly, surface } = rippleSurface(
        shape,
        (s) => amplitude * Math.sin(s * Math.PI * 3 + phase) * Math.sin(s * Math.PI),
        12,
      );
      g.fillStyle(PALETTE.coffee, 1);
      g.fillPoints(toV2(poly), true);
      if (surface.length > 1) {
        g.lineStyle(5, ART.coffeeCrema, 1);
        g.strokePoints(toV2(surface), false);
        // Foam bubbles drifting along the surface.
        g.fillStyle(0xc89b6d, 0.95);
        for (let i = 0; i < 3; i++) {
          const s = (phase * 0.04 + i / 3) % 1;
          const p = surface[Math.min(surface.length - 1, Math.floor(s * surface.length))];
          g.fillCircle(p.x - shape.up.x * 3, p.y - shape.up.y * 3, 2.4 + (i % 2));
        }
      }
    }
    // Gloss along the inner wall so the cup reads as a container.
    g.lineStyle(5, ART.white, 0.35);
    g.lineBetween(-innerHalfWidthAt(16) + 6, -16, -innerHalfWidthAt(CUP.height - 16) + 6, -(CUP.height - 16));
  }

  private setFace(mood: Mood, look: number): void {
    const roundedLook = Math.round(look * 10) / 10;
    if (mood === this.mood && roundedLook === this.look) return;
    this.mood = mood;
    this.look = roundedLook;

    const wide = mood === 'shocked' ? 1.25 : mood === 'worried' ? 1.15 : 1;
    const g = this.eyes;
    g.clear();
    for (const eye of EYES) {
      g.fillStyle(ART.white, 1);
      g.fillEllipse(eye.x, eye.y, EYE_W * wide, EYE_H * wide);
      g.lineStyle(4, ART.ink, 1);
      g.strokeEllipse(eye.x, eye.y, EYE_W * wide, EYE_H * wide);
      const px = eye.x + 2 + roundedLook * 4;
      const py = eye.y + 2;
      g.fillStyle(ART.ink, 1);
      g.fillCircle(px, py, mood === 'happy' ? 8 : mood === 'shocked' ? 4.5 : 6);
      g.fillStyle(ART.white, 1);
      g.fillCircle(px + 2.5, py - 2.5, 2.8);
    }

    const m = this.mouth;
    m.clear();
    if (mood === 'shocked') {
      m.fillStyle(ART.ink, 1);
      m.fillEllipse(MOUTH.x, MOUTH.y + 4, 16, 20);
      m.fillStyle(PALETTE.danger, 1);
      m.fillEllipse(MOUTH.x, MOUTH.y + 9, 9, 7);
    } else if (mood === 'worried') {
      m.fillStyle(ART.ink, 1);
      m.fillEllipse(MOUTH.x, MOUTH.y + 2, 11, 13);
      m.fillStyle(PALETTE.danger, 1);
      m.fillEllipse(MOUTH.x, MOUTH.y + 5, 6, 5);
    } else {
      m.lineStyle(4, ART.ink, 1);
      m.beginPath();
      m.arc(MOUTH.x, MOUTH.y - 8, 10, Math.PI * 0.15, Math.PI * 0.85, false);
      m.strokePath();
    }
  }

  private startSteam(): void {
    this.steam.forEach((puff, i) => {
      this.scene.tweens.add({
        targets: puff,
        y: { from: -CUP.height - 16, to: -CUP.height - 70 },
        alpha: { from: 0.75, to: 0 },
        scale: { from: 0.45, to: 1.1 },
        duration: 1300,
        delay: i * 430,
        repeat: -1,
        ease: 'Sine.easeOut',
      });
    });
  }
}
