import Phaser from 'phaser';
import { ART, ONLINE, OUTLINE, PALETTE, SCENES } from '../config';
import { t } from '../i18n';
import { leaderboard, type Board, type Entry } from '../online/leaderboard';
import { save } from '../systems/saveData';
import { Button } from '../ui/Button';
import { bodyText, displayText } from '../ui/textStyles';
import { hex } from '../utils/color';
import { applyView } from '../ui/view';

export interface LeaderboardData {
  board: Board;
  /** Local date of the TODAY board (YYYY-MM-DD). */
  date: string;
  /** Scene underneath, paused while this one is open. */
  from: string;
}

const PANEL = { w: 600, top: -470, bottom: 470 } as const;
const ROW = { top: -250, step: 58, h: 52 } as const;

interface Row {
  bg: Phaser.GameObjects.Graphics;
  rank: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  score: Phaser.GameObjects.Text;
}

/**
 * Top scorer board: ALL TIME and TODAY (best normal runs of this local day) tabs with the 10 best names. The
 * player's own row is highlighted; when they are not in the top 10, their rank shows below.
 */
export class LeaderboardScene extends Phaser.Scene {
  private opts!: LeaderboardData;
  private board: Board = 'all';
  private panel!: Phaser.GameObjects.Container;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private tabs!: Record<Board, Button>;
  private rows: Row[] = [];
  private youRow!: Row;
  private gapDots!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private loadId = 0;

  constructor() {
    super(SCENES.leaderboard);
  }

  init(data: LeaderboardData): void {
    this.opts = data;
    this.board = data.board;
  }

