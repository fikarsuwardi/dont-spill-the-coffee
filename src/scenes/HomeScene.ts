import Phaser from 'phaser';
import { ART, ONLINE, PALETTE, REDUCED_MOTION, SCENES, XMAS } from '../config';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import { leaderboard, type Entry } from '../online/leaderboard';
import { fetchMilestones, playersLine } from '../online/players';
import { logVisit } from '../online/visits';
import { Milo } from '../objects/Milo';
import { StreetWorld } from '../objects/StreetWorld';
import { CHRISTMAS_SEASON, christmasOn } from '../systems/christmas';
import { ENVIRONMENTS } from '../systems/environments';
import { save } from '../systems/saveData';
import { localDateKey } from '../systems/today';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { bodyText, displayText } from '../ui/textStyles';
import { askName, isNameDialogOpen } from '../ui/NameDialog';
import { hex } from '../utils/color';
import { BESTS_RESET, CHRISTMAS_CHANGED, NAME_CHANGED } from './SettingsScene';
import type { LeaderboardData } from './LeaderboardScene';
import { applyView } from '../ui/view';

/** Asked once per page load at most, even when storage is blocked and the name cannot be kept. */
let askedForName = false;
/** The player count is fetched once per page load (Home is created again after every run). */
let playersFetched = false;

/**
 * Home: logo, Milo holding his coffee and one huge PLAY button (the first run starts in under
 * 3 seconds). Below it: best distance and the credits link. Corners: settings and sound.
 */
export class HomeScene extends Phaser.Scene {
  private world!: StreetWorld;
  private milo!: Milo;
  private logo!: Phaser.GameObjects.Container;
  /** "MERRY CHRISTMAS" ribbon on the logo (Christmas season only). */
  private xmasLabel: Phaser.GameObjects.Container | null = null;
  private tagline!: Phaser.GameObjects.Container;
  private playButton!: Button;
  private bestText!: Phaser.GameObjects.Text;
  private soundButton!: IconButton;
  private settingsButton!: IconButton;
  private creditsLink!: Phaser.GameObjects.Text;
  private playersText!: Phaser.GameObjects.Text;
  private trophyButton!: IconButton;
  private topLine!: Phaser.GameObjects.Container;
  private topLineText!: Phaser.GameObjects.Text;
  private topLineBg!: Phaser.GameObjects.Graphics;
  private leaving = false;
  private alive = false;

  constructor() {
    super(SCENES.home);
  }

  create(): void {
    this.leaving = false;
    this.alive = true;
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
    if (CHRISTMAS_SEASON) {
      const label = this.add.text(0, 0, t('merryChristmas'), { ...bodyText(30, ART.white), fontStyle: '700' }).setOrigin(0.5);
      const lw = label.width + 48;
      const ribbon = this.add.graphics();
      ribbon.fillStyle(ART.ink, 1);
      ribbon.fillRoundedRect(-lw / 2, -24 + 5, lw, 48, 24);
      ribbon.fillStyle(XMAS.red, 1);
      ribbon.fillRoundedRect(-lw / 2, -24, lw, 48, 24);
      ribbon.lineStyle(4, ART.ink, 1);
      ribbon.strokeRoundedRect(-lw / 2, -24, lw, 48, 24);
      this.xmasLabel = this.add.container(0, 0, [ribbon, label]).setRotation(0.05);
      this.logo.add(this.xmasLabel);
    }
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
    this.trophyButton = new IconButton(this, 0, 0, 'trophy', () => this.openBoard());
    // "Played by 500+ people, 900+ times", each number only from 100 (src/online/players.ts).
    this.playersText = this.add
      .text(0, 0, '', { ...bodyText(26, ART.white), stroke: hex(ART.ink), strokeThickness: 6 })
      .setOrigin(0.5);
    this.refreshPlayers();
    // Top scorer pill at the top: tap it for the full board.
    this.topLineBg = this.add.graphics();
    this.topLineText = this.add.text(0, 0, '', bodyText(30)).setOrigin(0.5);
    this.topLine = this.add.container(0, 0, [this.topLineBg, this.topLineText]).setVisible(false);
    this.topLine
      .setSize(10, 10)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openBoard());
    this.refreshBests();

