import { describe, expect, it } from 'vitest';
import { hashString, int, mulberry32 } from './random';

describe('seeded random', () => {
  it('gives the same sequence for the same seed', () => {
    const a = mulberry32(hashString('dstc-daily-2026-11-19'));
    const b = mulberry32(hashString('dstc-daily-2026-11-19'));
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('gives different sequences for different days', () => {
    const a = mulberry32(hashString('dstc-daily-2026-11-19'));
    const b = mulberry32(hashString('dstc-daily-2026-11-20'));
    const seqA = Array.from({ length: 5 }, a);
    const seqB = Array.from({ length: 5 }, b);
    expect(seqA).not.toEqual(seqB);
  });

  it('stays inside [0, 1)', () => {
    const r = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int() is inclusive on both ends', () => {
    const r = mulberry32(7);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(int(r, 1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });
});
