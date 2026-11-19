/**
 * Pure input logic for the two-sided balance control, with no Phaser dependency.
 *
 * Every input source (a touch, the mouse, a key) is tracked by id. The most recently pressed
 * source that is still held decides the direction. Releasing it falls back to the previous one.
 */

export type Side = -1 | 1;
export type Direction = -1 | 0 | 1;

export class DirectionStack {
  private entries: Array<{ id: string; side: Side }> = [];

  /** Presses (or re-presses) a source. Re-pressing moves it to the top. */
  press(id: string, side: Side): void {
    this.entries = this.entries.filter((e) => e.id !== id);
    this.entries.push({ id, side });
  }

  /** Changes the side of a held source without changing its priority (finger slid across). */
  move(id: string, side: Side): void {
    const entry = this.entries.find((e) => e.id === id);
    if (entry) entry.side = side;
  }

  release(id: string): void {
    this.entries = this.entries.filter((e) => e.id !== id);
  }

  clear(): void {
    this.entries = [];
  }

  isHeld(id: string): boolean {
    return this.entries.some((e) => e.id === id);
  }

  get direction(): Direction {
    const top = this.entries[this.entries.length - 1];
    return top ? top.side : 0;
  }
}

/** Left half of the screen is -1, right half is +1. The exact middle counts as right. */
export function sideFromX(x: number, width: number): Side {
  return x < width / 2 ? -1 : 1;
}
