/**
 * Small deterministic random helpers for the placeholder art and the obstacle route: the same
 * seed must always give the same sequence.
 */

/** Returns a mulberry32 generator: each call gives a float in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Float in [min, max). */
export function range(rng: () => number, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** Integer in [min, max] inclusive. */
export function int(rng: () => number, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1));
}
