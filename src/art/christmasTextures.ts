import Phaser from 'phaser';
import { ART, OUTLINE, XMAS } from '../config';
import { hex, rgba } from '../utils/color';
import { mulberry32 } from '../utils/random';
import { INK, fillAndOutline, makeTexture, roundRectPath, type Ctx } from './canvasKit';
import { cupInterior } from './coffeeSurface';
import { CUP } from './cupGeometry';
import { SKYLINE, skylineLayout } from './skyline';

/**
 * Christmas theme art (GAME_DESIGN section 12b), drawn at boot only in the season. Every piece is
 * an overlay on top of the normal art, so turning the theme off just hides it.
 */
export const XMAS_TEX = {
  snow: 'xmas-snow',
  roofs: 'xmas-roofs',
  lights: 'xmas-lights',
  glow: 'xmas-glow',
  curbSnow: 'xmas-curb-snow',
  hat: 'xmas-hat',
  cupStripes: 'xmas-cup-stripes',
  lidTrim: 'xmas-lid-trim',
  garland: 'xmas-garland',
} as const;

/** Hat pivot: the center of the helmet dome, so it is placed exactly like the helmet. */
const HAT = { w: 170, h: 92, domeX: 90, domeY: 112 } as const;

export const XMAS_ORIGIN = {
  hat: { x: HAT.domeX / HAT.w, y: HAT.domeY / HAT.h },
} as const;

/** Height of the snow strip on the near curb, and how far it reaches above the curb. */
export const CURB_SNOW = { h: 22, above: 10 } as const;

/** Where the bulbs of one building hang: along a sagging wire just under the roof trim. */
function bulbsOf(b: { x: number; y: number; w: number }): Array<{ x: number; y: number }> {
  const y = b.y + 13;
  const x0 = b.x + 8;
  const x1 = b.x + b.w - 8;
  const n = Math.max(2, Math.floor((x1 - x0) / 20));
  const out: Array<{ x: number; y: number }> = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    // Quadratic sag: 12 px in the middle.
    out.push({ x: x0 + (x1 - x0) * t, y: y + 4 * 12 * t * (1 - t) + 5 });
  }
  return out;
}

