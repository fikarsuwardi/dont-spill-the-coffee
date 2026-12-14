import Phaser from 'phaser';
import { ART, CREDITS, LINKS, OUTLINE, PALETTE, SCENES, XMAS } from '../config';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import { leaderboard } from '../online/leaderboard';
import { CHRISTMAS_SEASON } from '../systems/christmas';
import { save } from '../systems/saveData';
import { askName, isNameDialogOpen } from '../ui/NameDialog';
import { askReview, isReviewDialogOpen } from '../ui/ReviewDialog';
import { Button } from '../ui/Button';
import { bodyText, displayText } from '../ui/textStyles';
import { applyView } from '../ui/view';

/** Emitted on the Home scene after the best scores were reset. */
export const BESTS_RESET = 'bests-reset';
/** Emitted on the Home scene after the player changed their name. */
export const NAME_CHANGED = 'name-changed';
/** Emitted on the Home scene after the Christmas theme was turned on or off. */
export const CHRISTMAS_CHANGED = 'christmas-changed';

const PANEL = { w: 560, top: -470, bottom: 440 } as const;
/** Support buttons in one row under the data notice; a link left empty in `LINKS` is skipped. */
const SUPPORT = [
  { label: 'KO-FI', url: LINKS.support },
  { label: 'TRAKTEER', url: LINKS.trakteer },
].filter((link) => link.url);
/** Space from the last content line to the panel bottom, so CLOSE (76 high) keeps a gap above it. */
const CLOSE_ROOM = 130;
/** Distance between the stacked buttons (84 high). */
const ROW = 105;

/**
 * Settings overlay, opened from Home only (never blocks gameplay): sound, music, the Christmas
 * theme (in its season only), reset best, the review form (after the first run), credits and the
 * support links.
 */
export class SettingsScene extends Phaser.Scene {
  private panel!: Phaser.GameObjects.Container;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private soundButton!: Button;
  private musicButton!: Button;
  private resetButton!: Button;
  private nameButton!: Button;
  private christmasButton: Button | null = null;
  private reviewButton: Button | null = null;
  private resetArmedUntil = 0;
  private bottom: number = PANEL.bottom;

  constructor() {
    super(SCENES.settings);
  }

