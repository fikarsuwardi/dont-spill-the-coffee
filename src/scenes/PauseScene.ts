import Phaser from 'phaser';
import { ART, PALETTE, SCENES } from '../config';
import { audio } from '../audio/AudioEngine';
import { Button } from '../ui/Button';
import { displayText } from '../ui/textStyles';
import { applyView } from '../ui/view';

/** Pause overlay on top of the frozen run (available after the first finished run). */
export class PauseScene extends Phaser.Scene {
  private items!: Phaser.GameObjects.Container;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private leaving = false;

  constructor() {
    super(SCENES.pause);
  }

  create(): void {
    this.leaving = false;
    this.backdrop = this.add.rectangle(0, 0, 10, 10, ART.ink, 0.55).setOrigin(0, 0).setInteractive();
    const title = this.add.text(0, -160, 'PAUSED', displayText(96)).setOrigin(0.5);
    const resume = new Button(this, 0, 0, 'RESUME', { width: 380, height: 116, fontSize: 56 }, () => this.resume());
    const home = new Button(
      this,
      0,
      130,
      'HOME',
      { width: 220, height: 80, fontSize: 36, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.text },
      () => this.goHome(),
    );
    this.items = this.add.container(0, 0, [title, resume, home]);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKey, this);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKey, this);
    });
  }

  private onKey(event: KeyboardEvent): void {
    if (event.repeat) return;
    if (['Space', 'Enter', 'Escape', 'KeyP'].includes(event.code)) this.resume();
  }

  private resume(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.duckMusic(false);
    this.scene.resume(SCENES.game);
    this.scene.stop();
  }

  private goHome(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop(SCENES.game);
    this.scene.start(SCENES.home);
  }

  private layout(): void {
    const { w, h } = applyView(this);
    this.backdrop.setSize(w, h);
    this.items.setPosition(w / 2, h * 0.45);
  }
}
