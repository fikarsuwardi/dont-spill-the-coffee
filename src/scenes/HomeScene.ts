import Phaser from 'phaser';
import { ART, PALETTE, REDUCED_MOTION, SCENES } from '../config';
import { audio } from '../audio/AudioEngine';
import { Milo } from '../objects/Milo';
import { StreetWorld } from '../objects/StreetWorld';
import { localDateKey } from '../systems/daily';
import { ENVIRONMENTS } from '../systems/environments';
import type { RunMode } from '../systems/run';
import { save } from '../systems/saveData';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { bodyText, displayText } from '../ui/textStyles';
import { hex } from '../utils/color';
import { BESTS_RESET } from './SettingsScene';
import { applyView } from '../ui/view';

/**
 * Home: logo, Milo holding his coffee and one huge PLAY button (the first run starts in under
 * 3 seconds). Below it: best distance and the Daily Challenge. Corners: settings and sound.
 */
export class HomeScene extends Phaser.Scene {
  private world!: StreetWorld;
  private milo!: Milo;
  private logo!: Phaser.GameObjects.Container;
  private tagline!: Phaser.GameObjects.Container;
  private playButton!: Button;
  private dailyButton!: Button;
  private dailyBadge!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private soundButton!: IconButton;
  private settingsButton!: IconButton;
  private creditsLink!: Phaser.GameObjects.Text;
  private leaving = false;

  constructor() {
    super(SCENES.home);
  }

  create(): void {
    this.leaving = false;
    audio.duckMusic(false);
    audio.setMusicVariant(ENVIRONMENTS[0].music);
    audio.setAmbient('none');
    this.world = new StreetWorld(this);
    this.world.setEnvironment(ENVIRONMENTS[0], true);
    this.milo = new Milo(this, 0, 0);

    // Logo: two chunky lines with a slight tilt, gently bobbing.
    const line1 = this.add.text(0, -58, 'DON’T SPILL', displayText(88)).setOrigin(0.5);
    const line2 = this.add.text(0, 40, 'THE COFFEE', displayText(88, PALETTE.cta)).setOrigin(0.5);
    this.logo = this.add.container(0, 0, [line1, line2]).setRotation(-0.04);
    if (!REDUCED_MOTION) this.tweens.add({
      targets: this.logo,
      y: '+=10',
      rotation: 0.01,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const taglineText = this.add
      .text(0, 0, 'Deliver the coffee. Don’t spill it.', bodyText(30))
      .setOrigin(0.5);
    const pill = this.add.graphics();
    const pw = taglineText.width + 44;
    pill.fillStyle(ART.white, 0.9);
    pill.fillRoundedRect(-pw / 2, -28, pw, 56, 28);
    pill.lineStyle(4, ART.ink, 1);
    pill.strokeRoundedRect(-pw / 2, -28, pw, 56, 28);
    this.tagline = this.add.container(0, 0, [pill, taglineText]);

    this.playButton = new Button(
      this,
      0,
      0,
      'PLAY',
      { width: 360, height: 124, fontSize: 68 },
      () => this.play(),
    );
    if (!REDUCED_MOTION) this.tweens.add({
      targets: this.playButton,
      // Relative, so it pulses around whatever size the layout gave the button.
      scale: '+=0.05',
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.bestText = this.add
      .text(0, 0, '', { ...bodyText(30, ART.white), stroke: hex(ART.ink), strokeThickness: 7 })
      .setOrigin(0.5);

    this.dailyButton = new Button(
      this,
      0,
      0,
      'DAILY CHALLENGE',
      { width: 380, height: 84, fontSize: 32, fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text },
      () => this.play('daily'),
    );
    this.dailyBadge = this.add
      .text(0, 0, '', { ...bodyText(22, ART.white), backgroundColor: hex(PALETTE.danger) })
      .setPadding(12, 4, 12, 4)
      .setOrigin(0.5);

    this.settingsButton = new IconButton(this, 0, 0, 'gear', () => this.openSettings());
    this.soundButton = new IconButton(this, 0, 0, this.soundOn() ? 'sound' : 'mute', () => this.toggleSound());
    this.creditsLink = this.add
      .text(0, 0, 'Credits & support', { ...bodyText(24, ART.white), stroke: hex(ART.ink), strokeThickness: 6 })
      .setOrigin(0.5);
    // Small text, big finger target.
    this.creditsLink
      .setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-30, -22, this.creditsLink.width + 60, this.creditsLink.height + 44),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openSettings());
    this.refreshBests();

    this.input.keyboard?.on('keydown-SPACE', this.playNormal, this);
    this.input.keyboard?.on('keydown-ENTER', this.playNormal, this);
    this.input.keyboard?.on('keydown-D', this.playDaily, this);
    this.input.keyboard?.on('keydown-S', this.openSettings, this);
    this.events.on(BESTS_RESET, this.refreshBests, this);

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.keyboard?.off('keydown-SPACE', this.playNormal, this);
      this.input.keyboard?.off('keydown-ENTER', this.playNormal, this);
      this.input.keyboard?.off('keydown-D', this.playDaily, this);
      this.input.keyboard?.off('keydown-S', this.openSettings, this);
      this.events.off(BESTS_RESET, this.refreshBests, this);
    });
  }

