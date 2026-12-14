import Phaser from 'phaser';
import { DEPTH, REDUCED_MOTION, XMAS_FX } from '../config';
import { CURB_SNOW, XMAS_TEX } from '../art/christmasTextures';
import { TEX } from '../art/textures';
import { CHRISTMAS_SEASON } from '../systems/christmas';
import { ROAD_TEX, WORLD_TEX } from '../art/worldTextures';
import { ENVIRONMENTS, type EnvDef } from '../systems/environments';
import { lerpColor } from '../utils/color';

/** Fixed band heights in world units. Only the vertical placement adapts to the screen. */
const BAND = {
  walkFar: 70,
  road: 170,
  curb: 26,
  buildings: 440,
  /** Milo's feet sit this far below the top of the road. */
  feetInRoad: 78,
} as const;

/** Parallax factors relative to the road (1 = moves with the gameplay plane). */
const PARALLAX = {
  clouds: 0.05,
  dream: 0.12,
  buildings: 0.3,
  walkFar: 1,
  road: 1,
  near: 1.12,
} as const;

/** Seconds for one environment to blend into the next. */
const BLEND_S = 1.4;

/** Christmas layers (GAME_DESIGN section 12b), made only in the season. */
interface XmasLayers {
  roofs: Phaser.GameObjects.TileSprite;
  lights: Phaser.GameObjects.TileSprite;
  glow: Phaser.GameObjects.TileSprite;
  curbSnow: Phaser.GameObjects.TileSprite;
  /** Null with reduced motion: no falling snow then. */
  snow: Phaser.GameObjects.Particles.ParticleEmitter | null;
}

interface Look {
  skyTop: number;
  skyBottom: number;
  backTint: number;
  cloudAlpha: number;
  lightColor: number;
  lightAlpha: number;
  neon: number;
  dream: number;
}

function lookOf(env: EnvDef): Look {
  return {
    skyTop: env.skyTop,
    skyBottom: env.skyBottom,
    backTint: env.backTint,
    cloudAlpha: env.cloudAlpha,
    lightColor: env.light.color,
    lightAlpha: env.light.alpha,
    neon: env.id === 'night' ? 1 : 0,
    dream: env.decor === 'dream' ? 1 : 0,
  };
}

/**
 * The side-scrolling street: sky, clouds, skyline, far sidewalk, road, near curb and paving.
 * Layers are TileSprites, so scrolling is only a texture offset. Environments (GAME_DESIGN
 * section 12) blend the sky, background tint, lighting, road pattern, neon, rain and dream decor.
 */
export class StreetWorld {
  /** Y of Milo's feet (and later, of obstacles on the road). */
  groundY = 0;
  /** Top of the road and of the far sidewalk (parked cars, crossing dogs). */
  roadTop = 0;
  walkFarTop = 0;
  /** Top and bottom of the near paving, where the touch hints sit. */
  pavingTop = 0;
  pavingBottom = 0;

  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly clouds: Phaser.GameObjects.TileSprite;
  private readonly dreamCups: Phaser.GameObjects.Image[] = [];
  private readonly buildings: Phaser.GameObjects.TileSprite;
  private readonly neon: Phaser.GameObjects.TileSprite;
  private readonly walkFar: Phaser.GameObjects.TileSprite;
  private readonly light: Phaser.GameObjects.Rectangle;
  private readonly road: Phaser.GameObjects.TileSprite;
  private readonly roadNext: Phaser.GameObjects.TileSprite;
  private readonly curb: Phaser.GameObjects.TileSprite;
  private readonly paving: Phaser.GameObjects.TileSprite;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rainZone = new Phaser.Geom.Rectangle(0, -60, 800, 10);
  private readonly xmas: XmasLayers | null = null;
  private readonly snowZone = new Phaser.Geom.Rectangle(0, -30, 800, 10);
  private christmas = false;

  private width = 0;
  private skyBottomY = 0;
  private from: Look;
  private to: Look;
  private look: Look;
  private blend = 1;
  private env: EnvDef = ENVIRONMENTS[0];
  private time = 0;