  create(): void {
    this.scene.pause(this.opts.from);
    this.backdrop = this.add.rectangle(0, 0, 10, 10, ART.ink, 0.55).setOrigin(0, 0).setInteractive();

    const card = this.add.graphics();
    const h = PANEL.bottom - PANEL.top;
    card.fillStyle(ART.ink, 1);
    card.fillRoundedRect(-PANEL.w / 2, PANEL.top + 12, PANEL.w, h, 40);
    card.fillStyle(ART.white, 1);
    card.fillRoundedRect(-PANEL.w / 2, PANEL.top, PANEL.w, h, 40);
    card.lineStyle(OUTLINE + 2, ART.ink, 1);
    card.strokeRoundedRect(-PANEL.w / 2, PANEL.top, PANEL.w, h, 40);

    const title = this.add.text(0, PANEL.top + 66, t('topScorers'), displayText(58, PALETTE.courier)).setOrigin(0.5);
    title.setScale(Math.min(1, (PANEL.w - 60) / title.width));
    const tab = { width: 262, height: 72, fontSize: 26 };
    this.tabs = {
      all: new Button(this, -138, PANEL.top + 160, t('tabAllTime'), tab, () => this.select('all')),
      today: new Button(this, 138, PANEL.top + 160, t('tabToday'), tab, () => this.select('today')),
    };

    const items: Phaser.GameObjects.GameObject[] = [card, title, this.tabs.all, this.tabs.today];
    for (let i = 0; i < ONLINE.boardSize; i++) {
      const row = this.makeRow(ROW.top + i * ROW.step);
      this.rows.push(row);
      items.push(row.bg, row.rank, row.name, row.score);
    }
    this.gapDots = this.add.text(0, ROW.top + ONLINE.boardSize * ROW.step - 18, '. . .', bodyText(28, 0x8f95a1)).setOrigin(0.5);
    this.youRow = this.makeRow(ROW.top + ONLINE.boardSize * ROW.step + 22);
    items.push(this.gapDots, this.youRow.bg, this.youRow.rank, this.youRow.name, this.youRow.score);
    this.status = this.add
      .text(0, 0, '', { ...bodyText(30), wordWrap: { width: PANEL.w - 80 } })
      .setOrigin(0.5);
    items.push(this.status);

    const close = new Button(
      this,
      0,
      PANEL.bottom - 62,
      t('close'),
      { width: 240, height: 76, fontSize: 34, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.text },
      () => this.close(),
    );
    items.push(close);
    this.panel = this.add.container(0, 0, items);

    this.input.keyboard?.on('keydown-ESC', this.close, this);
    this.input.keyboard?.on('keydown-LEFT', this.selectAll, this);
    this.input.keyboard?.on('keydown-RIGHT', this.selectToday, this);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.loadId++;
      this.rows = [];
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.input.keyboard?.off('keydown-ESC', this.close, this);
      this.input.keyboard?.off('keydown-LEFT', this.selectAll, this);
      this.input.keyboard?.off('keydown-RIGHT', this.selectToday, this);
    });
    this.select(this.board);
  }

  private makeRow(y: number): Row {
    const bg = this.add.graphics().setPosition(0, y);
    const rank = this.add.text(-196, y, '', displayText(30, ART.white)).setOrigin(1, 0.5);
    const name = this.add.text(-176, y, '', bodyText(30)).setOrigin(0, 0.5);
    const score = this.add.text(PANEL.w / 2 - 36, y, '', bodyText(30)).setOrigin(1, 0.5);
    return { bg, rank, name, score };
  }

  private selectAll(): void {
    this.select('all');
  }

  private selectToday(): void {
    this.select('today');
  }

  private select(board: Board): void {
    this.board = board;
    for (const key of ['all', 'today'] as const) {
      if (key === board) this.tabs[key].setColors(PALETTE.cta, ART.ctaShade);
      else this.tabs[key].setColors(0xb7bcc6, 0x8f95a1);
    }
    void this.fetchBoard(board);
  }

  private async fetchBoard(board: Board): Promise<void> {
    const id = ++this.loadId;
    const date = this.opts.date;
    this.showRows([], null);
    this.status.setText(t('loading')).setPosition(0, 0).setVisible(true);
    // Post this player's best first, so it is on the board they are about to see.
    await leaderboard.sync();
    const top = await leaderboard.top(board, date, ONLINE.boardSize);
    if (id !== this.loadId) return;
    if (!top) {
      this.status.setText(t('offline'));
      return;
    }
    this.status.setText(top.length === 0 ? t('boardEmpty') : '').setVisible(top.length === 0);
    const uid = leaderboard.uid;
    let you: { rank: number; entry: Entry } | null = null;
    if (uid && !top.some((e) => e.uid === uid)) {
      const synced = save.synced;
      const score =
        board === 'all'
          ? Math.max(save.best, synced.best)
          : Math.max(save.todayBest(date), synced.daily.date === date ? synced.daily.best : 0);
      const rank = score > 0 ? await leaderboard.rank(board, date, score) : null;
      if (id !== this.loadId) return;
      if (rank) you = { rank, entry: { uid, name: save.name ?? t('you'), score } };
    }
    this.showRows(top, you);
  }

  private showRows(top: Entry[], you: { rank: number; entry: Entry } | null): void {
    const uid = leaderboard.uid;
    this.rows.forEach((row, i) => {
      const e = top[i];
      this.fillRow(row, e ? i + 1 : 0, e ?? null, !!e && e.uid === uid);
    });
    this.gapDots.setVisible(!!you);
    this.fillRow(this.youRow, you?.rank ?? 0, you?.entry ?? null, true);
  }

  private fillRow(row: Row, rank: number, entry: Entry | null, mine: boolean): void {
    const visible = !!entry;
    for (const part of [row.bg, row.rank, row.name, row.score]) part.setVisible(visible);
    if (!entry) return;
    row.rank.setText(`${rank}`).setColor(hex(rank === 1 ? PALETTE.courier : rank <= 3 ? PALETTE.cta : ART.white));
    row.name.setText(mine ? `${entry.name} (${t('you')})` : entry.name);
    row.score.setText(`${entry.score} m`);
    // Long names shrink to stay clear of the score.
    row.name.setScale(Math.min(1, (PANEL.w / 2 - 36 - row.score.width - 20 + 176) / row.name.width));
    row.bg.clear();
    if (mine) {
      row.bg.fillStyle(PALETTE.courier, 0.55);
      row.bg.fillRoundedRect(-PANEL.w / 2 + 24, -ROW.h / 2, PANEL.w - 48, ROW.h, 18);
    } else if (rank % 2 === 1) {
      row.bg.fillStyle(PALETTE.sky, 0.25);
      row.bg.fillRoundedRect(-PANEL.w / 2 + 24, -ROW.h / 2, PANEL.w - 48, ROW.h, 18);
    }
  }

  private close(): void {
    this.scene.resume(this.opts.from);
    this.scene.stop();
  }

  private layout(): void {
    const { w, h } = applyView(this);
    this.backdrop.setSize(w, h);
    const fit = Math.min(1.2, (w - 40) / (PANEL.w + 20), (h - 40) / (PANEL.bottom - PANEL.top + 30));
    this.panel.setPosition(w / 2, h / 2 + 6).setScale(fit);
  }
}