  private refreshBests(): void {
    const best = save.best;
    this.bestText.setText(best > 0 ? `BEST ${best} m` : '');
    const daily = save.dailyBest(localDateKey());
    this.dailyBadge.setText(daily > 0 ? `TODAY ${daily} m` : 'NEW ROUTE TODAY');
  }

  private soundOn(): boolean {
    const s = save.settings;
    return s.sound || s.music;
  }

  /** The corner speaker mutes or unmutes everything (Settings has separate toggles). */
  private toggleSound(): void {
    const on = !this.soundOn();
    save.settings = { sound: on, music: on };
    audio.setSfxEnabled(on);
    audio.setMusicEnabled(on);
    this.soundButton.setIcon(on ? 'sound' : 'mute');
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    this.world.drift(dt * 12);
    this.world.update(dt);
    this.milo.tick(dt, 0);
    // Keep the corner icon in sync with changes made in Settings.
    this.soundButton.setIcon(this.soundOn() ? 'sound' : 'mute');
  }

  private layout(): void {
    const { w, h } = applyView(this);
    // The street sits a little higher than in the run, so the buttons always have room below it.
    this.world.layout(w, h, 0.52);
    this.milo.setGround(Math.round(w / 2 - 40), this.world.groundY);

    // Logo between the top and Milo's head, never too close to the top edge.
    const headTop = this.world.groundY - 250;
    const logoY = Phaser.Math.Clamp(headTop * 0.42, 150, 330);
    this.logo.setPosition(w / 2, logoY);
    this.tagline.setPosition(w / 2, Math.min(logoY + 150, headTop - 30));

    // PLAY first, then best and Daily below it on tall screens, side by side on wide ones.
    const top = this.world.pavingTop;
    const room = this.world.pavingBottom - top;
    // Stacked (tall screens), side by side (wide screens), or stacked and a bit smaller.
    const sideBySide = room < 380 && w >= 960;
    const k = sideBySide || room >= 380 ? 1 : Phaser.Math.Clamp(room / 380, 0.78, 1);
    this.playButton.setScale(k);
    this.dailyButton.setScale(k);
    if (!sideBySide) {
      this.playButton.setPosition(w / 2, top + 100 * k);
      this.bestText.setPosition(w / 2, top + 188 * k);
      this.dailyButton.setPosition(w / 2, top + 274 * k);
      this.dailyBadge.setPosition(w / 2 + 150 * k, top + 228 * k);
      this.creditsLink.setPosition(w / 2, Math.min(h - 26, top + 352 * k));
    } else {
      const mid = top + room / 2 - 10;
      this.playButton.setPosition(w / 2 - 210, mid);
      this.bestText.setPosition(w / 2 - 210, mid + 84);
      this.dailyButton.setPosition(w / 2 + 230, mid);
      this.dailyBadge.setPosition(w / 2 + 360, mid - 52);
      this.creditsLink.setPosition(w / 2 + 230, mid + 84);
    }
    this.settingsButton.setPosition(62, 62);
    this.soundButton.setPosition(w - 62, 62);
  }

  private openSettings(): void {
    if (!this.scene.isActive(SCENES.settings)) this.scene.launch(SCENES.settings);
  }

  private playNormal(): void {
    this.play('normal');
  }

  private playDaily(): void {
    this.play('daily');
  }

  private play(mode: RunMode = 'normal'): void {
    // Not while Settings is open on top.
    if (this.leaving || this.scene.isActive(SCENES.settings)) return;
    this.leaving = true;
    this.scene.start(SCENES.game, { mode });
  }
}
