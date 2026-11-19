import { hashString } from '../utils/random';

/** The device's local date as YYYY-MM-DD (approved: the daily route follows the player's day). */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Seed for the daily route: same date, same route, on every device. */
export function dailySeed(dateKey: string): number {
  return hashString(`dstc-daily-${dateKey}`);
}