    this.input.keyboard?.on('keydown-SPACE', this.playNormal, this);
    this.input.keyboard?.on('keydown-ENTER', this.playNormal, this);
    this.input.keyboard?.on('keydown-S', this.openSettings, this);
    this.input.keyboard?.on('keydown-T', this.openBoard, this);
    this.events.on(BESTS_RESET, this.refreshBests, this);
    this.events.on(NAME_CHANGED, this.refreshTop, this);
    this.events.on(CHRISTMAS_CHANGED, this.applyChristmas, this);
    this.applyChristmas();

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.keyboard?.off('keydown-SPACE', this.playNormal, this);
      this.input.keyboard?.off('keydown-ENTER', this.playNormal, this);
      this.input.keyboard?.off('keydown-S', this.openSettings, this);
      this.input.keyboard?.off('keydown-T', this.openBoard, this);
      this.events.off(BESTS_RESET, this.refreshBests, this);
      this.events.off(NAME_CHANGED, this.refreshTop, this);
      this.events.off(CHRISTMAS_CHANGED, this.applyChristmas, this);
      this.alive = false;
    });

    if (!save.name && !askedForName) {
      askedForName = true;
      void askName().then((name) => {
        if (name) save.name = name;
        logVisit();
        void leaderboard.sync().then(() => this.refreshTop());
      });
    } else {
      // Once per page load (it ignores later calls).
      logVisit();
      // Post any best that did not make it online yet (offline last time), then show the leader.
      void leaderboard.sync().then(() => this.refreshTop());
    }
    this.refreshTop();
  }

  /** Christmas look on or off (on create, and when Settings switches it). */
  private applyChristmas(): void {
    const on = christmasOn();
    this.world.setChristmas(on);
    this.milo.setChristmas(on);
    this.xmasLabel?.setVisible(on);
  }

  /** Shows the last known player count, then asks the server once per page load. */
  private refreshPlayers(): void {
    this.playersText.setText(playersLine(save.players, save.plays));
    if (playersFetched || !ONLINE.enabled) return;
    playersFetched = true;
    void fetchMilestones(ONLINE.timeoutMs).then(({ people, plays }) => {
      if (people <= save.players && plays <= save.plays) return;
      save.players = people;
      save.plays = plays;
      if (!this.alive) return;
      this.playersText.setText(playersLine(save.players, save.plays));
      this.layout();
    });
  }

  /** "TOP SCORER Name 1234 m" from the online board (hidden while unknown or offline). */
  private refreshTop(): void {
    const show = (leader: Entry | null): void => {
      if (!this.alive) return;
      if (!leader) {
        this.topLine.setVisible(false);
        return;
      }
      const mine = leader.uid === leaderboard.uid;
      this.topLineText.setText(
        mine ? t('youAreTop') + `  ${leader.score} m` : t('topScorerLine', { name: leader.name, score: leader.score }),
      );
      const pw = this.topLineText.width + 44;
      const ph = 56;
      const g = this.topLineBg;
      g.clear();
      g.fillStyle(ART.ink, 1);
      g.fillRoundedRect(-pw / 2, -ph / 2 + 5, pw, ph, ph / 2);
      g.fillStyle(PALETTE.courier, 1);
      g.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      g.lineStyle(4, ART.ink, 1);
      g.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      this.topLine.setSize(pw, ph + 20);
      this.topLine.setVisible(true);
      this.layout();
    };
    const cached = leaderboard.cachedLeader('all', localDateKey());
    if (cached) show(cached);
    void leaderboard.top('all', localDateKey(), 1).then((top) => show(top?.[0] ?? cached ?? null));
  }

  private openBoard(): void {
    if (this.leaving || isNameDialogOpen() || this.scene.isActive(SCENES.settings) || this.scene.isActive(SCENES.leaderboard)) return;
    const data: LeaderboardData = { board: 'all', date: localDateKey(), from: SCENES.home };
    this.scene.launch(SCENES.leaderboard, data);
  }

  private refreshBests(): void {
    const best = save.best;
    this.bestText.setText(best > 0 ? `BEST ${best} m` : '');
    // On wide screens the credits link moves next to the best line, so lay out again.
    this.layout();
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
    // The ribbon sits on top of the logo, but never closer than 44 to the top edge.
    this.xmasLabel?.setPosition(30, Math.max(-122, 44 - logoY));
    const taglineY = Math.min(logoY + 150, headTop - 30);
    this.tagline.setPosition(w / 2, taglineY);
    // Once the online #1 is known it takes the tagline's spot (tap it for the full board).
    const pillW = this.topLine.width;
    this.topLine.setPosition(w / 2, taglineY).setScale(Math.min(1, (w - 40) / Math.max(1, pillW)));
    this.tagline.setVisible(!this.topLine.visible);

    // PLAY first, then best and the credits link below it on tall screens. On wide, short screens
    // best and credits share one row under PLAY.
    const top = this.world.pavingTop;
    const room = this.world.pavingBottom - top;
    const oneRow = room < 380 && w >= 960;
    const k = oneRow || room >= 300 ? 1 : Phaser.Math.Clamp(room / 300, 0.78, 1);
    this.playButton.setScale(k);
    if (!oneRow) {
      this.playButton.setPosition(w / 2, top + 100 * k);
      this.bestText.setPosition(w / 2, top + 188 * k);
      this.creditsLink.setPosition(w / 2, Math.min(h - 26, top + 262 * k));
    } else {
      const hasBest = this.bestText.text !== '';
      this.playButton.setPosition(w / 2, top + 100);
      this.bestText.setPosition(w / 2 - 190, top + 202);
      this.creditsLink.setPosition(hasBest ? w / 2 + 190 : w / 2, top + 202);
    }
    // Player count: under the tagline when there is room above Milo's head (tall screens), else
    // under the credits link (centered), else hidden.
    const belowTagline = taglineY + 58;
    const belowCredits = this.creditsLink.y + 44;
    const shown = this.playersText.text !== '';
    if (shown && belowTagline + 18 <= headTop - 8) {
      this.playersText.setPosition(w / 2, belowTagline).setVisible(true);
    } else if (shown && belowCredits + 18 <= h - 6) {
      this.playersText.setPosition(w / 2, belowCredits).setVisible(true);
    } else {
      this.playersText.setVisible(false);
    }
    this.settingsButton.setPosition(62, 62);
    this.soundButton.setPosition(w - 62, 62);
    this.trophyButton.setPosition(w - 158, 62);
  }

  private openSettings(): void {
    if (isNameDialogOpen() || this.scene.isActive(SCENES.leaderboard)) return;
    if (!this.scene.isActive(SCENES.settings)) this.scene.launch(SCENES.settings);
  }

  private playNormal(): void {
    this.play();
  }

  private play(): void {
    // Not while Settings, the board or the name dialog is open on top.
    if (this.leaving || isNameDialogOpen() || this.scene.isActive(SCENES.settings) || this.scene.isActive(SCENES.leaderboard)) return;
    this.leaving = true;
    this.scene.start(SCENES.game);
  }
}
