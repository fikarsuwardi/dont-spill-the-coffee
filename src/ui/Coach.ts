import Phaser from 'phaser';
import { ART, COACH, DEPTH, OUTLINE, PALETTE, REDUCED_MOTION } from '../config';
import { t, type TextKey } from '../i18n';
import type { CoachRequest } from '../systems/run';
import type { TaughtKind } from '../systems/saveData';
import { bodyText, displayText } from './textStyles';

const READY_TEXT: Record<TaughtKind, [TextKey, TextKey]> = {
  dog: ['dogReady', 'dogReadyHow'],
  carDoor: ['doorReady', 'doorReadyHow'],
  bird: ['birdReady', 'birdReadyHow'],
};

const NOW_TEXT: Record<TaughtKind, TextKey> = {
  dog: 'dogNow',
  carDoor: 'doorNow',
  bird: 'birdNow',
};

const GLOW_TEX = 'coachGlow';
const BUBBLE_W = 600;

type Mode = 'none' | 'ready' | 'now';

/**
 * Teaching callouts for the dog, the bird and the van door, the three obstacles that need a
 * specific press. Before: a speech bubble explains what is coming (only while the player is still
 * learning). Now: the side to hold glows, "HOLD LEFT!" sits right above that pad and the pad
 * pulses. Mistakes get a short explanation in the bubble.
 */
