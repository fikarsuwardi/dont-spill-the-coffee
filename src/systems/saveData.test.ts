import { describe, expect, it } from 'vitest';
import { dailySeed, localDateKey } from './daily';
import { SaveData, type KeyValueStore } from './saveData';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('SaveData', () => {
  it('starts empty with default settings', () => {
    const s = new SaveData(memoryStore());
    expect(s.best).toBe(0);
    expect(s.playedOnce).toBe(false);
    expect(s.settings).toEqual({ sound: true, music: true });
  });

  it('keeps only better scores', () => {
    const s = new SaveData(memoryStore());
    expect(s.submitBest(120)).toBe(true);
    expect(s.submitBest(80)).toBe(false);
    expect(s.submitBest(120)).toBe(false);
    expect(s.submitBest(130.7)).toBe(true);
    expect(s.best).toBe(130);
  });

  it('keeps the daily best per date', () => {
    const s = new SaveData(memoryStore());
    expect(s.submitDaily('2026-11-19', 300)).toBe(true);
    expect(s.dailyBest('2026-11-19')).toBe(300);
    expect(s.dailyBest('2026-11-20')).toBe(0);
    expect(s.submitDaily('2026-11-20', 10)).toBe(true);
    expect(s.dailyBest('2026-11-19')).toBe(0);
  });

  it('persists settings and the played flag', () => {
    const store = memoryStore();
    const a = new SaveData(store);
    a.settings = { sound: false, music: true };
    a.markPlayed();
    const b = new SaveData(store);
    expect(b.settings).toEqual({ sound: false, music: true });
    expect(b.playedOnce).toBe(true);
  });

  it('resets bests but keeps settings', () => {
    const s = new SaveData(memoryStore());
    s.submitBest(500);
    s.submitDaily('2026-11-19', 200);
    s.settings = { sound: false, music: false };
    s.resetBests();
    expect(s.best).toBe(0);
    expect(s.dailyBest('2026-11-19')).toBe(0);
    expect(s.settings.sound).toBe(false);
  });

  it('survives garbage and blocked storage', () => {
    const store = memoryStore();
    store.data.set('dstc:best', '{not json');
    store.data.set('dstc:settings', '"oops"');
    const s = new SaveData(store);
    expect(s.best).toBe(0);
    expect(s.settings).toEqual({ sound: true, music: true });

    const throwing: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const t = new SaveData(throwing);
    expect(() => t.submitBest(10)).not.toThrow();
    expect(t.best).toBe(0);
    expect(new SaveData(null).best).toBe(0);
  });

  it('rejects negative or non-number scores', () => {
    const store = memoryStore();
    store.data.set('dstc:best', '-5');
    expect(new SaveData(store).best).toBe(0);
    store.data.set('dstc:best', '"999"');
    expect(new SaveData(store).best).toBe(0);
  });
});

describe('daily', () => {
  it('formats the local date', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 10, 19, 23, 59))).toBe('2026-11-19');
  });

  it('gives one stable seed per day', () => {
    expect(dailySeed('2026-11-19')).toBe(dailySeed('2026-11-19'));
    expect(dailySeed('2026-11-19')).not.toBe(dailySeed('2026-11-20'));
  });
});

describe('share text', async () => {
  const { shareText } = await import('./share');
  it('uses the approved line and the link', () => {
    expect(shareText({ distance: 412, mode: 'normal', date: '2026-11-19' }, 'https://example.pages.dev/')).toBe(
      'I delivered 412 m without spilling my coffee. Can you beat me? https://example.pages.dev/',
    );
  });
  it('names the daily challenge', () => {
    expect(shareText({ distance: 88, mode: 'daily', date: '2026-11-19' }, '')).toBe(
      'Daily Challenge 2026-11-19: I delivered 88 m without spilling my coffee. Can you beat me?',
    );
  });
});
