import Phaser from 'phaser';
import { ART, FONT_FAMILY, OUTLINE, PALETTE } from '../config';
import { hex, rgba } from '../utils/color';
import { int, mulberry32 } from '../utils/random';
import { INK, fillAndOutline, makeTexture, roundRectPath } from './canvasKit';
import { CUP } from './cupGeometry';
import { drawObstacleTextures } from './obstacleTextures';
import { drawWorldTextures } from './worldTextures';

/**
 * Placeholder art, drawn once at boot with the Canvas 2D API into Phaser canvas textures.
 * Real art can replace any of these later by loading an image under the same key.
 */
export const TEX = {
  miloLeg: 'milo-leg',
  miloBody: 'milo-body',
  miloBackpack: 'milo-backpack',
  miloArm: 'milo-arm',
  miloHead: 'milo-head',
  miloHelmet: 'milo-helmet',
  cupShell: 'cup-shell',
  cupLid: 'cup-lid',
  puff: 'puff',
  drop: 'coffee-drop',
  clouds: 'bg-clouds',
  buildings: 'bg-buildings',
  walkFar: 'tile-walk-far',
  road: 'tile-road',
  curb: 'tile-curb',
  paving: 'tile-paving',
} as const;

/** Where each multi-part texture should be pivoted, as Phaser origin fractions. */
export const ORIGIN = {
  miloLeg: { x: 0.5, y: 8 / 66 },
  miloArm: { x: 0.5, y: 8 / 72 },
  miloHelmet: { x: (OUTLINE + 60) / 150, y: 66 / 92 },
  cupShell: { x: 0.5, y: (CUP.height + OUTLINE) / (CUP.height + OUTLINE * 2) },
  cupLid: { x: 0.5, y: 36 / 44 },
} as const;

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  drawMilo(scene);
  drawCup(scene);
  drawEnvironment(scene);
  drawObstacleTextures(scene);
  drawWorldTextures(scene);
}

