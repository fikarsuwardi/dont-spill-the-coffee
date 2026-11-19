import Phaser from 'phaser';
import { ART, FONT_FAMILY, PALETTE } from '../config';
import type { RoadStyle } from '../systems/environments';
import { hex, rgba } from '../utils/color';
import { mulberry32 } from '../utils/random';
import { INK, fillAndOutline, makeTexture, roundRectPath, type Ctx } from './canvasKit';

/**
 * Placeholder art for environments and pickups: road patterns per environment, neon signs,
 * rain streaks, confetti, the 100 m flag and the cafe awning with its coffee drip.
 */
export const WORLD_TEX = {
  neon: 'bg-neon',
  rain: 'fx-rain',
  confetti: 'fx-confetti',
  flag: 'prop-flag',
  awning: 'prop-awning',
  drip: 'fx-drip',
  dreamCup: 'decor-dream-cup',
} as const;

export const ROAD_TEX: Record<RoadStyle, string> = {
  dashed: 'tile-road',
  doubleYellow: 'road-double-yellow',
  hazard: 'road-hazard',
  wet: 'road-wet',
  neon: 'road-neon',
  checker: 'road-checker',
};

export const WORLD_ORIGIN = {
  flag: { x: 6 / 80, y: 1 },
  awning: { x: 0, y: 1 },
  drip: { x: 0.5, y: 0.5 },
} as const;

/** Road texture size (matches the base 'tile-road'). */
const RW = 256;
const RH = 170;

