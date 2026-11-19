import Phaser from 'phaser';
import { ART, OUTLINE } from '../config';
import { audio } from '../audio/AudioEngine';

export type IconName = 'sound' | 'mute' | 'gear';

const R = 38;

/** Round icon button (sound toggle, settings). Icons are drawn in code. */
export class IconButton extends Phaser.GameObjects.Container {
  private readonly g: Phaser.GameObjects.Graphics;
  private icon: IconName;
  private pressed = false;

  constructor(scene: Phaser.Scene, x: number, y: number, icon: IconName, onClick: () => void) {
    super(scene, x, y);
    this.icon = icon;
    this.g = scene.add.graphics();
    this.add(this.g);
    this.draw();
    this.setSize(R * 2 + 16, R * 2 + 16);
    this.setInteractive({ useHandCursor: true });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.pressed = true;
      this.setScale(0.92);
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      this.pressed = false;
      this.setScale(1);
    });
    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.setScale(1);
      audio.play('tap');
      onClick();
    });
    scene.add.existing(this);
  }

  setIcon(icon: IconName): void {
    this.icon = icon;
    this.draw();
  }

  private draw(): void {
    const g = this.g;
    g.clear();
    g.fillStyle(ART.ink, 1);
    g.fillCircle(0, 5, R);
    g.fillStyle(ART.white, 1);
    g.fillCircle(0, 0, R);
    g.lineStyle(OUTLINE, ART.ink, 1);
    g.strokeCircle(0, 0, R);
    g.fillStyle(ART.ink, 1);
    g.lineStyle(5, ART.ink, 1);
    if (this.icon === 'gear') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillCircle(Math.cos(a) * 17, Math.sin(a) * 17, 6);
      }
      g.fillCircle(0, 0, 15);
      g.fillStyle(ART.white, 1);
      g.fillCircle(0, 0, 6);
      return;
    }
    // Speaker.
    g.fillRect(-18, -7, 10, 14);
    g.fillTriangle(-10, -7, 2, -17, 2, 17);
    g.fillTriangle(-10, 7, 2, -17, 2, 17);
    if (this.icon === 'sound') {
      g.beginPath();
      g.arc(4, 0, 10, -0.9, 0.9);
      g.strokePath();
      g.beginPath();
      g.arc(4, 0, 18, -0.9, 0.9);
      g.strokePath();
    } else {
      g.lineBetween(8, -9, 22, 9);
      g.lineBetween(22, -9, 8, 9);
    }
  }
}
