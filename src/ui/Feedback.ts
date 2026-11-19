import Phaser from 'phaser';
import { ART, DEPTH, PALETTE } from '../config';
import { displayText } from './textStyles';

export type FeedbackTone = 'perfect' | 'steady' | 'close' | 'loss' | 'milestone';

const COLORS: Record<FeedbackTone, number> = {
  perfect: PALETTE.success,
  steady: ART.white,
  close: PALETTE.cta,
  loss: PALETTE.danger,
  milestone: PALETTE.courier,
};

/**
 * Floating feedback words (PERFECT, STEADY, SO CLOSE, -20%, 100 m) that pop with a squash and
 * float up, plus the big COMBO banner. Text objects are pooled so nothing is created per frame.
 */
export class Feedback {
  private readonly pool: Phaser.GameObjects.Text[] = [];
  private readonly banner: Phaser.GameObjects.Text;
  private readonly area: Phaser.GameObjects.Text;
  /** Last pop, so a quick second word stacks above the first instead of on top of it. */
  private last = { x: -9999, y: 0, at: -9999 };

  constructor(private readonly scene: Phaser.Scene) {
    this.banner = scene.add
      .text(0, 0, '', displayText(80, PALETTE.courier))
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1)
      .setVisible(false);
    this.area = scene.add
      .text(0, 0, '', { ...displayText(34, ART.white), backgroundColor: '#1f2430aa' })
      .setPadding(18, 8, 18, 8)
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setVisible(false);
  }

  /** Name of the environment Milo just entered, sliding in under the HUD. */
  showArea(name: string, x: number, y: number): void {
    const a = this.area;
    this.scene.tweens.killTweensOf(a);
    a.setText(name).setPosition(x, y - 30).setAlpha(0).setVisible(true);
    this.scene.tweens.add({ targets: a, y, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: a,
      alpha: 0,
      duration: 400,
      delay: 1800,
      onComplete: () => a.setVisible(false),
    });
  }

  /** Pops a word at a screen point. */
  pop(x: number, y: number, text: string, tone: FeedbackTone, size = 44): void {
    const now = this.scene.time.now;
    if (now - this.last.at < 500 && Math.abs(x - this.last.x) < 160 && Math.abs(y - this.last.y) < 60) {
      y = this.last.y - 54;
    }
    this.last = { x, y, at: now };
    const label = this.take();
    label
      .setText(text)
      .setStyle(displayText(size, COLORS[tone]))
      .setPosition(x, y)
      .setAlpha(1)
      .setScale(0.3, 0.3)
      .setRotation(Phaser.Math.FloatBetween(-0.08, 0.08))
      .setVisible(true);
    this.scene.tweens.add({ targets: label, scaleX: 1.15, scaleY: 0.9, duration: 110, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: label, scaleX: 1, scaleY: 1, duration: 140, delay: 110, ease: 'Sine.easeOut' });
    this.scene.tweens.add({ targets: label, y: y - 90, duration: 800, ease: 'Sine.easeOut' });
    this.scene.tweens.add({
      targets: label,
      alpha: 0,
      duration: 260,
      delay: 560,
      onComplete: () => {
        label.setVisible(false);
        this.pool.push(label);
      },
    });
  }

  /** The big "COMBO x3" banner in the middle of the screen. */
  showBanner(text: string, x: number, y: number): void {
    const b = this.banner;
    this.scene.tweens.killTweensOf(b);
    b.setText(text).setPosition(x, y).setAlpha(1).setScale(0.2).setRotation(-0.06).setVisible(true);
    this.scene.tweens.add({ targets: b, scale: 1.1, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: b, scale: 1, duration: 160, delay: 180 });
    this.scene.tweens.add({
      targets: b,
      alpha: 0,
      y: y - 40,
      duration: 320,
      delay: 750,
      onComplete: () => b.setVisible(false),
    });
  }

  private take(): Phaser.GameObjects.Text {
    const reused = this.pool.pop();
    if (reused) {
      this.scene.tweens.killTweensOf(reused);
      return reused;
    }
    return this.scene.add.text(0, 0, '', displayText(44)).setOrigin(0.5).setDepth(DEPTH.hud);
  }
}
