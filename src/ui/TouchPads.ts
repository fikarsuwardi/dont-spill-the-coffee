import Phaser from 'phaser';
import { ART, DEPTH, OUTLINE, PALETTE } from '../config';
import type { Direction, Side } from '../systems/DirectionStack';
import { displayText } from './textStyles';

const RADIUS = 62;

/**
 * Two faint pads on the bottom corners that show where to hold and light up while held.
 * Their labels fade out once the player has clearly understood the control.
 */
export class TouchPads {
  private readonly left: Phaser.GameObjects.Container;
  private readonly right: Phaser.GameObjects.Container;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly rings = new Map<Side, Phaser.GameObjects.Graphics>();
  private lastDir: Direction | null = null;
  private hintsHidden = false;
  private hinted: Side | 0 = 0;
  /** Pad center height and distance from the side edges, after layout. */
  y = 0;
  inset = RADIUS + 28;

  constructor(private readonly scene: Phaser.Scene) {
    this.left = this.makePad(-1);
    this.right = this.makePad(1);
  }

  layout(width: number, top: number, bottom: number): void {
    const y = Math.round(top + (bottom - top) * 0.45);
    const inset = Math.max(RADIUS + 28, Math.min(width * 0.18, 220));
    this.y = y;
    this.inset = inset;
    this.left.setPosition(inset, y);
    this.right.setPosition(width - inset, y);
  }

  /** Highlights the held side. */
  setDirection(dir: Direction): void {
    if (dir === this.lastDir) return;
    this.lastDir = dir;
    this.highlight(this.left, dir === -1);
    this.highlight(this.right, dir === 1);
  }

  /** Pulses an orange ring on one pad ("hold this side now"). 0 clears it. */
  setHint(side: Side | 0): void {
    if (side === this.hinted) return;
    this.hinted = side;
    for (const [s, ring] of this.rings) {
      this.scene.tweens.killTweensOf(ring);
      if (s === side) {
        ring.setVisible(true).setAlpha(1).setScale(1);
        this.scene.tweens.add({ targets: ring, scale: 1.25, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
      } else {
        ring.setVisible(false);
      }
    }
  }

  /** Fades the HOLD labels and leaves only very faint pads. */
  hideHints(): void {
    if (this.hintsHidden) return;
    this.hintsHidden = true;
    this.scene.tweens.add({ targets: this.labels, alpha: 0, duration: 400 });
  }

  private makePad(side: -1 | 1): Phaser.GameObjects.Container {
    const pad = this.scene.add.container(0, 0);
    const g = this.scene.add.graphics();
    g.fillStyle(ART.white, 0.55);
    g.fillCircle(0, 0, RADIUS);
    g.lineStyle(OUTLINE, ART.ink, 0.5);
    g.strokeCircle(0, 0, RADIUS);
    // Chevron arrow.
    g.lineStyle(14, ART.ink, 0.75);
    g.beginPath();
    // Tip points outward: left pad shows "<", right pad shows ">".
    g.moveTo(-10 * side, -24);
    g.lineTo(14 * side, 0);
    g.lineTo(-10 * side, 24);
    g.strokePath();
    const label = this.scene.add.text(0, RADIUS + 30, 'HOLD', displayText(30)).setOrigin(0.5);
    this.labels.push(label);
    const ring = this.scene.add.graphics();
    ring.lineStyle(10, PALETTE.cta, 1);
    ring.strokeCircle(0, 0, RADIUS + 12);
    ring.setVisible(false);
    this.rings.set(side, ring);
    pad.add([ring, g, label]);
    pad.setAlpha(0.55).setDepth(DEPTH.hud);
    return pad;
  }

  private highlight(pad: Phaser.GameObjects.Container, on: boolean): void {
    this.scene.tweens.killTweensOf(pad);
    this.scene.tweens.add({
      targets: pad,
      alpha: on ? 1 : 0.55,
      scale: on ? 1.12 : 1,
      duration: on ? 80 : 160,
      ease: on ? 'Back.easeOut' : 'Sine.easeOut',
    });
  }
}
