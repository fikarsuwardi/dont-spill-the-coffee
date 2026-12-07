import { describe, expect, it } from 'vitest';
import { localDateKey, resultBoard } from './today';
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

  it('keeps today\'s best of normal runs per date', () => {
    const s = new SaveData(memoryStore());
    expect(s.submitToday('2026-11-19', 300)).toBe(true);
    expect(s.submitToday('2026-11-19', 200)).toBe(false);
    expect(s.todayBest('2026-11-19')).toBe(300);
    expect(s.todayBest('2026-11-20')).toBe(0);
    expect(s.submitToday('2026-11-20', 10)).toBe(true);
    expect(s.todayBest('2026-11-19')).toBe(0);
  });

  it('loads a save from the old daily challenge without trouble', () => {
    const store = memoryStore();
    store.data.set('dstc:best', '640');
    store.data.set('dstc:daily', '{"date":"2026-12-02","best":775}');
    store.data.set('dstc:name', '"Player99"');
    store.data.set('dstc:synced', '{"best":640,"daily":{"date":"2026-12-02","best":775}}');
    store.data.set('dstc:auth', '{"uid":"u1","refreshToken":"r","idToken":"i","expiresAt":1}');
    const s = new SaveData(store);
    expect(s.best).toBe(640);
    expect(s.name).toBe('Player99');
    expect(s.auth?.uid).toBe('u1');
    expect(s.todayBest('2026-12-02')).toBe(775);
    expect(s.todayBest('2026-12-07')).toBe(0);
    expect(s.submitToday('2026-12-07', 120)).toBe(true);
    expect(s.synced).toEqual({ best: 640, daily: { date: '2026-12-02', best: 775 } });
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
    s.submitToday('2026-11-19', 200);
    s.settings = { sound: false, music: false };
    s.resetBests();
    expect(s.best).toBe(0);
    expect(s.todayBest('2026-11-19')).toBe(0);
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

describe('today', () => {
  it('formats the local date', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 10, 19, 23, 59))).toBe('2026-11-19');
  });

  it('ranks a new best on ALL TIME and any other run on TODAY', () => {
    expect(resultBoard(true)).toBe('all');
    expect(resultBoard(false)).toBe('today');
  });
});

describe('share text', async () => {
  const { shareText } = await import('./share');
  it('uses the approved line and the link', () => {
    expect(shareText({ distance: 412 }, 'https://example.pages.dev/')).toBe(
      'I delivered 412 m without spilling my coffee. Can you beat me? https://example.pages.dev/',
    );
    expect(shareText({ distance: 88 }, '')).toBe('I delivered 88 m without spilling my coffee. Can you beat me?');
  });
});
