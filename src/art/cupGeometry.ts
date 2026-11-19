/**
 * Shared cup geometry so the cup texture and the live coffee drawing always line up.
 * Coordinates are cup-local: origin at the bottom center of the cup, y grows downward
 * (so the top of the cup is at y = -height).
 */
export const CUP = {
  height: 100,
  topHalfWidth: 42,
  bottomHalfWidth: 30,
  /** Visible white wall thickness between the outline and the coffee. */
  wall: 9,
} as const;

/** Outer half width of the cup at a height measured up from the bottom. */
export function cupHalfWidthAt(heightFromBottom: number): number {
  const t = Math.min(Math.max(heightFromBottom / CUP.height, 0), 1);
  return CUP.bottomHalfWidth + (CUP.topHalfWidth - CUP.bottomHalfWidth) * t;
}

/** Inner half width (where the coffee can be) at a height above the cup bottom. */
export function innerHalfWidthAt(heightFromBottom: number): number {
  return cupHalfWidthAt(heightFromBottom) - CUP.wall;
}
