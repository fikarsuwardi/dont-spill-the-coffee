import type { Board } from '../online/firestoreRest';

/**
 * The device's local date as YYYY-MM-DD: the TODAY board of the top scorers follows the player's
 * own day (since 1.5.0 it holds normal runs; the daily challenge it came from was removed).
 */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Which board Game Over ranks a run on: a new all-time best on ALL TIME, any other run on TODAY. */
export function resultBoard(isNewBest: boolean): Board {
  return isNewBest ? 'all' : 'today';
}
