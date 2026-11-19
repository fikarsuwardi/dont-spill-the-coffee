/**
 * Everything the game remembers, in LocalStorage under the `dstc:` prefix. Every access is wrapped
 * in try/catch: private browsing, blocked storage or a full quota must never break the game, it
 * just forgets.
 */

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Settings {
  sound: boolean;
  music: boolean;
}

const PREFIX = 'dstc:';
const DEFAULT_SETTINGS: Settings = { sound: true, music: true };

function browserStore(): KeyValueStore | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function cleanScore(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export class SaveData {
  constructor(private readonly store: KeyValueStore | null = browserStore()) {}

  /** Best score of normal runs. */
  get best(): number {
    return cleanScore(this.read('best', 0));
  }

  /** Records a finished normal run. Returns true if it is a new best. */
  submitBest(score: number): boolean {
    if (score <= this.best) return false;
    this.write('best', Math.floor(score));
    return true;
  }

  /** Best score of today's daily challenge (0 if not played today). */
  dailyBest(date: string): number {
    const daily = this.read<{ date?: unknown; best?: unknown }>('daily', {});
    return daily.date === date ? cleanScore(daily.best) : 0;
  }

  /** Records a finished daily run. Returns true if it beats today's daily best. */
  submitDaily(date: string, score: number): boolean {
    if (score <= this.dailyBest(date)) return false;
    this.write('daily', { date, best: Math.floor(score) });
    return true;
  }

  resetBests(): void {
    this.remove('best');
    this.remove('daily');
  }

  get settings(): Settings {
    const raw = this.read<Partial<Settings>>('settings', {});
    return {
      sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_SETTINGS.sound,
      music: typeof raw.music === 'boolean' ? raw.music : DEFAULT_SETTINGS.music,
    };
  }

  set settings(value: Settings) {
    this.write('settings', value);
  }

  /** True once the player has finished at least one run (unlocks the pause button). */
  get playedOnce(): boolean {
    return this.read<unknown>('playedOnce', false) === true;
  }

  markPlayed(): void {
    this.write('playedOnce', true);
  }

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = this.store?.getItem(PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      const value = JSON.parse(raw) as T | null;
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.store?.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: the game keeps working, it just forgets.
    }
  }

  private remove(key: string): void {
    try {
      this.store?.removeItem(PREFIX + key);
    } catch {
      // Ignore, see write().
    }
  }
}

/** The save data for the whole game. */
export const save = new SaveData();
