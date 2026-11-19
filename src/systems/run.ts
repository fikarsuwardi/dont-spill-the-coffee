/** Shared run types, used by the Game scene, obstacles and the Game Over screen. */

export type EndReason = 'spilled' | 'dropped';

/** A normal run, or today's daily challenge (fixed route). */
export type RunMode = 'normal' | 'daily';

export interface RunConfig {
  mode: RunMode;
}

export interface RunResult {
  /** The score: meters run plus bonus meters. */
  distance: number;
  reason: EndReason;
  /** Meters actually run. */
  meters: number;
  perfects: number;
  steadies: number;
  closes: number;
  bestCombo: number;
  mode: RunMode;
  /** Local date of the daily route (YYYY-MM-DD). */
  date: string;
  /** Best before this run (normal best, or today's daily best). */
  previousBest: number;
  isNewBest: boolean;
}

/** Balance bonuses (GAME_DESIGN section 8). */
export type AwardKind = 'perfect' | 'steady' | 'close';
