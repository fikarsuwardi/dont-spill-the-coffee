import Phaser from 'phaser';
import { ART, LINKS, OUTLINE, PALETTE, REDUCED_MOTION, SCENES, TUNING } from '../config';
import { drawShareCard, shareCardFile } from '../art/shareCard';
import type { RunResult } from '../systems/run';
import { gameUrl, shareResult, shareText } from '../systems/share';
import { Button } from '../ui/Button';
import { bodyText, displayText } from '../ui/textStyles';
import { applyView } from '../ui/view';

const TITLES: Record<RunResult['reason'], string> = {
  spilled: 'SPILLED!',
  dropped: 'CUP DROPPED!',
};

const CARD = { w: 560, top: -330, bottom: 300 } as const;

/**
 * Overlay on top of the frozen Game scene: result, best, how close it was, PLAY AGAIN, SHARE,
 * SUPPORT and HOME. Tap anywhere else (or Space / Enter) to run again in the same mode.
 */
export class GameOverScene extends Phaser.Scene {
  private result!: RunResult;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private panel!: Phaser.GameObjects.Container;
  private homeButton!: Button;
  private toast!: Phaser.GameObjects.Text;
  private cardFile: File | null = null;
  /** Input is ignored for a moment so a finger still held from gameplay cannot restart. */
  private ready = false;
  /** A press must start on this screen (after `ready`) before a release can restart. */
  private armed = false;
  private leaving = false;

  constructor() {
    super(SCENES.gameOver);
  }

  init(data: RunResult): void {
    this.result = data;
  }