function drawMilo(scene: Phaser.Scene): void {
  // Leg: pants plus a chunky shoe. Pivot at the hip (top center).
  makeTexture(scene, TEX.miloLeg, 46, 66, (ctx) => {
    roundRectPath(ctx, 12, 6, 22, 42, 10);
    fillAndOutline(ctx, hex(ART.pants));
    roundRectPath(ctx, 9, 40, 34, 19, 9);
    fillAndOutline(ctx, hex(ART.shoe));
    ctx.fillStyle = rgba(ART.white, 0.35);
    ctx.beginPath();
    ctx.ellipse(32, 46, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Body: yellow courier jacket.
  makeTexture(scene, TEX.miloBody, 84, 86, (ctx) => {
    roundRectPath(ctx, 6, 6, 72, 74, 26);
    fillAndOutline(ctx, hex(PALETTE.courier));
    ctx.save();
    roundRectPath(ctx, 6, 6, 72, 74, 26);
    ctx.clip();
    ctx.fillStyle = hex(ART.courierShade);
    ctx.fillRect(6, 58, 72, 22);
    ctx.restore();
    roundRectPath(ctx, 6, 6, 72, 74, 26);
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Zipper and pocket.
    ctx.strokeStyle = rgba(ART.ink, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(52, 14);
    ctx.lineTo(52, 74);
    ctx.stroke();
    roundRectPath(ctx, 58, 34, 14, 12, 4);
    ctx.stroke();
  });

  // Backpack: green delivery box bag.
  makeTexture(scene, TEX.miloBackpack, 60, 78, (ctx) => {
    roundRectPath(ctx, 6, 6, 48, 66, 14);
    fillAndOutline(ctx, hex(ART.backpack));
    roundRectPath(ctx, 6, 6, 48, 24, 12);
    fillAndOutline(ctx, hex(ART.backpackShade));
    roundRectPath(ctx, 24, 24, 12, 12, 3);
    fillAndOutline(ctx, hex(PALETTE.courier), 4);
    ctx.fillStyle = rgba(ART.white, 0.25);
    roundRectPath(ctx, 14, 40, 8, 24, 4);
    ctx.fill();
  });

  // Arm: sleeve plus hand. Pivot at the shoulder (top center).
  makeTexture(scene, TEX.miloArm, 30, 72, (ctx) => {
    roundRectPath(ctx, 7, 4, 16, 50, 8);
    fillAndOutline(ctx, hex(PALETTE.courier));
    ctx.beginPath();
    ctx.arc(15, 58, 10, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.skin));
  });

  // Head: big chibi head with an ear on the back side. Face is drawn live (expressions).
  makeTexture(scene, TEX.miloHead, 124, 124, (ctx) => {
    ctx.beginPath();
    ctx.arc(26, 70, 13, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.skin));
    ctx.beginPath();
    ctx.arc(62, 62, 52, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.skin));
  });

  // Helmet: orange dome, visor to the front, "NO SPILLS" sticker.
  makeTexture(scene, TEX.miloHelmet, 150, 92, (ctx) => {
    const cx = OUTLINE + 60;
    const cy = 66;
    ctx.beginPath();
    ctx.arc(cx, cy, 60, Math.PI, Math.PI * 2);
    ctx.closePath();
    fillAndOutline(ctx, hex(ART.helmet));
    // Shine.
    ctx.strokeStyle = rgba(ART.white, 0.55);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, Math.PI * 1.12, Math.PI * 1.4);
    ctx.stroke();
    // Brim with a forward visor.
    roundRectPath(ctx, OUTLINE - 2, cy - 8, 140, 16, 8);
    fillAndOutline(ctx, hex(ART.helmetShade));
    // Sticker.
    ctx.save();
    ctx.translate(cx - 6, cy - 30);
    ctx.rotate(-0.16);
    roundRectPath(ctx, -33, -11, 66, 22, 6);
    fillAndOutline(ctx, hex(ART.white), 3);
    ctx.fillStyle = hex(PALETTE.danger);
    ctx.font = `700 13px "${FONT_FAMILY}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO SPILLS', 0, 1);
    ctx.restore();
  });
}

function drawCup(scene: Phaser.Scene): void {
  const pad = OUTLINE;
  const w = CUP.topHalfWidth * 2 + pad * 2 + 4;
  const h = CUP.height + pad * 2;
  const cx = w / 2;
  const bottom = CUP.height + pad;
  const top = pad;

  // Cup shell: white tapered cup. The coffee is drawn live on top of the inner area.
  makeTexture(scene, TEX.cupShell, w, h, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(cx - CUP.topHalfWidth, top);
    ctx.lineTo(cx + CUP.topHalfWidth, top);
    ctx.lineTo(cx + CUP.bottomHalfWidth, bottom);
    ctx.lineTo(cx - CUP.bottomHalfWidth, bottom);
    ctx.closePath();
    fillAndOutline(ctx, hex(PALETTE.cup), OUTLINE + 1);
  });

  // Transparent dome lid with a sip hole.
  makeTexture(scene, TEX.cupLid, 108, 44, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(54, 24, 38, 16, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    fillAndOutline(ctx, rgba(ART.lid, 0.45), 5);
    roundRectPath(ctx, 6, 22, 96, 14, 7);
    fillAndOutline(ctx, rgba(ART.lid, 0.9), 5);
    roundRectPath(ctx, 64, 10, 14, 6, 3);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.strokeStyle = rgba(ART.white, 0.9);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(54, 24, 28, Math.PI * 1.15, Math.PI * 1.4);
    ctx.stroke();
  });

  // Coffee drop for spill particles.
  makeTexture(scene, TEX.drop, 22, 22, (ctx) => {
    ctx.beginPath();
    ctx.arc(11, 11, 7.5, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(PALETTE.coffee), 3);
    ctx.fillStyle = rgba(ART.white, 0.55);
    ctx.beginPath();
    ctx.arc(8.5, 8.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft white puff for steam (and later dust).
  makeTexture(scene, TEX.puff, 40, 40, (ctx) => {
    const g = ctx.createRadialGradient(20, 20, 2, 20, 20, 18);
    g.addColorStop(0, rgba(ART.white, 0.95));
    g.addColorStop(1, rgba(ART.white, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 40, 40);
  });
}

function drawEnvironment(scene: Phaser.Scene): void {
  // Clouds: unioned circles with a soft outline (stroke wide first, then fill on top).
  makeTexture(scene, TEX.clouds, 1024, 220, (ctx) => {
    const clouds: Array<Array<[number, number, number]>> = [
      [[90, 120, 34], [130, 100, 44], [180, 118, 32], [140, 132, 30]],
      [[420, 70, 26], [452, 54, 34], [492, 70, 26]],
      [[650, 140, 30], [695, 116, 42], [745, 136, 32], [700, 150, 28]],
      [[900, 80, 24], [930, 66, 30], [962, 82, 22]],
    ];
    for (const cloud of clouds) {
      ctx.strokeStyle = rgba(ART.buildingInk, 0.45);
      ctx.lineWidth = 8;
      for (const [x, y, r] of cloud) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = hex(ART.cloud);
      for (const [x, y, r] of cloud) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // Skyline: desaturated so gameplay objects pop. Seeded, so it is always the same.
  makeTexture(scene, TEX.buildings, 1024, 440, (ctx) => {
    const rng = mulberry32(1234);
    const colors = [ART.buildingA, ART.buildingB, ART.buildingC];
    let x = 0;
    let i = 0;
    while (x < 1024) {
      let bw = int(rng, 96, 168);
      if (x + bw > 1024 - 70) bw = 1024 - x;
      const bh = int(rng, 170, 400);
      const by = 440 - bh;
      ctx.fillStyle = hex(colors[i % colors.length]);
      ctx.fillRect(x, by, bw, bh);
      ctx.strokeStyle = hex(ART.buildingInk);
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, by + 1.5, bw - 3, bh + 4);
      // Roof trim.
      ctx.fillStyle = rgba(ART.buildingInk, 0.35);
      ctx.fillRect(x, by, bw, 10);
      // Windows.
      ctx.fillStyle = hex(ART.buildingWindow);
      const cols = Math.max(1, Math.floor((bw - 24) / 28));
      const startX = x + (bw - cols * 28 + 14) / 2;
      for (let wy = by + 26; wy < 440 - 40; wy += 36) {
        for (let c = 0; c < cols; c++) {
          if (rng() < 0.12) continue;
          roundRectPath(ctx, startX + c * 28, wy, 14, 18, 3);
          ctx.fill();
        }
      }
      // Occasional rooftop detail.
      if (rng() < 0.4 && bw > 110) {
        ctx.fillStyle = hex(colors[(i + 1) % colors.length]);
        ctx.fillRect(x + bw * 0.6, by - 26, 26, 26);
        ctx.strokeRect(x + bw * 0.6 + 1.5, by - 24.5, 23, 25);
      }
      x += bw;
      i++;
    }
  });

  // Far sidewalk with joints and a curb at the bottom.
  makeTexture(scene, TEX.walkFar, 128, 70, (ctx) => {
    ctx.fillStyle = hex(PALETTE.sidewalk);
    ctx.fillRect(0, 0, 128, 70);
    ctx.fillStyle = hex(ART.sidewalkJoint);
    ctx.fillRect(0, 0, 3, 56);
    ctx.fillRect(64, 0, 3, 56);
    ctx.fillStyle = hex(ART.curb);
    ctx.fillRect(0, 54, 128, 16);
    ctx.fillStyle = rgba(ART.ink, 0.35);
    ctx.fillRect(0, 54, 128, 3);
  });

  // Road: asphalt with specks and a dashed lane line.
  makeTexture(scene, TEX.road, 256, 170, (ctx) => {
    const rng = mulberry32(99);
    ctx.fillStyle = hex(PALETTE.road);
    ctx.fillRect(0, 0, 256, 170);
    ctx.fillStyle = rgba(ART.ink, 0.35);
    ctx.fillRect(0, 0, 256, 10);
    for (let s = 0; s < 40; s++) {
      ctx.fillStyle = rng() < 0.5 ? hex(ART.roadSpeck) : rgba(ART.white, 0.06);
      ctx.beginPath();
      ctx.arc(rng() * 256, 14 + rng() * 150, 1.5 + rng() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    roundRectPath(ctx, 40, 112, 110, 10, 5);
    ctx.fillStyle = rgba(ART.roadLine, 0.9);
    ctx.fill();
  });

  // Near curb: outlined, since it is part of the foreground.
  makeTexture(scene, TEX.curb, 128, 26, (ctx) => {
    ctx.fillStyle = hex(ART.curb);
    ctx.fillRect(0, 0, 128, 26);
    ctx.fillStyle = rgba(ART.white, 0.35);
    ctx.fillRect(0, 4, 128, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, 128, 4);
    ctx.fillRect(0, 22, 128, 4);
    ctx.fillStyle = rgba(ART.ink, 0.4);
    ctx.fillRect(0, 4, 3, 18);
    ctx.fillRect(64, 4, 3, 18);
  });

  // Near sidewalk paving: two rows of offset slabs, tiles in both directions.
  makeTexture(scene, TEX.paving, 160, 136, (ctx) => {
    ctx.fillStyle = hex(PALETTE.sidewalk);
    ctx.fillRect(0, 0, 160, 136);
    ctx.fillStyle = hex(ART.sidewalkJoint);
    ctx.fillRect(0, 66, 160, 4);
    ctx.fillRect(0, 132, 160, 4);
    ctx.fillRect(0, 0, 4, 66);
    ctx.fillRect(80, 0, 4, 66);
    ctx.fillRect(40, 70, 4, 62);
    ctx.fillRect(120, 70, 4, 62);
    ctx.fillStyle = rgba(ART.white, 0.25);
    ctx.fillRect(8, 6, 30, 4);
    ctx.fillRect(48, 76, 30, 4);
  });
}
