import Phaser from 'phaser';
import { ART, OUTLINE, PALETTE, REDUCED_MOTION, SCENES, TUNING } from '../config';
import { drawShareCard, shareCardFile } from '../art/shareCard';
import { t, type TextKey } from '../i18n';
import { leaderboard } from '../online/leaderboard';
import type { RunResult, TipCause } from '../systems/run';
import { save } from '../systems/saveData';
import { gameUrl, shareResult, shareText } from '../systems/share';
import { resultBoard } from '../systems/today';
import { Button } from '../ui/Button';
import { LOCATION_CARD_SIDE_W, hideLocationCard, locationCardShown, offerLocationCard, placeLocationCard } from '../ui/LocationCard';
import { bodyText, displayText } from '../ui/textStyles';
import { applyView } from '../ui/view';
import type { LeaderboardData } from './LeaderboardScene';

const TIPS: Record<TipCause, TextKey> = {
  carDoor: 'tipCarDoor',
  manhole: 'tipManhole',
  dog: 'tipDog',
  bird: 'tipBird',
  spill: 'tipSpill',
};

const TITLES: Record<RunResult['reason'], string> = {
  spilled: 'SPILLED!',
  dropped: 'CUP DROPPED!',
};

const CARD = { w: 580, top: -330, bottom: 420 } as const;

/**
 * Overlay on top of the frozen Game scene: result, best, how close it was, PLAY AGAIN, SHARE,
 * SUPPORT and HOME. Tap anywhere else (or Space / Enter) to run again.
 */
export class GameOverScene extends Phaser.Scene {
  private result!: RunResult;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private panel!: Phaser.GameObjects.Container;
  private homeButton!: Button;
  private toast!: Phaser.GameObjects.Text;
  private rankText!: Phaser.GameObjects.Text;
  private topText!: Phaser.GameObjects.Text;
  private cardFile: File | null = null;
  /** Changes with every Game Over, so a late answer from the board never fills a newer screen. */
  private onlineToken = 0;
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
    items.push(this.add.text(0, -226, 'DELIVERED', bodyText(30)).setOrigin(0.5));
    items.push(this.add.text(0, -152, `${r.distance} m`, displayText(104, PALETTE.courier)).setOrigin(0.5));

    const best = Math.max(r.previousBest, r.distance);
    items.push(this.add.text(0, -72, `BEST ${best} m`, bodyText(30)).setOrigin(0.5));
    items.push(this.makeGapLine(r));

    // Online board: rank and the #1 (filled in when the board answers).
    this.rankText = this.add.text(0, 28, '', bodyText(28, PALETTE.text)).setOrigin(0.5);
    this.topText = this.add.text(0, 64, '', bodyText(24, ART.ctaShade)).setOrigin(0.5);
    // Why the run ended, and what to press next time.
    const tip = this.add
      .text(0, 120, t(TIPS[r.cause]), { ...bodyText(23, PALETTE.text), wordWrap: { width: CARD.w - 70 }, lineSpacing: 2 })
      .setOrigin(0.5);
    const tipBg = this.add.graphics();
    const tipH = Math.max(52, tip.height + 18);
    tipBg.fillStyle(0xfff3c4, 1);
    tipBg.fillRoundedRect(-CARD.w / 2 + 22, 120 - tipH / 2, CARD.w - 44, tipH, 18);
    items.push(this.rankText, this.topText, tipBg, tip);

    const playAgain = new Button(this, 0, 222, 'PLAY AGAIN', { width: 420, height: 112, fontSize: 54 }, () => this.restart());
    items.push(playAgain);

    // The support link lives in Settings only (owner decision 2026-11-26).
    const row: { label: string; opts: Partial<{ fill: number; shade: number; textColor: number }>; fn: () => void }[] = [
      { label: 'SHARE', opts: { fill: PALETTE.success, shade: 0x2aa873 }, fn: () => void this.share() },
      { label: t('leaderboard'), opts: { fill: PALETTE.courier, shade: ART.courierShade, textColor: PALETTE.text }, fn: () => this.openBoard() },
    ];
    const gap = 16;
    const bw = (CARD.w - 60 - gap * (row.length - 1)) / row.length;
    row.forEach((b, i) => {
      const x = -CARD.w / 2 + 30 + bw / 2 + i * (bw + gap);
      items.push(new Button(this, x, 342, b.label, { width: bw, height: 80, fontSize: row.length > 2 ? 28 : 34, ...b.opts }, b.fn));
    });
    this.toast = this.add.text(0, 396, '', bodyText(24)).setOrigin(0.5).setAlpha(0);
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
    void this.showOnline();
    // The optional location card, once per page load until answered (src/ui/LocationCard.ts).
    offerLocationCard(() => this.layout());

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

  /**
   * Posts the bests (if new), then shows this player's rank and the #1 of the board that fits the
   * run: ALL TIME after a new best, TODAY otherwise (`resultBoard`).
   */
  private async showOnline(): Promise<void> {
    const r = this.result;
    const token = ++this.onlineToken;
    if (!leaderboard.enabled) return;
    this.rankText.setText(t('loading'));
    await leaderboard.sync();
    const board = resultBoard(r.isNewBest);
    const synced = save.synced;
    const best =
      board === 'all'
        ? Math.max(save.best, synced.best)
        : Math.max(save.todayBest(r.date), synced.daily.date === r.date ? synced.daily.best : 0);
    const [rank, top] = await Promise.all([leaderboard.rank(board, r.date, best), leaderboard.top(board, r.date, 1, 0)]);
    if (token !== this.onlineToken || !this.rankText.active) return;
    if (rank === null || top === null) {
      this.rankText.setText(t('offline')).setFontSize(22);
      return;
    }
    const leader = top[0];
    const mine = !!leader && leader.uid === leaderboard.uid;
    this.rankText.setText(rank === 1 || mine ? t(board === 'today' ? 'youAreTopToday' : 'youAreTop') : t(board === 'today' ? 'yourRankToday' : 'yourRank', { rank }));
    this.topText.setText(leader && !mine ? t('beatTop', { name: leader.name, score: leader.score }) : '');
  }

  private openBoard(): void {
    if (this.leaving) return;
    const data: LeaderboardData = { board: resultBoard(this.result.isNewBest), date: this.result.date, from: SCENES.gameOver };
    // The board covers the screen: the location card waits for the next page load.
    if (locationCardShown()) {
      hideLocationCard();
      this.layout();
    }
    this.scene.launch(SCENES.leaderboard, data);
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
    const fitIn = (room: number) => Math.min(1.3, (w - 40) / (CARD.w + 20), (room - 170) / (CARD.bottom - CARD.top + 60));
    let fit = fitIn(h);
    // The location card (once per page load): beside the result when there is room, else above it.
    let top = 0;
    if (locationCardShown()) {
      const beside = (w - (CARD.w + 20) * fit) / 2 >= LOCATION_CARD_SIDE_W + 24;
      top = Math.min(h * 0.35, placeLocationCard(beside ? 'side' : 'top'));
      if (top > 0) fit = fitIn(h - top);
    }
    const panelY = Math.round(top + (h - top) * 0.44);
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
    // Starting Game while it is paused shuts it down and starts a fresh run.
    this.scene.start(SCENES.game);
  }

  private goHome(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.stop(SCENES.game);
    this.scene.start(SCENES.home);
  }

  private onShutdown(): void {
    this.onlineToken++;
    hideLocationCard();
    this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKey, this);
  }
}
