import { describe, expect, it } from 'vitest';
import { COMBO } from '../config';
import { Combo } from './combo';

describe('Combo', () => {
  it('starts at x1', () => {
    expect(new Combo().multiplier).toBe(1);
  });

  it('reaches x2 after 5 clean obstacles and applies it from the 6th', () => {
    const c = new Combo();
    const applied: number[] = [];
    let leveledAt = -1;
    for (let i = 0; i < 6; i++) {
      const r = c.award();
      applied.push(r.applied);
      if (r.leveledUp) leveledAt = i;
    }
    expect(leveledAt).toBe(4);
    expect(applied).toEqual([1, 1, 1, 1, 1, 2]);
    expect(c.multiplier).toBe(2);
  });

  it('caps at the max multiplier', () => {
    const c = new Combo();
    for (let i = 0; i < 200; i++) c.award();
    expect(c.multiplier).toBe(COMBO.maxMultiplier);
    expect(c.bestMultiplier).toBe(COMBO.maxMultiplier);
  });

  it('breaks on an impact', () => {
    const c = new Combo();
    for (let i = 0; i < 7; i++) c.award();
    expect(c.hit()).toBe(true);
    expect(c.multiplier).toBe(1);
    expect(c.bestMultiplier).toBe(2);
  });

  it('tolerates a little slow spill but breaks past the limit', () => {
    const c = new Combo();
    for (let i = 0; i < 5; i++) c.award();
    expect(c.spill(COMBO.spillLimitPct * 0.6)).toBe(false);
    expect(c.multiplier).toBe(2);
    expect(c.spill(COMBO.spillLimitPct * 0.6)).toBe(true);
    expect(c.multiplier).toBe(1);
  });

  it('forgives earlier spill after each clean obstacle', () => {
    const c = new Combo();
    for (let i = 0; i < 20; i++) {
      c.spill(COMBO.spillLimitPct * 0.8);
      c.award();
    }
    expect(c.count).toBe(20);
  });

  it('reports no break when there was no combo to lose', () => {
    expect(new Combo().hit()).toBe(false);
  });
});
