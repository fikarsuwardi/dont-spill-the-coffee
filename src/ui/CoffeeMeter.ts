import Phaser from 'phaser';
import { ART, DEPTH, OUTLINE, PALETTE } from '../config';

const BAR_W = 220;
const BAR_H = 24;
const LOW_PCT = 25;

/**
 * Small coffee meter under the distance counter: a cup icon and a bar. Turns red and pulses when
 * the cup is nearly empty, and pops on every instant loss.
 */
export class CoffeeMeter extends Phaser.GameObjects.Container {
  private readonly bar: Phaser.GameObjects.Graphics;
  private shown = -1;
  private low = false;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    const icon = scene.add.graphics();
    // Tiny cup: white tapered body, brown coffee, lid.
    const V = Phaser.Math.Vector2;
    const cupShape = [
      new V(-BAR_W / 2 - 40, -14),
      new V(-BAR_W / 2 - 16, -14),
      new V(-BAR_W / 2 - 19, 15),
      new V(-BAR_W / 2 - 37, 15),
    ];
    icon.fillStyle(ART.white, 1);
    icon.fillPoints(cupShape, true);
    icon.fillStyle(PALETTE.coffee, 1);
    icon.fillRect(-BAR_W / 2 - 35, -6, 15, 17);
    icon.lineStyle(4, ART.ink, 1);
    icon.strokePoints(cupShape, true);
    icon.fillStyle(ART.lid, 1);
    icon.fillRoundedRect(-BAR_W / 2 - 44, -20, 32, 8, 4);
    icon.strokeRoundedRect(-BAR_W / 2 - 44, -20, 32, 8, 4);
    this.bar = scene.add.graphics();
    this.add([icon, this.bar]);
    this.setDepth(DEPTH.hud);
    this.setLevel(100);
    scene.add.existing(this);
  }

  setLevel(pct: number): void {
    const p = Phaser.Math.Clamp(pct, 0, 100);
    if (Math.abs(p - this.shown) < 0.25) return;
    this.shown = p;
    const low = p < LOW_PCT;
    if (low !== this.low) {
      this.low = low;
      this.scene.tweens.killTweensOf(this.bar);
      this.bar.setAlpha(1);
      if (low) this.scene.tweens.add({ targets: this.bar, alpha: 0.45, duration: 260, yoyo: true, repeat: -1 });
    }
    const g = this.bar;
    g.clear();
    g.fillStyle(ART.white, 0.85);
    g.fillRoundedRect(-BAR_W / 2, -BAR_H / 2, BAR_W, BAR_H, BAR_H / 2);
    const w = (BAR_W - 8) * (p / 100);
    if (w > 2) {
      g.fillStyle(low ? PALETTE.danger : PALETTE.coffee, 1);
      g.fillRoundedRect(-BAR_W / 2 + 4, -BAR_H / 2 + 4, Math.max(w, BAR_H - 8), BAR_H - 8, (BAR_H - 8) / 2);
    }
    g.lineStyle(OUTLINE - 2, ART.ink, 1);
    g.strokeRoundedRect(-BAR_W / 2, -BAR_H / 2, BAR_W, BAR_H, BAR_H / 2);
  }

  /** Quick pop when coffee is knocked out. */
  pop(): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(1);
    this.scene.tweens.add({ targets: this, scale: 1.15, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }
}
