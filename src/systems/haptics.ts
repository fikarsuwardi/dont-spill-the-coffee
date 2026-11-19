/**
 * Short vibrations on supported phones (mostly Android). iOS Safari has no Vibration API and
 * simply ignores this. Never throws.
 */
export function haptic(pattern: number | readonly number[]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // Some browsers throw when vibration is blocked by policy. Feedback is optional.
  }
}

export const HAPTIC = {
  tick: 12,
  hit: 40,
  drop: [80, 40, 80],
  gameOver: [60, 40, 120],
} as const;
