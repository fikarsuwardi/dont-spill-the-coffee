import Phaser from 'phaser';
import { ART, FONT_FAMILY, PALETTE, RENDER_SCALE } from '../config';
import { hex } from '../utils/color';

/** Chunky display text: white fill, thick ink outline, hard drop shadow. */
export function displayText(
  size: number,
  fill: number = ART.white,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_FAMILY,
    fontStyle: '700',
    fontSize: `${size}px`,
    color: hex(fill),
    stroke: hex(ART.ink),
    strokeThickness: Math.max(6, Math.round(size * 0.16)),
    shadow: {
      offsetX: 0,
      offsetY: Math.max(3, Math.round(size * 0.07)),
      color: hex(ART.ink),
      blur: 0,
      stroke: true,
      fill: true,
    },
    align: 'center',
    resolution: RENDER_SCALE,
  };
}

/** Plain readable text in ink color. */
export function bodyText(size: number, color: number = PALETTE.text): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_FAMILY,
    fontStyle: '600',
    fontSize: `${size}px`,
    color: hex(color),
    align: 'center',
    resolution: RENDER_SCALE,
  };
}
