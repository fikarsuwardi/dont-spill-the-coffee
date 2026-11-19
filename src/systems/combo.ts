import { COMBO } from '../config';

/**
 * Combo multiplier (GAME_DESIGN section 8). Every cleanly handled obstacle adds to the streak;
 * every 5 in a row raises the multiplier (x2, x3, ... up to x5). An impact, or spilling more than
 * a little between two clean obstacles, breaks it.
 */
export class Combo {
  private streak = 0;
  private spilled = 0;
  private best = 1;

  get multiplier(): number {
    return Math.min(COMBO.maxMultiplier, 1 + Math.floor(this.streak / COMBO.step));
  }

  get count(): number {
    return this.streak;
  }

  /** Highest multiplier reached so far. */
  get bestMultiplier(): number {
    return this.best;
  }

  /**
   * Registers a clean obstacle. Returns the multiplier to apply to this bonus (the one before the
   * obstacle counted) and whether the multiplier just went up.
   */
  award(): { applied: number; multiplier: number; leveledUp: boolean } {
    const applied = this.multiplier;
    this.streak++;
    this.spilled = 0;
    const multiplier = this.multiplier;
    this.best = Math.max(this.best, multiplier);
    return { applied, multiplier, leveledUp: multiplier > applied };
  }

  /** Slow spill from tilting. Returns true if this broke an active combo. */
  spill(pct: number): boolean {
    this.spilled += pct;
    if (this.spilled <= COMBO.spillLimitPct) return false;
    return this.reset();
  }

  /** Instant loss (dog, bump, ...). Returns true if this broke an active combo. */
  hit(): boolean {
    return this.reset();
  }

  private reset(): boolean {
    const hadCombo = this.streak > 0;
    this.streak = 0;
    this.spilled = 0;
    return hadCombo;
  }
}