  create(): void {
    this.resetArmedUntil = 0;
    this.backdrop = this.add.rectangle(0, 0, 10, 10, ART.ink, 0.55).setOrigin(0, 0).setInteractive();

    const card = this.add.graphics();
    const title = this.add.text(0, PANEL.top + 70, 'SETTINGS', displayText(64)).setOrigin(0.5);
    const toggle = { width: 400, height: 84, fontSize: 36 };
    this.nameButton = new Button(
      this,
      0,
      -290,
      '',
      { ...toggle, fontSize: 30, fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text },
      () => void this.changeName(),
    );
    this.soundButton = new Button(this, 0, -185, '', toggle, () => this.toggle('sound'));
    this.musicButton = new Button(this, 0, -80, '', toggle, () => this.toggle('music'));
    // Christmas theme switch (owner request 2026-12-14) only in its season; the rest moves down a row.
    this.christmasButton = CHRISTMAS_SEASON
      ? new Button(this, 0, 25, '', toggle, () => this.toggleChristmas())
      : null;
    const below = this.christmasButton ? ROW : 0;
    this.resetButton = new Button(
      this,
      0,
      25 + below,
      'RESET BEST',
      { ...toggle, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.danger },
      () => this.reset(),
    );
    // WRITE A REVIEW (owner request 2026-12-02) only after the first run; the rest moves down a row.
    this.reviewButton = save.playedOnce
      ? new Button(
          this,
          0,
          25 + below + ROW,
          '',
          { ...toggle, fontSize: 30, fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text },
          () => void this.openReview(),
        )
      : null;
    const shift = below + (this.reviewButton ? ROW : 0);
    const creditsTitle = this.add.text(0, 112 + shift, 'CREDITS', bodyText(30)).setOrigin(0.5);
    const credits = this.add
      .text(0, 142 + shift, CREDITS.join('\n'), { ...bodyText(22), lineSpacing: 6 })
      .setOrigin(0.5, 0);
    // What the visit log records (GAME_DESIGN section 14c), in the device language.
    const notice = this.add
      .text(0, credits.y + credits.height + 18, t('dataNotice'), {
        ...bodyText(20),
        align: 'center',
        wordWrap: { width: PANEL.w - 90 },
      })
      .setOrigin(0.5, 0);
    const items: Phaser.GameObjects.GameObject[] = [card, title, this.nameButton, this.soundButton, this.musicButton, this.resetButton, creditsTitle, credits, notice];
    if (this.reviewButton) items.push(this.reviewButton);
    if (this.christmasButton) items.push(this.christmasButton);
    this.bottom = PANEL.bottom + shift;
    if (SUPPORT.length) {
      const supportTitle = this.add
        .text(0, notice.y + notice.height + 28, 'SUPPORT THE DEVELOPER', bodyText(28))
        .setOrigin(0.5, 0);
      const gap = 20;
      const height = 72;
      const width = Math.min(440, (PANEL.w - 80 - gap * (SUPPORT.length - 1)) / SUPPORT.length);
      const y = supportTitle.y + supportTitle.height + 14 + height / 2;
      items.push(supportTitle);
      SUPPORT.forEach((link, i) => {
        items.push(
          new Button(
            this,
            (i - (SUPPORT.length - 1) / 2) * (width + gap),
            y,
            link.label,
            { width, height, fontSize: 28, fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text },
            () => window.open(link.url, '_blank', 'noopener'),
          ),
        );
      });
      this.bottom = Math.max(this.bottom, y + height / 2 + CLOSE_ROOM);
    }
    const h = this.bottom - PANEL.top;
    card.fillStyle(ART.ink, 1);
    card.fillRoundedRect(-PANEL.w / 2, PANEL.top + 12, PANEL.w, h, 40);
    card.fillStyle(ART.white, 1);
    card.fillRoundedRect(-PANEL.w / 2, PANEL.top, PANEL.w, h, 40);
    card.lineStyle(OUTLINE + 2, ART.ink, 1);
    card.strokeRoundedRect(-PANEL.w / 2, PANEL.top, PANEL.w, h, 40);
    const close = new Button(
      this,
      0,
      this.bottom - 60,
      'CLOSE',
      { width: 220, height: 76, fontSize: 34, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.text },
      () => this.close(),
    );
    items.push(close);
    this.panel = this.add.container(0, 0, items);
    this.refreshLabels();

    this.input.keyboard?.on('keydown-ESC', this.close, this);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.keyboard?.off('keydown-ESC', this.close, this);
    });
  }

  private toggle(which: 'sound' | 'music'): void {
    const s = save.settings;
    s[which] = !s[which];
    save.settings = s;
    audio.setSfxEnabled(s.sound);
    audio.setMusicEnabled(s.music);
    this.refreshLabels();
  }

  private toggleChristmas(): void {
    save.christmas = !save.christmas;
    audio.setChristmas(save.christmas);
    this.refreshLabels();
    this.scene.get(SCENES.home).events.emit(CHRISTMAS_CHANGED);
  }

  /** Two taps: the first arms, the second (within 3 s) resets. */
  private reset(): void {
    const now = this.time.now;
    if (now > this.resetArmedUntil) {
      this.resetArmedUntil = now + 3000;
      this.resetButton.setLabel('TAP AGAIN TO RESET');
      this.time.delayedCall(3000, () => {
        if (this.time.now >= this.resetArmedUntil) this.resetButton.setLabel('RESET BEST');
      });
      return;
    }
    this.resetArmedUntil = 0;
    save.resetBests();
    this.resetButton.setLabel('BEST RESET');
    this.scene.get(SCENES.home).events.emit(BESTS_RESET);
  }

  /** Opens the name dialog; a new name is saved and re-posted to the online board. */
  private async changeName(): Promise<void> {
    if (isNameDialogOpen()) return;
    const name = await askName({ initial: save.name ?? '', cancellable: true });
    if (!this.sys.isActive() || !name || name === save.name) return;
    save.name = name;
    this.refreshLabels();
    await leaderboard.rename(name);
    this.scene.get(SCENES.home).events.emit(NAME_CHANGED);
  }

  /** Opens the review form; after a review was sent the button reads EDIT REVIEW. */
  private async openReview(): Promise<void> {
    if (isNameDialogOpen() || isReviewDialogOpen()) return;
    await askReview();
    if (this.sys.isActive()) this.refreshLabels();
  }

  private refreshLabels(): void {
    this.nameButton.setLabel(t('nameSetting', { name: save.name ?? '?' }));
    this.reviewButton?.setLabel(t(save.review ? 'reviewEdit' : 'reviewWrite'));
    this.christmasButton?.setLabel(t(save.christmas ? 'christmasOn' : 'christmasOff'));
    if (this.christmasButton) {
      if (save.christmas) this.christmasButton.setColors(XMAS.red, XMAS.redShade);
      else this.christmasButton.setColors(0xb7bcc6, 0x8f95a1);
    }
    const s = save.settings;
    for (const [button, on, name] of [
      [this.soundButton, s.sound, 'SOUND'],
      [this.musicButton, s.music, 'MUSIC'],
    ] as const) {
      button.setLabel(`${name} ${on ? 'ON' : 'OFF'}`);
      // Off reads as greyed out.
      if (on) button.setColors(PALETTE.cta, ART.ctaShade);
      else button.setColors(0xb7bcc6, 0x8f95a1);
    }
  }

  private close(): void {
    if (isNameDialogOpen() || isReviewDialogOpen()) return;
    this.scene.stop();
  }

  private layout(): void {
    const { w, h } = applyView(this);
    this.backdrop.setSize(w, h);
    const fit = Math.min(1.2, (w - 40) / (PANEL.w + 20), (h - 40) / (this.bottom - PANEL.top + 30));
    // The panel is taller below its origin than above it (support row), so center its real middle.
    this.panel.setPosition(w / 2, h / 2 + 10 - ((PANEL.top + this.bottom) / 2) * fit).setScale(fit);
  }
}