  create(): void {
    this.ready = false;
    this.armed = false;
    this.leaving = false;
    this.cardFile = null;
    const r = this.result;

    this.backdrop = this.add.rectangle(0, 0, 10, 10, ART.ink, 0.5).setOrigin(0, 0);

    const card = this.add.graphics();
    const h = CARD.bottom - CARD.top;
    card.fillStyle(ART.ink, 1);
    card.fillRoundedRect(-CARD.w / 2, CARD.top + 12, CARD.w, h, 40);
    card.fillStyle(ART.white, 1);
    card.fillRoundedRect(-CARD.w / 2, CARD.top, CARD.w, h, 40);
    card.lineStyle(OUTLINE + 2, ART.ink, 1);
    card.strokeRoundedRect(-CARD.w / 2, CARD.top, CARD.w, h, 40);

    const title = this.add
      .text(0, CARD.top, TITLES[r.reason], displayText(84, PALETTE.danger))
      .setOrigin(0.5)
      .setRotation(-0.05);
    // Long titles ("CUP DROPPED!") shrink to stay inside the card.
    const titleFit = Math.min(1, 540 / title.width);
    title.setScale(titleFit);

    const items: Phaser.GameObjects.GameObject[] = [card, title];
    if (r.mode === 'daily') {
      items.push(this.add.text(0, CARD.top + 66, `DAILY CHALLENGE ${r.date}`, bodyText(24, PALETTE.cta)).setOrigin(0.5));
    }
    items.push(this.add.text(0, -226, 'DELIVERED', bodyText(30)).setOrigin(0.5));
    items.push(this.add.text(0, -152, `${r.distance} m`, displayText(104, PALETTE.courier)).setOrigin(0.5));

    const best = Math.max(r.previousBest, r.distance);
    items.push(this.add.text(0, -72, `BEST ${best} m`, bodyText(30)).setOrigin(0.5));
    items.push(this.makeGapLine(r));

    const playAgain = new Button(this, 0, 92, 'PLAY AGAIN', { width: 420, height: 112, fontSize: 54 }, () => this.restart());
    items.push(playAgain);

    const hasSupport = LINKS.support.length > 0;
    const share = new Button(
      this,
      hasSupport ? -132 : 0,
      220,
      'SHARE',
      { width: hasSupport ? 236 : 300, height: 80, fontSize: 36, fill: PALETTE.success, shade: 0x2aa873 },
      () => void this.share(),
    );
    items.push(share);
    if (hasSupport) {
      items.push(
        new Button(
          this,
          132,
          220,
          'SUPPORT',
          { width: 236, height: 80, fontSize: 34, fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text },
          () => window.open(LINKS.support, '_blank', 'noopener'),
        ),
      );
    }
    this.toast = this.add.text(0, 282, '', bodyText(24)).setOrigin(0.5).setAlpha(0);
    items.push(this.toast);

    // Outer container is positioned and scaled to fit; the inner one is free to animate.
    const inner = this.add.container(0, 0, items);
    this.panel = this.add.container(0, 0, [inner]);

    this.homeButton = new Button(
      this,
      0,
      0,
      'HOME',
      { width: 200, height: 76, fontSize: 34, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.text },
      () => this.goHome(),
    );

    // Pop in.
    inner.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: inner, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: title, scale: { from: titleFit * 1.6, to: titleFit }, duration: 320, delay: 60, ease: 'Back.easeOut' });
    if (!REDUCED_MOTION) {
      this.tweens.add({ targets: playAgain, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 400 });
    }

    this.time.delayedCall(TUNING.gameOverInputGuardMs, () => {
      this.ready = true;
    });
    // Prepare the share card now, so the share tap can use it right away (browsers require the
    // share call to happen during the tap).
    void shareCardFile(drawShareCard(this, r, gameUrl())).then((file) => {
      this.cardFile = file;
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKey, this);

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  /** "NEW BEST!", "You were X m from your best." or "You matched your best!". */
  private makeGapLine(r: RunResult): Phaser.GameObjects.Text {
    if (r.isNewBest) {
      const t = this.add.text(0, -20, 'NEW BEST!', displayText(44, PALETTE.success)).setOrigin(0.5);
      if (!REDUCED_MOTION) this.tweens.add({ targets: t, scale: 1.08, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return t;
    }
    const gap = r.previousBest - r.distance;
    const text = gap <= 0 ? 'You matched your best!' : `You were ${gap} m from your best.`;
    // Darker orange: readable on the white card (contrast about 4:1).
    return this.add.text(0, -20, text, bodyText(30, ART.ctaShade)).setOrigin(0.5);
  }

  private async share(): Promise<void> {
    const outcome = await shareResult(shareText(this.result), this.cardFile);
    const messages = {
      shared: 'Thanks for sharing!',
      copied: 'Copied! Paste it anywhere.',
      cancelled: '',
      failed: 'Sharing is not available here.',
    };
    const msg = messages[outcome];
    if (!msg) return;
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(msg).setAlpha(1);
    this.tweens.add({ targets: this.toast, alpha: 0, duration: 400, delay: 1800 });
  }

  private layout(): void {
    const { w, h } = applyView(this);
    this.backdrop.setSize(w, h);
    // Grows a little on big or short-and-wide screens so the text stays readable on landscape phones.
    const fit = Math.min(1.3, (w - 40) / (CARD.w + 20), (h - 170) / (CARD.bottom - CARD.top + 60));
    const panelY = Math.round(h * 0.44);
    this.panel.setPosition(w / 2, panelY).setScale(fit);
    this.homeButton.setPosition(w / 2, Math.min(h - 50, panelY + CARD.bottom * fit + 80));
  }

  private onPointerDown(): void {
    if (this.ready) this.armed = true;
  }

  private onPointerUp(_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (!this.armed) return;
    this.armed = false;
    // Buttons handle themselves (PLAY AGAIN restarts, SHARE and HOME do not).
    if (over.length > 0) return;
    this.restart();
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.ready || event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') this.restart();
    if (event.code === 'Escape') this.goHome();
  }

  private restart(): void {
    if (this.leaving) return;
    this.leaving = true;
    // Starting Game while it is paused shuts it down and starts a fresh run in the same mode.
    this.scene.start(SCENES.game, { mode: this.result.mode });
  }

  private goHome(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop(SCENES.game);
    this.scene.start(SCENES.home);
  }

  private onShutdown(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKey, this);
  }
}
