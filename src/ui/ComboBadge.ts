import Phaser from 'phaser';
import { ART, DEPTH, OUTLINE, PALETTE } from '../config';
import { displayText } from './textStyles';

/** Small "x3" badge next to the distance while a combo multiplier is active. */
export class ComboBadge extends Phaser.GameObjects.Container {
  private readonly label: Phaser.GameObjects.Text;
  private shown = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    const disc = scene.add.graphics();
    disc.fillStyle(ART.ink, 1);
    disc.fillCircle(0, 4, 34);
    disc.fillStyle(PALETTE.courier, 1);
    disc.fillCircle(0, 0, 34);
    disc.lineStyle(OUTLINE, ART.ink, 1);
    disc.strokeCircle(0, 0, 34);
    this.label = scene.add.text(0, -2, 'x2', displayText(34)).setOrigin(0.5);
    this.add([disc, this.label]);
    this.setDepth(DEPTH.hud).setVisible(false);
    scene.add.existing(this);
  }

  setMultiplier(m: number): void {
    if (m === this.shown) return;
    const was = this.shown;
    this.shown = m;
    this.scene.tweens.killTweensOf(this);
    if (m <= 1) {
      // Combo lost: shrink away.
      this.scene.tweens.add({
        targets: this,
        scale: 0,
        angle: -30,
        duration: 220,
        ease: 'Back.easeIn',
        onComplete: () => this.setVisible(false).setAngle(0),
      });
      return;
    }
    this.label.setText(`x${m}`);
    this.setVisible(true).setScale(was <= 1 ? 0 : 1.3).setAngle(0);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }
}
