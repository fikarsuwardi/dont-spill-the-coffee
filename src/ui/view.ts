import Phaser from 'phaser';
import { RENDER_SCALE } from '../config';

export interface View {
  /** Visible width in world units. */
  w: number;
  /** Visible height in world units. */
  h: number;
}

/** The visible area in world units (the canvas is RENDER_SCALE times larger). */
export function viewSize(scene: Phaser.Scene): View {
  return { w: scene.scale.width / RENDER_SCALE, h: scene.scale.height / RENDER_SCALE };
}

/**
 * Zooms the scene camera so world units map to the high-resolution canvas, with (0, 0) at the
 * top left of the screen. Call at the start of every layout.
 */
export function applyView(scene: Phaser.Scene): View {
  const view = viewSize(scene);
  const cam = scene.cameras.main;
  cam.setZoom(RENDER_SCALE);
  cam.centerOn(view.w / 2, view.h / 2);
  return view;
}