function asphalt(ctx: Ctx, base: number, seed: number): void {
  const rng = mulberry32(seed);
  ctx.fillStyle = hex(base);
  ctx.fillRect(0, 0, RW, RH);
  ctx.fillStyle = rgba(ART.ink, 0.35);
  ctx.fillRect(0, 0, RW, 10);
  for (let s = 0; s < 40; s++) {
    ctx.fillStyle = rng() < 0.5 ? rgba(ART.ink, 0.25) : rgba(ART.white, 0.06);
    ctx.beginPath();
    ctx.arc(rng() * RW, 14 + rng() * 150, 1.5 + rng() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWorldTextures(scene: Phaser.Scene): void {
  makeTexture(scene, ROAD_TEX.doubleYellow, RW, RH, (ctx) => {
    asphalt(ctx, PALETTE.road, 7);
    ctx.fillStyle = hex(ART.bump);
    ctx.fillRect(0, 108, RW, 6);
    ctx.fillRect(0, 120, RW, 6);
  });

  makeTexture(scene, ROAD_TEX.hazard, RW, RH, (ctx) => {
    asphalt(ctx, 0x55524f, 8);
    // Patched asphalt and a hazard stripe along the lane.
    ctx.fillStyle = rgba(ART.ink, 0.25);
    roundRectPath(ctx, 150, 40, 80, 40, 10);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 108, RW, 18);
    ctx.clip();
    ctx.fillStyle = hex(ART.bump);
    ctx.fillRect(0, 108, RW, 18);
    ctx.fillStyle = INK;
    for (let x = -32; x < RW + 32; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 126);
      ctx.lineTo(x + 16, 126);
      ctx.lineTo(x + 34, 108);
      ctx.lineTo(x + 18, 108);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });

  makeTexture(scene, ROAD_TEX.wet, RW, RH, (ctx) => {
    asphalt(ctx, 0x3f4651, 9);
    // Reflections: soft light streaks.
    const rng = mulberry32(19);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = rgba(0xbfd6ea, 0.12 + rng() * 0.12);
      roundRectPath(ctx, rng() * RW, 20 + rng() * 140, 30 + rng() * 50, 4, 2);
      ctx.fill();
    }
    roundRectPath(ctx, 40, 112, 110, 10, 5);
    ctx.fillStyle = rgba(ART.roadLine, 0.7);
    ctx.fill();
  });

  makeTexture(scene, ROAD_TEX.neon, RW, RH, (ctx) => {
    asphalt(ctx, 0x2b2a3d, 10);
    // Glowing lane lines: wide soft glow, then a bright core.
    for (const [y, color] of [
      [60, 0xff4fd8],
      [118, 0x3ee6ff],
    ] as Array<[number, number]>) {
      ctx.fillStyle = rgba(color, 0.25);
      ctx.fillRect(0, y - 7, RW, 14);
      ctx.fillStyle = rgba(color, 0.95);
      ctx.fillRect(0, y - 2, RW, 4);
    }
  });

  makeTexture(scene, ROAD_TEX.checker, RW, RH, (ctx) => {
    const size = 32;
    for (let y = 10; y < RH; y += size) {
      for (let x = 0; x < RW; x += size) {
        const even = (Math.floor(x / size) + Math.floor((y - 10) / size)) % 2 === 0;
        ctx.fillStyle = hex(even ? 0x9c8ad8 : 0xc4b6f2);
        ctx.fillRect(x, y, size, size);
      }
    }
    ctx.fillStyle = rgba(ART.ink, 0.3);
    ctx.fillRect(0, 0, RW, 10);
  });

  // Neon signs over the skyline (night). Same size and parallax as the skyline layer.
  makeTexture(scene, WORLD_TEX.neon, 1024, 440, (ctx) => {
    const rng = mulberry32(55);
    const colors = [0xff4fd8, 0x3ee6ff, 0xffe14f, 0x7cff6b];
    const words = ['CAFE', 'OPEN', 'BAR', '24H', 'NOODLE', 'DONUT'];
    for (let i = 0; i < 7; i++) {
      const x = 40 + i * 140 + rng() * 40;
      const y = 150 + rng() * 170;
      const color = colors[i % colors.length];
      ctx.font = `700 26px "${FONT_FAMILY}"`;
      const word = words[i % words.length];
      const w = ctx.measureText(word).width + 26;
      ctx.shadowColor = hex(color);
      ctx.shadowBlur = 14;
      ctx.strokeStyle = hex(color);
      ctx.lineWidth = 4;
      roundRectPath(ctx, x, y, w, 40, 10);
      ctx.stroke();
      ctx.fillStyle = hex(color);
      ctx.textBaseline = 'middle';
      ctx.fillText(word, x + 13, y + 21);
      ctx.shadowBlur = 0;
      // Lit windows glow.
      ctx.fillStyle = rgba(0xffe9a8, 0.55);
      for (let k = 0; k < 4; k++) ctx.fillRect(x + rng() * 100, y + 60 + rng() * 60, 14, 18);
    }
  });

  makeTexture(scene, WORLD_TEX.rain, 8, 40, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 40);
    g.addColorStop(0, rgba(0xdbeafe, 0));
    g.addColorStop(1, rgba(0xdbeafe, 0.85));
    ctx.fillStyle = g;
    roundRectPath(ctx, 2, 0, 4, 40, 2);
    ctx.fill();
  });

  makeTexture(scene, WORLD_TEX.confetti, 14, 10, (ctx) => {
    ctx.fillStyle = hex(ART.white);
    roundRectPath(ctx, 1, 1, 12, 8, 2);
    ctx.fill();
  });

  // 100 m flag on a pole (number drawn live on top).
  makeTexture(scene, WORLD_TEX.flag, 80, 130, (ctx) => {
    roundRectPath(ctx, 4, 6, 6, 124, 3);
    fillAndOutline(ctx, hex(ART.white), 3);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(76, 26);
    ctx.lineTo(10, 46);
    ctx.closePath();
    fillAndOutline(ctx, hex(PALETTE.cta), 4);
  });

  // Cafe awning (striped) on a post; the drip falls from its edge.
  makeTexture(scene, WORLD_TEX.awning, 200, 250, (ctx) => {
    roundRectPath(ctx, 6, 40, 8, 210, 3);
    fillAndOutline(ctx, hex(ART.wheel), 3);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(6, 10);
    ctx.lineTo(194, 10);
    ctx.lineTo(194, 52);
    ctx.lineTo(6, 52);
    ctx.closePath();
    ctx.clip();
    for (let x = 6; x < 200; x += 32) {
      ctx.fillStyle = hex(Math.floor((x - 6) / 32) % 2 === 0 ? PALETTE.success : ART.white);
      ctx.fillRect(x, 10, 32, 42);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(6, 10);
    ctx.lineTo(194, 10);
    ctx.lineTo(194, 52);
    ctx.lineTo(6, 52);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Scalloped edge.
    for (let x = 22; x < 194; x += 32) {
      ctx.beginPath();
      ctx.arc(x, 52, 16, 0, Math.PI);
      fillAndOutline(ctx, hex(Math.floor((x - 22) / 32) % 2 === 0 ? PALETTE.success : ART.white), 4);
    }
    // Spout with a coffee cup icon.
    roundRectPath(ctx, 150, 66, 24, 16, 4);
    fillAndOutline(ctx, hex(PALETTE.coffee), 3);
  });

  makeTexture(scene, WORLD_TEX.drip, 24, 34, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.bezierCurveTo(22, 16, 22, 30, 12, 31);
    ctx.bezierCurveTo(2, 30, 2, 16, 12, 2);
    fillAndOutline(ctx, hex(PALETTE.coffee), 3);
    ctx.fillStyle = rgba(ART.white, 0.6);
    ctx.beginPath();
    ctx.arc(9, 20, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Floating pastel cups for the dream route.
  makeTexture(scene, WORLD_TEX.dreamCup, 70, 80, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(10, 14);
    ctx.lineTo(60, 14);
    ctx.lineTo(52, 74);
    ctx.lineTo(18, 74);
    ctx.closePath();
    fillAndOutline(ctx, hex(0xfff3fb), 4, hex(0x9c8ad8));
    roundRectPath(ctx, 4, 6, 62, 12, 6);
    fillAndOutline(ctx, hex(0xc4b6f2), 4, hex(0x9c8ad8));
    ctx.fillStyle = hex(0xf6b8d8);
    ctx.beginPath();
    ctx.arc(35, 46, 9, 0, Math.PI * 2);
    ctx.fill();
  });
}