  constructor(scene: Phaser.Scene) {
    this.sky = scene.add.graphics();
    const tile = (key: string) => scene.add.tileSprite(0, 0, 16, 16, key).setOrigin(0, 0);
    this.clouds = tile(TEX.clouds);
    for (let i = 0; i < 6; i++) {
      this.dreamCups.push(scene.add.image(0, 0, WORLD_TEX.dreamCup).setAlpha(0).setScale(0.7 + (i % 3) * 0.2));
    }
    this.buildings = tile(TEX.buildings);
    const roofs = CHRISTMAS_SEASON ? tile(XMAS_TEX.roofs) : null;
    this.neon = tile(WORLD_TEX.neon).setAlpha(0);
    const lights = CHRISTMAS_SEASON ? tile(XMAS_TEX.lights) : null;
    this.walkFar = tile(TEX.walkFar);
    // Lighting tints the background only, so gameplay objects stay readable.
    this.light = scene.add.rectangle(0, 0, 10, 10, 0x000000, 1).setOrigin(0, 0).setAlpha(0);
    // The glow of the lights sits above the lighting, so they shine at night.
    const glow = CHRISTMAS_SEASON ? tile(XMAS_TEX.glow).setBlendMode(Phaser.BlendModes.ADD) : null;
    this.road = tile(ROAD_TEX.dashed);
    this.roadNext = tile(ROAD_TEX.dashed).setAlpha(0);
    this.curb = tile(TEX.curb);
    const curbSnow = CHRISTMAS_SEASON ? tile(XMAS_TEX.curbSnow) : null;
    this.paving = tile(TEX.paving);
    if (roofs && lights && glow && curbSnow) {
      // Behind every gameplay object (they all have a higher depth), in front of the street.
      const snow = REDUCED_MOTION
        ? null
        : scene.add.particles(0, 0, XMAS_TEX.snow, {
            emitting: false,
            lifespan: XMAS_FX.snowLifeMs,
            speedY: { min: XMAS_FX.snowFallMin, max: XMAS_FX.snowFallMax },
            speedX: { min: -50, max: 20 },
            scale: { min: 0.35, max: 1 },
            alpha: { min: 0.6, max: 0.95 },
            frequency: XMAS_FX.snowEveryMs,
            quantity: 1,
            emitZone: { type: 'random', source: this.snowZone, quantity: 0 },
          });
      this.xmas = { roofs, lights, glow, curbSnow, snow };
      for (const layer of [roofs, lights, glow, curbSnow]) layer.setVisible(false);
    }
    this.rain = scene.add
      .particles(0, 0, WORLD_TEX.rain, {
        emitting: false,
        lifespan: 900,
        speedY: { min: 1100, max: 1400 },
        speedX: -240,
        rotate: 12,
        frequency: 16,
        quantity: 2,
        alpha: { start: 0.75, end: 0.35 },
        emitZone: { type: 'random', source: this.rainZone, quantity: 0 },
      })
      .setDepth(DEPTH.air);

    this.from = lookOf(this.env);
    this.to = this.from;
    this.look = this.from;
  }

  /** `roadAt` is where the road starts, as a share of the height (Home lifts it for its buttons). */
  layout(width: number, height: number, roadAt = 0.6): void {
    const roadTop = Math.round(height * roadAt);
    const walkFarTop = roadTop - BAND.walkFar;
    const buildingsTop = walkFarTop + 6 - BAND.buildings;
    const curbTop = roadTop + BAND.road;
    this.pavingTop = curbTop + BAND.curb;
    this.pavingBottom = height;
    this.groundY = roadTop + BAND.feetInRoad;
    this.roadTop = roadTop;
    this.walkFarTop = walkFarTop;
    this.width = width;
    this.skyBottomY = walkFarTop + 10;

    this.place(this.clouds, Math.max(70, buildingsTop - 120), width, 220);
    this.place(this.buildings, buildingsTop, width, BAND.buildings);
    this.place(this.neon, buildingsTop, width, BAND.buildings);
    this.place(this.walkFar, walkFarTop, width, BAND.walkFar);
    this.light.setSize(width, roadTop);
    this.place(this.road, roadTop, width, BAND.road);
    this.place(this.roadNext, roadTop, width, BAND.road);
    this.place(this.curb, curbTop, width, BAND.curb);
    this.place(this.paving, this.pavingTop, width, Math.max(1, height - this.pavingTop));
    this.rainZone.setTo(0, -60, width + 400, 10);
    if (this.xmas) {
      this.place(this.xmas.roofs, buildingsTop, width, BAND.buildings);
      this.place(this.xmas.lights, buildingsTop, width, BAND.buildings);
      this.place(this.xmas.glow, buildingsTop, width, BAND.buildings);
      this.place(this.xmas.curbSnow, curbTop - CURB_SNOW.above, width, CURB_SNOW.h);
      this.snowZone.setTo(-20, -30, width + 40, 10);
    }
    this.dreamCups.forEach((cup, i) => cup.setPosition(((i + 0.5) * width) / this.dreamCups.length, 120 + (i % 3) * 90));
    this.apply();
  }

  /** Starts blending into an environment (instantly for the first one). */
  setEnvironment(env: EnvDef, instant = false): void {
    if (env.id === this.env.id && !instant) return;
    this.env = env;
    this.from = { ...this.look };
    this.to = lookOf(env);
    this.blend = instant ? 1 : 0;
    const key = ROAD_TEX[env.road];
    if (instant) {
      this.road.setTexture(key);
      this.roadNext.setAlpha(0);
    } else {
      this.roadNext.setTexture(key).setAlpha(0);
    }
    this.rain.emitting = env.weather === 'rain';
    this.updateSnow();
    this.apply();
  }

