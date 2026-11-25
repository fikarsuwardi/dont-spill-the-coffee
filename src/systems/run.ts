/** Shared run types, used by the Game scene, obstacles and the Game Over screen. */

import type { Side } from './DirectionStack';
import type { TaughtKind } from './saveData';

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
  /** What most likely ended the run, for the Game Over tip. */
  cause: TipCause;
}

/** Game Over tip topics: an obstacle the player handled wrong, or plain spilling. */
export type TipCause = 'carDoor' | 'manhole' | 'dog' | 'bird' | 'spill';

/** Obstacles that report a wrong move (GameScene explains it and remembers it for the tip). */
export type MistakeKind = Exclude<TipCause, 'spill'>;

/** One obstacle asking for a press: which side, and how soon (game seconds, 0 or less = now). */
export interface CoachRequest {
  kind: TaughtKind;
  side: Side;
  lead: number;
  /** Screen x of the obstacle, so the callout can point at it. */
  x: number;
}

/** Balance bonuses (GAME_DESIGN section 8). */
export type AwardKind = 'perfect' | 'steady' | 'close';
