import { TUNING } from '../config';
import { speedAt } from './speedCurve';

/**
 * Difficulty in waves, not a straight ramp (GAME_DESIGN section 7). One cycle is about 40 s:
 * easy, moderate, a short recovery, then hard. Phases are laid out along the distance axis (each
 * phase lasts its seconds at the speed of that stretch), so a seeded route is identical everywhere.
 */

export type WavePhase = 'easy' | 'moderate' | 'recovery' | 'hard';

export interface PhaseDef {
  phase: WavePhase;
  seconds: number;
  /** Seconds between obstacles, or null for no obstacles (recovery). */
  gap: readonly [number, number] | null;
  speedMul: number;
  /** Chance that the next obstacle follows quickly (a pair or a chain). */
  pairChance: number;
}

export const WAVE_CYCLE: readonly PhaseDef[] = [
  { phase: 'easy', seconds: 10, gap: [3.5, 4.5], speedMul: 1, pairChance: 0 },
  { phase: 'moderate', seconds: 10, gap: [2.5, 3.5], speedMul: 1, pairChance: 0.25 },
  { phase: 'recovery', seconds: 5, gap: null, speedMul: 0.95, pairChance: 0 },
  { phase: 'hard', seconds: 15, gap: [2.0, 3.0], speedMul: 1.15, pairChance: 0.4 },
];

/** Gap for the second obstacle of a pair, seconds. */
export const PAIR_GAP: readonly [number, number] = [1.3, 1.8];
/** Each finished cycle shrinks gaps by this much, down to the floor. */
const GAP_SHRINK_PER_CYCLE = 0.08;
const GAP_FLOOR = 0.6;
/** Speed changes blend over this many meters at phase boundaries. */
const BLEND_M = 15;

export interface WaveSegment {
  def: PhaseDef;
  cycle: number;
  fromM: number;
  toM: number;
}

export class WaveSchedule {
  private readonly segs: WaveSegment[] = [];

  /** The phase at a distance. */
  at(distanceM: number): WaveSegment {
    this.extendTo(distanceM);
    for (let i = this.segs.length - 1; i >= 0; i--) {
      if (this.segs[i].fromM <= distanceM) return this.segs[i];
    }
    return this.segs[0];
  }

  /** Gap multiplier for later cycles (intensity). */
  gapScale(distanceM: number): number {
    return Math.max(GAP_FLOOR, 1 - GAP_SHRINK_PER_CYCLE * this.at(distanceM).cycle);
  }

  /** Speed multiplier with smooth changes at phase boundaries. */
  speedMulAt(distanceM: number): number {
    const seg = this.at(distanceM);
    const index = this.segs.indexOf(seg);
    const prev = index > 0 ? this.segs[index - 1].def.speedMul : seg.def.speedMul;
    const t = Math.min(1, Math.max(0, (distanceM - seg.fromM) / BLEND_M));
    const s = t * t * (3 - 2 * t);
    return prev + (seg.def.speedMul - prev) * s;
  }

  private extendTo(distanceM: number): void {
    while (this.segs.length === 0 || this.segs[this.segs.length - 1].toM <= distanceM) {
      const n = this.segs.length;
      const fromM = n === 0 ? 0 : this.segs[n - 1].toM;
      const def = WAVE_CYCLE[n % WAVE_CYCLE.length];
      const speed = speedAt(fromM) * def.speedMul;
      this.segs.push({ def, cycle: Math.floor(n / WAVE_CYCLE.length), fromM, toM: fromM + def.seconds * speed });
    }
  }
}

/** The run speed at a distance: the base curve times the wave, capped. */
export function runSpeedAt(distanceM: number, waves: WaveSchedule): number {
  return Math.min(TUNING.speedMax, speedAt(distanceM) * waves.speedMulAt(distanceM));
}