export class Coach {
  private readonly glow: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text;
  private readonly bubble: Phaser.GameObjects.Container;
  private readonly bubbleBg: Phaser.GameObjects.Graphics;
  private readonly tail: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly how: Phaser.GameObjects.Text;
  private mode: Mode = 'none';
  private shown = '';
  private explainUntil = 0;
  private view = { w: 720, h: 1080, top: 200, padY: 900, padInset: 130 };

  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists(GLOW_TEX)) {
      const tex = scene.textures.createCanvas(GLOW_TEX, 256, 8);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createLinearGradient(0, 0, 256, 0);
        grad.addColorStop(0, 'rgba(255,107,53,0.85)');
        grad.addColorStop(0.35, 'rgba(255,107,53,0.35)');
        grad.addColorStop(1, 'rgba(255,107,53,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 8);
        tex.refresh();
      }
    }
    this.glow = scene.add.image(0, 0, GLOW_TEX).setOrigin(0, 0).setDepth(DEPTH.hud - 1).setVisible(false);
    this.label = scene.add.text(0, 0, '', displayText(60)).setOrigin(0.5).setDepth(DEPTH.hud).setVisible(false);
    this.sub = scene.add
      .text(0, 0, '', { ...bodyText(28, ART.white), stroke: '#1f2430', strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setVisible(false);

    this.bubbleBg = scene.add.graphics();
    this.title = scene.add
      .text(0, 0, '', { ...displayText(36, PALETTE.cta), wordWrap: { width: BUBBLE_W - 50 } })
      .setOrigin(0.5, 0);
    this.how = scene.add
      .text(0, 0, '', { ...bodyText(30), wordWrap: { width: BUBBLE_W - 50 } })
      .setOrigin(0.5, 0);
    this.tail = scene.add.graphics().setDepth(DEPTH.hud);
    this.bubble = scene.add.container(0, 0, [this.bubbleBg, this.title, this.how]).setDepth(DEPTH.hud);
    this.bubble.setVisible(false);
    this.tail.setVisible(false);
  }

  layout(w: number, h: number, top: number, padY: number, padInset: number): void {
    this.view = { w, h, top, padY, padInset };
    this.shown = '';
  }

  /** Called every frame with the most urgent request (or null). */
  update(req: CoachRequest | null, learning: boolean, now: number): void {
    const explaining = now < this.explainUntil;
    let mode: Mode = 'none';
    if (req) {
      if (req.lead <= COACH.nowLeadS) mode = 'now';
      else if (learning && req.lead <= COACH.readyLeadS) mode = 'ready';
    }
    const key = req ? `${mode}:${req.kind}:${req.side}:${learning}` : mode;
    if (key !== this.shown) {
      this.shown = key;
      this.mode = mode;
      this.showNow(mode === 'now' && req ? req : null, learning);
      if (!explaining) this.showBubble(mode === 'ready' && req ? READY_TEXT[req.kind] : null);
    }
    this.pointTail(!explaining && this.mode === 'ready' && req ? req.x : null);
    if (!explaining && this.explainUntil > 0) {
      this.explainUntil = 0;
      this.shown = '';
    }
  }

  /** Short explanation after a mistake (shown for a moment, over any "ready" bubble). */
  explain(title: TextKey, body: TextKey | null, now: number): void {
    this.explainUntil = now + COACH.explainMs;
    this.showBubble([title, body]);
    this.pointTail(null);
  }

  hideAll(): void {
    this.shown = 'off';
    this.mode = 'none';
    this.explainUntil = 0;
    this.showNow(null, false);
    this.showBubble(null);
  }

  private showNow(req: CoachRequest | null, learning: boolean): void {
    const { w, h, top, padY, padInset } = this.view;
    const parts = [this.glow, this.label, this.sub];
    this.scene.tweens.killTweensOf(parts);
    if (!req) {
      parts.forEach((p) => p.setVisible(false));
      return;
    }
    const left = req.side < 0;
    this.glow
      .setVisible(true)
      .setFlipX(!left)
      .setPosition(left ? 0 : w / 2, top)
      .setDisplaySize(w / 2, h - top)
      .setAlpha(1);
    this.label.setText(t(left ? 'holdLeft' : 'holdRight')).setVisible(true).setAlpha(1);
    this.sub.setText(learning ? t(NOW_TEXT[req.kind]) : '').setVisible(learning);
    // Right above the pad to hold, shrunk to fit narrow screens and kept fully on screen.
    const fit = Math.min(1, (w - 32) / Math.max(this.label.width, this.sub.width, 1));
    this.label.setScale(fit);
    this.sub.setScale(fit);
    const half = (Math.max(this.label.width, this.sub.width) * fit) / 2 + 16;
    const padX = left ? padInset : w - padInset;
    const x = Phaser.Math.Clamp(padX, half, w - half);
    this.label.setPosition(x, padY - 172);
    this.sub.setPosition(x, padY - 120);
    if (!REDUCED_MOTION) {
      this.scene.tweens.add({ targets: this.glow, alpha: 0.45, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.label.setScale(fit * 0.6);
      this.scene.tweens.add({ targets: this.label, scale: fit, duration: 160, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: this.label, scale: fit * 1.06, duration: 300, delay: 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private showBubble(keys: [TextKey, TextKey | null] | null): void {
    this.scene.tweens.killTweensOf(this.bubble);
    if (!keys) {
      this.bubble.setVisible(false);
      this.tail.setVisible(false);
      return;
    }
    const { w, top } = this.view;
    this.title.setText(t(keys[0]));
    this.how.setText(keys[1] ? t(keys[1]) : '');
    const pad = 22;
    this.title.setPosition(0, pad);
    this.how.setPosition(0, pad + this.title.height + 6);
    const height = pad * 2 + this.title.height + (keys[1] ? this.how.height + 6 : 0);
    const g = this.bubbleBg;
    g.clear();
    g.fillStyle(ART.ink, 1);
    g.fillRoundedRect(-BUBBLE_W / 2, 8, BUBBLE_W, height, 30);
    g.fillStyle(ART.white, 1);
    g.fillRoundedRect(-BUBBLE_W / 2, 0, BUBBLE_W, height, 30);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.strokeRoundedRect(-BUBBLE_W / 2, 0, BUBBLE_W, height, 30);
    const scale = Math.min(1, (w - 32) / BUBBLE_W);
    this.bubble.setData('h', height).setPosition(w / 2, top + 16).setScale(scale).setVisible(true).setAlpha(1);
    if (!REDUCED_MOTION) {
      this.bubble.setScale(scale * 0.7);
      this.scene.tweens.add({ targets: this.bubble, scale, duration: 180, ease: 'Back.easeOut' });
    }
  }

  /** A small tail under the bubble, pointing toward the obstacle (or hidden). */
  private pointTail(x: number | null): void {
    if (x === null || !this.bubble.visible) {
      this.tail.setVisible(false);
      return;
    }
    const { w } = this.view;
    const scale = this.bubble.scaleX;
    const half = (BUBBLE_W / 2) * scale - 50;
    const tx = Phaser.Math.Clamp(x, w / 2 - half, w / 2 + half);
    const y = this.bubble.y + (this.bubble.getData('h') as number) * scale - 3;
    const g = this.tail;
    g.clear();
    g.fillStyle(ART.white, 1);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.beginPath();
    g.moveTo(tx - 20, y);
    g.lineTo(tx, y + 34);
    g.lineTo(tx + 20, y);
    g.closePath();
    g.fillPath();
    g.strokePath();
    // Cover the outline where the tail meets the bubble.
    g.fillRect(tx - 16, y - 6, 32, 7);
    g.setVisible(true);
  }
}
