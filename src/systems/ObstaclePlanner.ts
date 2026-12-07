import { TUNING } from '../config';
import { range } from '../utils/random';
import { envAt } from './environments';
import { OBSTACLES, OBSTACLE_TYPES, type ObstacleType } from './obstacleCatalog';
import { PAIR_GAP, WAVE_CYCLE, WaveSchedule, runSpeedAt, type WaveSegment } from './waves';

export interface PlannedObstacle {
  type: ObstacleType;
  /** World distance where the obstacle starts, meters. */
  atM: number;
  /** 0-based order in the run. */
  index: number;
}

export interface PlannerOptions {
  firstAtM: number;
  majorExtraGapS: number;
  /** Chance of a coffee refill in a recovery phase: first cycle, later cycles. */
  refillChance: readonly [number, number];
  /** Debug: spawn only this type (still introduced at its normal spacing). */
  onlyType: ObstacleType | null;
}

const DEFAULTS: PlannerOptions = {
  firstAtM: TUNING.firstObstacleM,
  majorExtraGapS: TUNING.majorExtraGapS,
  refillChance: [0.5, 0.7],
  onlyType: null,
};

/**
 * Plans the obstacle route ahead of Milo, purely from distance and a seeded random source, so the
 * same seed always gives the same route (the tests and balance simulations rely on this).
 *
 * Rules: each type is introduced once as soon as it unlocks; afterwards types are picked by
 * weight times the current environment's focus, never three times in a row. Gaps follow the
 * wave phase (GAME_DESIGN section 7): moderate and hard phases sometimes send a quick pair,
 * recovery phases have no obstacles and sometimes a coffee refill.
 */
export class ObstaclePlanner {
  readonly waves = new WaveSchedule();
  private readonly opts: PlannerOptions;
  private cursorM: number;
  private count = 0;
  private readonly introduced = new Set<ObstacleType>();
  private readonly history: ObstacleType[] = [];
  private readonly refillCycles = new Set<number>();

  constructor(
    private readonly rng: () => number,
    options: Partial<PlannerOptions> = {},
  ) {
    this.opts = { ...DEFAULTS, ...options };
    this.cursorM = this.opts.firstAtM;
  }

  /** Plans every obstacle that starts before `untilM` and has not been returned yet. */
  planUntil(untilM: number): PlannedObstacle[] {
    const out: PlannedObstacle[] = [];
    while (this.cursorM < untilM) {
      const seg = this.waves.at(this.cursorM);
      if (!seg.def.gap) {
        this.maybeRefill(seg, out);
        this.cursorM = seg.toM + 0.01;
        continue;
      }
      if (this.opts.onlyType === 'refill') {
        this.cursorM = seg.toM + 0.01;
        continue;
      }
      const type = this.pick(this.cursorM);
      out.push({ type, atM: this.cursorM, index: this.count++ });
      this.advance(type);
    }
    return out;
  }

  private maybeRefill(seg: WaveSegment, out: PlannedObstacle[]): void {
    if (this.refillCycles.has(seg.cycle)) return;
    this.refillCycles.add(seg.cycle);
    const only = this.opts.onlyType;
    if (only && only !== 'refill') return;
    const chance = only === 'refill' ? 1 : this.opts.refillChance[seg.cycle === 0 ? 0 : 1];
    if (this.rng() >= chance) return;
    const length = OBSTACLES.refill.lengthM;
    const atM = Math.max(this.cursorM, (seg.fromM + seg.toM) / 2 - length / 2);
    out.push({ type: 'refill', atM, index: this.count++ });
  }

  private pick(atM: number): ObstacleType {
    if (this.opts.onlyType) return this.opts.onlyType;

    const unlocked = OBSTACLE_TYPES.filter((t) => OBSTACLES[t].unlockM <= atM);
    const fresh = unlocked.find((t) => !this.introduced.has(t));
    if (fresh) return fresh;

    const focus = envAt(atM).env.focus;
    const [a, b] = this.history.slice(-2);
    const banned = a !== undefined && a === b ? a : null;
    const candidates = unlocked.filter((t) => t !== banned);
    const weight = (t: ObstacleType) => OBSTACLES[t].weight * (focus[t] ?? 1);
    const total = candidates.reduce((sum, t) => sum + weight(t), 0);
    let roll = this.rng() * total;
    for (const t of candidates) {
      roll -= weight(t);
      if (roll < 0) return t;
    }
    return candidates[candidates.length - 1];
  }

  private advance(type: ObstacleType): void {
    this.introduced.add(type);
    this.history.push(type);
    if (this.history.length > 4) this.history.shift();

    const spec = OBSTACLES[type];
    const endM = this.cursorM + spec.lengthM;
    const seg = this.waves.at(endM);
    const gap = seg.def.gap ?? WAVE_CYCLE[0].gap!;
    // A quick follow-up (pair) never comes right after a major obstacle.
    const pair = this.rng() < seg.def.pairChance && !spec.major;
    const [minS, maxS] = pair ? PAIR_GAP : gap;
    const scale = pair ? 1 : this.waves.gapScale(endM);
    const gapS = range(this.rng, minS, maxS) * scale + (spec.major ? this.opts.majorExtraGapS : 0);
    this.cursorM = endM + gapS * runSpeedAt(endM, this.waves);
  }
}
