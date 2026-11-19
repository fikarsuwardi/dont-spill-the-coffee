import Phaser from 'phaser';
import { ART, FONT_FAMILY, PALETTE } from '../config';
import type { RunResult } from '../systems/run';
import { hex } from '../utils/color';
import { INK, roundRectPath } from './canvasKit';
import { TEX } from './textures';

const SIZE = 1080;

/**
 * Draws the square share card: logo, Milo with his cup, the score and a challenge line. Uses the
 * same code-drawn textures as the game, so it always matches the current art.
 */
export function drawShareCard(scene: Phaser.Scene, result: RunResult, url: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.lineJoin = 'round';

  // Sky and street.
  const sky = ctx.createLinearGradient(0, 0, 0, SIZE);
  sky.addColorStop(0, hex(PALETTE.sky));
  sky.addColorStop(0.7, hex(ART.skyHorizon));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = hex(PALETTE.sidewalk);
  ctx.fillRect(0, 760, SIZE, 60);
  ctx.fillStyle = hex(PALETTE.road);
  ctx.fillRect(0, 820, SIZE, 260);
  ctx.fillStyle = hex(ART.roadLine);
  for (let x = 40; x < SIZE; x += 260) {
    roundRectPath(ctx, x, 950, 140, 16, 8);
    ctx.fill();
  }

  // Milo, built from the game's own part textures (x2).
  const img = (key: string) => scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const part = (key: string, x: number, y: number, ox = 0.5, oy = 0.5, s = 2.2) => {
    const src = img(key);
    ctx.drawImage(src, x - src.width * ox * s, y - src.height * oy * s, src.width * s, src.height * s);
  };
  const feetX = 330;
  const feetY = 880;
  part(TEX.miloLeg, feetX - 13, feetY - 123, 0.5, 8 / 66);
  part(TEX.miloBackpack, feetX - 84, feetY - 216);
  part(TEX.miloBody, feetX + 4, feetY - 202);
  part(TEX.miloLeg, feetX + 26, feetY - 123, 0.5, 8 / 66);
  part(TEX.miloHead, feetX + 18, feetY - 370);
  part(TEX.miloHelmet, feetX + 14, feetY - 400, (6 + 60) / 150, 66 / 92);
  // Eyes and smile.
  for (const [ex, ey] of [
    [feetX + 44, feetY - 348],
    [feetX + 106, feetY - 352],
  ]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 28, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + 6, ey + 4, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(feetX + 84, feetY - 314, 20, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // Cup with coffee.
  const cupX = feetX + 212;
  const cupY = feetY - 163;
  part(TEX.cupShell, cupX, cupY, 0.5, 106 / 112);
  ctx.fillStyle = hex(PALETTE.coffee);
  ctx.beginPath();
  ctx.moveTo(cupX - 46, cupY - 20);
  ctx.lineTo(cupX + 46, cupY - 20);
  ctx.lineTo(cupX + 66, cupY - 178);
  ctx.lineTo(cupX - 66, cupY - 178);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hex(ART.coffeeCrema);
  ctx.fillRect(cupX - 66, cupY - 178, 132, 14);
  part(TEX.cupLid, cupX, cupY - 213, 0.5, 36 / 44);

  // Text.
  const label = (text: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'center') => {
    ctx.font = `700 ${size}px "${FONT_FAMILY}"`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.round(size * 0.16);
    ctx.strokeStyle = INK;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  };
  label('DON’T SPILL', SIZE / 2, 110, 104, '#ffffff');
  label('THE COFFEE', SIZE / 2, 220, 104, hex(PALETTE.cta));
  if (result.mode === 'daily') label(`DAILY ${result.date}`, SIZE / 2, 310, 44, hex(PALETTE.courier));
  label('I delivered', 820, 430, 50, '#ffffff');
  label(`${result.distance} m`, 820, 540, 150, hex(PALETTE.courier));
  label('Can you beat me?', 820, 650, 50, '#ffffff');
  if (url) {
    ctx.font = `600 34px "${FONT_FAMILY}"`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(url.replace(/^https?:\/\//, '').replace(/\/$/, ''), SIZE / 2, 1035);
  }
  return canvas;
}

/** The card as a PNG file for the Web Share API, or null if the browser cannot encode it. */
export function shareCardFile(canvas: HTMLCanvasElement): Promise<File | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob ? new File([blob], 'dont-spill-the-coffee.png', { type: 'image/png' }) : null), 'image/png');
    } catch {
      resolve(null);
    }
  });
}
