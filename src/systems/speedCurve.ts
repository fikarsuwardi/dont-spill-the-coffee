import { TUNING } from '../config';

/**
 * Base run speed in meters per second, as a function of distance (not time), so a route plays the
 * same on every device. Eases from `speedStart` toward `speedMax` and never exceeds it.
 */
export function speedAt(distanceM: number): number {
  const d = Math.max(0, distanceM);
  const span = TUNING.speedMax - TUNING.speedStart;
  return TUNING.speedStart + span * (1 - Math.exp(-d / TUNING.speedRampM));
}
