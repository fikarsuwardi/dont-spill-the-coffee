import type { ZoneTarget } from './obstacleCatalog';

/**
 * Contact detection on the distance axis. In a side view everything that matters happens along
 * the road, so 1D intervals in meters are exact and frame-rate independent.
 */

export interface Interval {
  from: number;
  to: number;
}

/** Milo's hit zones, in meters relative to his feet. The cup is held out in front of him. */
export const MILO_ZONES: Record<ZoneTarget, Interval> = {
  body: { from: -0.3, to: 0.3 },
  cup: { from: 1.1, to: 2.1 },
};

export type ContactPhase = 'enter' | 'stay' | 'exit';

export function overlaps(a: Interval, b: Interval): boolean {
  return a.from <= b.to && b.from <= a.to;
}

/**
 * Advances one zone by one frame. Milo's zone is swept from the previous to the current distance,
 * so a long frame cannot tunnel through a short obstacle: it reports `enter` then `exit`.
 *
 * @param wasTouching whether the zone was touching at the end of the previous frame
 * @param zone obstacle zone in world meters
 * @param milo Milo zone relative to his feet
 * @param prevM Milo's distance at the previous frame
 * @param nowM Milo's distance now (never less than prevM)
 */
export function stepContact(
  wasTouching: boolean,
  zone: Interval,
  milo: Interval,
  prevM: number,
  nowM: number,
): { phases: ContactPhase[]; touching: boolean } {
  const now: Interval = { from: nowM + milo.from, to: nowM + milo.to };
  const swept: Interval = { from: Math.min(prevM, nowM) + milo.from, to: nowM + milo.to };
  const touching = overlaps(zone, now);
  const phases: ContactPhase[] = [];

  if (!wasTouching && overlaps(zone, swept)) phases.push('enter');
  if (touching) {
    if (wasTouching) phases.push('stay');
  } else if (phases.length > 0 || wasTouching) {
    phases.push('exit');
  }
  return { phases, touching };
}
