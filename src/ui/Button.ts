import Phaser from 'phaser';
import { ART, FONT_FAMILY, OUTLINE, PALETTE, RENDER_SCALE } from '../config';
import { audio } from '../audio/AudioEngine';
import { hex } from '../utils/color';

export interface ButtonOptions {
  width: number;
  height: number;
  fontSize: number;
  fill?: number;
  shade?: number;
  textColor?: number;
}

const DEPTH = 10;

/**
 * Big chunky pill button with a pressed state. Fires on release (pointerup) only when the press
 * also started on the button, so a finger dragged onto it does not trigger it.
 */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly opts: Required<ButtonOptions>;
  private pressed = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    options: ButtonOptions,
    onClick: () => void,
  ) {
    super(scene, x, y);
    this.opts = {
      fill: PALETTE.cta,
      shade: ART.ctaShade,
      textColor: ART.white,
      ...options,
    };

    this.bg = scene.add.graphics();
    this.label = scene.add
      .text(0, 0, text, {
        fontFamily: FONT_FAMILY,
        fontStyle: '700',
        fontSize: `${this.opts.fontSize}px`,
        color: hex(this.opts.textColor),
        stroke: hex(ART.ink),
        strokeThickness: this.opts.textColor === ART.white ? Math.round(this.opts.fontSize * 0.14) : 0,
        resolution: RENDER_SCALE,
      })
      .setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.draw();

    this.setSize(this.opts.width, this.opts.height + DEPTH);
    this.setInteractive({ useHandCursor: true });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.pressed = true;
      this.draw();
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
      audio.play('tap');
      onClick();
    });

    scene.add.existing(this);
  }

  /** Changes the label (toggle buttons). */
  setLabel(text: string): this {
    this.label.setText(text);
    return this;
  }

  /** Changes the face and shadow colors (toggle on / off). */
  setColors(fill: number, shade: number): this {
    this.opts.fill = fill;
    this.opts.shade = shade;
    this.draw();
    return this;
  }

  private draw(): void {
    const { width: w, height: h, fill, shade } = this.opts;
    const r = Math.min(h / 2, 40);
    const press = this.pressed ? DEPTH - 2 : 0;
    const top = -h / 2 - DEPTH / 2;
    const g = this.bg;
    g.clear();
    // Shadow slab.
    g.fillStyle(shade, 1);
    g.fillRoundedRect(-w / 2, top + DEPTH, w, h, r);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.strokeRoundedRect(-w / 2, top + DEPTH, w, h, r);
    // Face.
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, top + press, w, h, r);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.strokeRoundedRect(-w / 2, top + press, w, h, r);
    // Gloss.
    g.fillStyle(ART.white, 0.22);
    g.fillRoundedRect(-w / 2 + 18, top + press + 10, w - 36, h * 0.22, h * 0.11);
    this.label.y = top + press + h / 2 - 2;
  }
}