  /**
   * Shows or hides the Christmas layers (only exist in the season). Snow falls everywhere except
   * on the rainy street, which keeps its rain.
   */
  setChristmas(on: boolean): void {
    if (!this.xmas) return;
    const was = this.christmas;
    this.christmas = on;
    const { roofs, lights, glow, curbSnow, snow } = this.xmas;
    for (const layer of [roofs, lights, glow, curbSnow]) layer.setVisible(on);
    if (snow && !on) snow.killAll();
    this.updateSnow(on && !was);
  }

  private updateSnow(prefill = false): void {
    const snow = this.xmas?.snow;
    if (!snow) return;
    const want = this.christmas && this.env.weather !== 'rain';
    snow.emitting = want;
    // Fill the sky at once instead of waiting for the first flakes to fall.
    if (want && prefill) snow.fastForward(XMAS_FX.snowLifeMs * 0.6);
  }

  /** Advances blends and ambient animation. Call once per frame. */
  update(dt: number): void {
    this.time += dt;
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / BLEND_S);
      this.roadNext.setAlpha(this.blend);
      if (this.blend >= 1) {
        this.road.setTexture(this.roadNext.texture.key);
        this.roadNext.setAlpha(0);
      }
      this.apply();
    }
    this.dreamCups.forEach((cup, i) => {
      cup.y += Math.sin(this.time * 1.3 + i) * 0.25;
      cup.rotation = Math.sin(this.time * 0.8 + i * 2) * 0.2;
    });
    if (this.xmas && this.christmas) {
      const base = XMAS_FX.glowDay + (XMAS_FX.glowNight - XMAS_FX.glowDay) * this.look.neon;
      const twinkle = REDUCED_MOTION ? 1 : 1 - XMAS_FX.twinkle * (0.5 + 0.5 * Math.sin(this.time * 4));
      this.xmas.glow.setAlpha(base * twinkle);
    }
  }

  /** Scrolls every layer by `px` world pixels at the gameplay plane. */
  scroll(px: number): void {
    this.clouds.tilePositionX += px * PARALLAX.clouds;
    this.buildings.tilePositionX += px * PARALLAX.buildings;
    this.neon.tilePositionX += px * PARALLAX.buildings;
    this.walkFar.tilePositionX += px * PARALLAX.walkFar;
    this.road.tilePositionX += px * PARALLAX.road;
    this.roadNext.tilePositionX = this.road.tilePositionX;
    this.curb.tilePositionX += px * PARALLAX.near;
    this.paving.tilePositionX += px * PARALLAX.near;
    for (const cup of this.dreamCups) {
      cup.x -= px * PARALLAX.dream;
      if (cup.x < -60) cup.x += this.width + 120;
    }
    if (this.xmas) {
      const { roofs, lights, glow, curbSnow, snow } = this.xmas;
      roofs.tilePositionX = this.buildings.tilePositionX;
      lights.tilePositionX = this.buildings.tilePositionX;
      glow.tilePositionX = this.buildings.tilePositionX;
      curbSnow.tilePositionX = this.curb.tilePositionX;
      // Flakes drift back with the scenery and wrap around, so the sky stays evenly filled.
      const dx = px * XMAS_FX.snowParallax;
      if (this.christmas) snow?.forEachAlive((p) => {
        p.x -= dx;
        if (p.x < -20) p.x += this.width + 40;
      }, this);
    }
  }

  /** Slow ambient drift for idle screens. */
  drift(px: number): void {
    this.clouds.tilePositionX += px;
  }

  private apply(): void {
    const t = this.blend * this.blend * (3 - 2 * this.blend);
    const a = this.from;
    const b = this.to;
    const mix = (x: number, y: number) => x + (y - x) * t;
    this.look = {
      skyTop: lerpColor(a.skyTop, b.skyTop, t),
      skyBottom: lerpColor(a.skyBottom, b.skyBottom, t),
      backTint: lerpColor(a.backTint, b.backTint, t),
      cloudAlpha: mix(a.cloudAlpha, b.cloudAlpha),
      lightColor: lerpColor(a.lightColor, b.lightColor, t),
      lightAlpha: mix(a.lightAlpha, b.lightAlpha),
      neon: mix(a.neon, b.neon),
      dream: mix(a.dream, b.dream),
    };
    const l = this.look;
    this.sky.clear();
    this.sky.fillGradientStyle(l.skyTop, l.skyTop, l.skyBottom, l.skyBottom, 1);
    this.sky.fillRect(0, 0, this.width, this.skyBottomY);
    this.clouds.setAlpha(l.cloudAlpha);
    this.buildings.setTint(l.backTint);
    this.xmas?.roofs.setTint(l.backTint);
    this.walkFar.setTint(lerpColor(0xffffff, l.backTint, 0.5));
    this.light.setFillStyle(l.lightColor, 1).setAlpha(l.lightAlpha);
    this.neon.setAlpha(l.neon);
    for (const cup of this.dreamCups) cup.setAlpha(l.dream * 0.75);
  }

  private place(ts: Phaser.GameObjects.TileSprite, y: number, width: number, height: number): void {
    ts.setPosition(0, y);
    ts.setSize(width, height);
  }
}
