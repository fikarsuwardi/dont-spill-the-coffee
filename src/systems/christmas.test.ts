import { describe, expect, it } from 'vitest';
import { christmasSeason, isChristmasSeason, seasonOverride } from './christmas';
import { SaveData, type KeyValueStore } from './saveData';

class MemoryStore implements KeyValueStore {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/** Local date (month is 1 based here), at noon so no time zone edge can move the day. */
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('Christmas season', () => {
  it('runs from 1 December to 6 January by the local date', () => {
    expect(isChristmasSeason(day(2026, 11, 30, 23))).toBe(false);
    expect(isChristmasSeason(day(2026, 12, 1, 0))).toBe(true);
    expect(isChristmasSeason(day(2026, 12, 14))).toBe(true);
    expect(isChristmasSeason(day(2026, 12, 25))).toBe(true);
    expect(isChristmasSeason(day(2026, 12, 31, 23))).toBe(true);
    expect(isChristmasSeason(day(2027, 1, 1))).toBe(true);
    expect(isChristmasSeason(day(2027, 1, 6, 23))).toBe(true);
    expect(isChristmasSeason(day(2027, 1, 7, 0))).toBe(false);
    expect(isChristmasSeason(day(2027, 7, 15))).toBe(false);
  });

  it('can be forced on or off with ?xmas=1 and ?xmas=0 (testing)', () => {
    expect(seasonOverride('?xmas=1')).toBe(true);
    expect(seasonOverride('?debug=1&xmas=0')).toBe(false);
    expect(seasonOverride('')).toBeNull();
    expect(seasonOverride('?xmas=yes')).toBeNull();
    expect(christmasSeason(day(2027, 7, 15), '?xmas=1')).toBe(true);
    expect(christmasSeason(day(2026, 12, 14), '?xmas=0')).toBe(false);
    expect(christmasSeason(day(2026, 12, 14), '')).toBe(true);
    expect(christmasSeason(day(2027, 3, 1), '?offline=1')).toBe(false);
  });
});

describe('Christmas setting', () => {
  it('is on for players who never touched it, including 1.6 saves', () => {
    const store = new MemoryStore();
    // A save written by 1.6.0: no `dstc:xmas` key.
    store.data.set('dstc:settings', JSON.stringify({ sound: false, music: true }));
    store.data.set('dstc:best', '812');
    store.data.set('dstc:name', '"Milo"');
    const s = new SaveData(store);
    expect(s.christmas).toBe(true);
    expect(s.settings).toEqual({ sound: false, music: true });
    expect(s.best).toBe(812);
    expect(s.name).toBe('Milo');
  });

  it('remembers off and on without touching anything else', () => {
    const store = new MemoryStore();
    store.data.set('dstc:settings', JSON.stringify({ sound: true, music: false }));
    const before = new Map(store.data);
    const a = new SaveData(store);
    a.christmas = false;
    expect(new SaveData(store).christmas).toBe(false);
    a.christmas = true;
    expect(new SaveData(store).christmas).toBe(true);
    // The only key it ever writes is its own.
    for (const [key, value] of before) expect(store.data.get(key)).toBe(value);
    expect([...store.data.keys()].filter((k) => !before.has(k))).toEqual(['dstc:xmas']);
  });

  it('treats a damaged value as on and survives blocked storage', () => {
    const store = new MemoryStore();
    store.data.set('dstc:xmas', '"oops"');
    expect(new SaveData(store).christmas).toBe(true);
    const blocked = new SaveData(null);
    blocked.christmas = false;
    expect(blocked.christmas).toBe(true);
  });

  it('is not cleared by RESET BEST', () => {
    const s = new SaveData(new MemoryStore());
    s.christmas = false;
    s.submitBest(300);
    s.resetBests();
    expect(s.christmas).toBe(false);
  });
});
