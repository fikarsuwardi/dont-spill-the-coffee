import { describe, expect, it } from 'vitest';
import { DirectionStack, sideFromX } from './DirectionStack';

describe('DirectionStack', () => {
  it('is neutral with no input', () => {
    expect(new DirectionStack().direction).toBe(0);
  });

  it('follows a single held source', () => {
    const s = new DirectionStack();
    s.press('touch1', -1);
    expect(s.direction).toBe(-1);
    s.release('touch1');
    expect(s.direction).toBe(0);
  });

  it('lets the most recent press win, then falls back when it is released', () => {
    const s = new DirectionStack();
    s.press('touch1', -1);
    s.press('touch2', 1);
    expect(s.direction).toBe(1);
    s.release('touch2');
    expect(s.direction).toBe(-1);
  });

  it('mixes keyboard and touch sources', () => {
    const s = new DirectionStack();
    s.press('key:ArrowRight', 1);
    s.press('touch1', -1);
    expect(s.direction).toBe(-1);
    s.release('touch1');
    expect(s.direction).toBe(1);
  });

  it('moves a held finger to the other side without changing priority', () => {
    const s = new DirectionStack();
    s.press('touch1', -1);
    s.press('touch2', -1);
    s.move('touch1', 1);
    // touch2 is still the most recent press, so it still decides.
    expect(s.direction).toBe(-1);
    s.release('touch2');
    expect(s.direction).toBe(1);
  });

  it('ignores moves and releases of unknown sources', () => {
    const s = new DirectionStack();
    s.move('ghost', 1);
    s.release('ghost');
    expect(s.direction).toBe(0);
    expect(s.isHeld('ghost')).toBe(false);
  });

  it('re-pressing a source moves it to the top', () => {
    const s = new DirectionStack();
    s.press('a', -1);
    s.press('b', 1);
    s.press('a', -1);
    expect(s.direction).toBe(-1);
  });

  it('clear releases everything', () => {
    const s = new DirectionStack();
    s.press('a', -1);
    s.press('b', 1);
    s.clear();
    expect(s.direction).toBe(0);
  });
});

describe('sideFromX', () => {
  it('splits the screen in half', () => {
    expect(sideFromX(0, 720)).toBe(-1);
    expect(sideFromX(359, 720)).toBe(-1);
    expect(sideFromX(360, 720)).toBe(1);
    expect(sideFromX(719, 720)).toBe(1);
  });
});