function stripes(ctx: Ctx, w: number, h: number, gap: number, width: number): void {
  ctx.fillStyle = hex(XMAS.snow);
  for (let k = -h; k < w + h; k += gap) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + width, 0);
    ctx.lineTo(k + width - h * 0.7, h);
    ctx.lineTo(k - h * 0.7, h);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawChristmasTextures(scene: Phaser.Scene): void {
  // Soft round snowflake.
  makeTexture(scene, XMAS_TEX.snow, 16, 16, (ctx) => {
    const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 7.5);
    g.addColorStop(0, rgba(XMAS.snow, 1));
    g.addColorStop(0.55, rgba(XMAS.snow, 0.9));
    g.addColorStop(1, rgba(XMAS.snow, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
  });

  const buildings = skylineLayout();

  // Snow on every roof and rooftop box: outlines first, then the fills, so caps of neighbours merge.
  makeTexture(scene, XMAS_TEX.roofs, SKYLINE.width, SKYLINE.height, (ctx) => {
    const rng = mulberry32(2512);
    const shapes: Array<(c: Ctx) => void> = [];
    for (const b of buildings) {
      shapes.push((c) => roundRectPath(c, b.x - 1, b.y - 8, b.w + 2, 16, 8));
      for (let x = b.x + 12; x < b.x + b.w - 12; x += 16 + rng() * 14) {
        const r = 5 + rng() * 5;
        const lump = x;
        shapes.push((c) => {
          c.beginPath();
          c.arc(lump, b.y - 6, r, 0, Math.PI * 2);
        });
        if (rng() < 0.6) {
          const drip = 3 + rng() * 4;
          shapes.push((c) => {
            c.beginPath();
            c.arc(lump + 4, b.y + 7, drip, 0, Math.PI * 2);
          });
        }
      }
      const roof = b.roof;
      if (roof) shapes.push((c) => roundRectPath(c, roof.x - 2, roof.y - 6, roof.w + 4, 12, 6));
    }
    ctx.strokeStyle = rgba(ART.buildingInk, 0.8);
    ctx.lineWidth = 5;
    for (const shape of shapes) {
      shape(ctx);
      ctx.stroke();
    }
    ctx.fillStyle = hex(XMAS.snow);
    for (const shape of shapes) {
      shape(ctx);
      ctx.fill();
    }
  });

  // String lights: a dark wire with colored bulbs on every building.
  makeTexture(scene, XMAS_TEX.lights, SKYLINE.width, SKYLINE.height, (ctx) => {
    let k = 0;
    for (const b of buildings) {
      const bulbs = bulbsOf(b);
      ctx.strokeStyle = rgba(ART.ink, 0.75);
      ctx.lineWidth = 2;
      ctx.beginPath();
      bulbs.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y - 5) : ctx.lineTo(p.x, p.y - 5)));
      ctx.stroke();
      for (const p of bulbs) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 4, 5.5, 0, 0, Math.PI * 2);
        fillAndOutline(ctx, hex(XMAS.bulbs[k++ % XMAS.bulbs.length]), 1.5);
      }
    }
  });

  // Soft glow around each bulb (shown brighter at night, twinkles).
  makeTexture(scene, XMAS_TEX.glow, SKYLINE.width, SKYLINE.height, (ctx) => {
    let k = 0;
    for (const b of buildings) {
      for (const p of bulbsOf(b)) {
        const color = XMAS.bulbs[k++ % XMAS.bulbs.length];
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 15);
        g.addColorStop(0, rgba(color, 0.9));
        g.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(p.x - 15, p.y - 15, 30, 30);
      }
    }
  });

  // Snow piled on the near curb. Tiles: four equal humps per 128 px.
  makeTexture(scene, XMAS_TEX.curbSnow, 128, CURB_SNOW.h, (ctx) => {
    const top = () => {
      ctx.moveTo(0, 10);
      for (let x = 0; x < 128; x += 32) ctx.quadraticCurveTo(x + 16, 1, x + 32, 10);
    };
    ctx.beginPath();
    top();
    ctx.lineTo(128, CURB_SNOW.h);
    ctx.lineTo(0, CURB_SNOW.h);
    ctx.closePath();
    ctx.fillStyle = hex(XMAS.snow);
    ctx.fill();
    ctx.fillStyle = hex(XMAS.snowShade);
    ctx.fillRect(0, CURB_SNOW.h - 5, 128, 5);
    ctx.beginPath();
    top();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });

  // Santa hat over Milo's helmet, with the helmet dome center as its pivot.
  makeTexture(scene, XMAS_TEX.hat, HAT.w, HAT.h, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(132, 60);
    ctx.quadraticCurveTo(130, 16, 96, 12);
    ctx.quadraticCurveTo(52, 8, 26, 42);
    ctx.quadraticCurveTo(48, 34, 50, 60);
    ctx.closePath();
    fillAndOutline(ctx, hex(XMAS.red), OUTLINE);
    // Fold shade.
    ctx.strokeStyle = rgba(XMAS.redShade, 0.9);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(100, 22);
    ctx.quadraticCurveTo(70, 22, 48, 40);
    ctx.stroke();
    // Fur band and pompom.
    roundRectPath(ctx, 40, 50, 100, 22, 11);
    fillAndOutline(ctx, hex(XMAS.snow), 5);
    ctx.beginPath();
    ctx.arc(24, 42, 12, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(XMAS.snow), 5);
    ctx.fillStyle = hex(XMAS.snowShade);
    for (const [x, y] of [[58, 62], [86, 58], [114, 63], [20, 46]] as Array<[number, number]>) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Candy cane walls on the cup: only the wall band, so the coffee inside stays easy to read.
  {
    const pad = OUTLINE;
    const w = CUP.topHalfWidth * 2 + pad * 2 + 4;
    const h = CUP.height + pad * 2;
    const cx = w / 2;
    const bottom = CUP.height + pad;
    const outer = (ctx: Ctx) => {
      ctx.moveTo(cx - CUP.topHalfWidth, pad);
      ctx.lineTo(cx + CUP.topHalfWidth, pad);
      ctx.lineTo(cx + CUP.bottomHalfWidth, bottom);
      ctx.lineTo(cx - CUP.bottomHalfWidth, bottom);
      ctx.closePath();
    };
    makeTexture(scene, XMAS_TEX.cupStripes, w, h, (ctx) => {
      ctx.save();
      ctx.beginPath();
      outer(ctx);
      cupInterior().forEach((p, i) => (i === 0 ? ctx.moveTo(cx + p.x, bottom + p.y) : ctx.lineTo(cx + p.x, bottom + p.y)));
      ctx.closePath();
      ctx.clip('evenodd');
      ctx.fillStyle = hex(XMAS.red);
      ctx.fillRect(0, 0, w, h);
      stripes(ctx, w, h, 16, 7);
      ctx.restore();
      ctx.beginPath();
      outer(ctx);
      ctx.lineWidth = OUTLINE + 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    });
  }

  // Red striped band on the lid and a holly sprig (same size and pivot as the lid).
  makeTexture(scene, XMAS_TEX.lidTrim, 108, 44, (ctx) => {
    ctx.save();
    roundRectPath(ctx, 6, 22, 96, 14, 7);
    ctx.clip();
    ctx.fillStyle = hex(XMAS.red);
    ctx.fillRect(0, 0, 108, 44);
    stripes(ctx, 108, 44, 14, 6);
    ctx.restore();
    roundRectPath(ctx, 6, 22, 96, 14, 7);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (const [x, rot] of [[30, -0.5], [44, 0.5]] as Array<[number, number]>) {
      ctx.save();
      ctx.translate(x, 14);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
      fillAndOutline(ctx, hex(XMAS.green), 2.5);
      ctx.restore();
    }
    for (const [x, y] of [[35, 10], [40, 13], [34, 16]] as Array<[number, number]>) {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      fillAndOutline(ctx, hex(XMAS.red), 2);
    }
  });

  // Snow and a garland with baubles on the cafe awning (same size and pivot as the awning).
  makeTexture(scene, XMAS_TEX.garland, 200, 250, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(6, 12);
    for (let x = 6; x < 194; x += 47) ctx.quadraticCurveTo(x + 23.5, 0, x + 47, 12);
    ctx.lineTo(194, 14);
    ctx.lineTo(6, 14);
    ctx.closePath();
    fillAndOutline(ctx, hex(XMAS.snow), 3);
    const joints: number[] = [];
    for (let x = 6; x <= 194; x += 47) joints.push(x);
    for (const [width, color] of [
      [11, XMAS.greenDark],
      [6, XMAS.green],
    ] as Array<[number, number]>) {
      ctx.strokeStyle = hex(color);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(joints[0], 14);
      for (let i = 1; i < joints.length; i++) ctx.quadraticCurveTo((joints[i - 1] + joints[i]) / 2, 38, joints[i], 14);
      ctx.stroke();
    }
    joints.forEach((x, i) => {
      ctx.beginPath();
      ctx.arc(x, 20, 6, 0, Math.PI * 2);
      fillAndOutline(ctx, hex(i % 2 === 0 ? XMAS.red : XMAS.gold), 2.5);
    });
  });
}
