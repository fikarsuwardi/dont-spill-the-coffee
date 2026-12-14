/**
 * Everything the game remembers, in LocalStorage under the `dstc:` prefix. Every access is wrapped
 * in try/catch: private browsing, blocked storage or a full quota must never break the game, it
 * just forgets.
 */

import { REVIEW_NAME_MAX, REVIEW_TEXT_MAX, isScore, type SentReview } from '../online/review';
import { isLocationAnswer, type LocationAnswer } from '../online/location';
import { readMilestone } from '../online/players';
import { DEVICE_ID, randomDeviceId } from '../online/visitRecord';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Settings {
  sound: boolean;
  music: boolean;
}

/** Anonymous sign-in for the online top scorer board (see src/online/leaderboard.ts). */
export interface AuthSession {
  uid: string;
  refreshToken: string;
  idToken: string;
  /** Epoch ms when idToken expires. */
  expiresAt: number;
}

/** What the online board already has from this player (so only better scores are sent). */
export interface SyncedScores {
  best: number;
  /** The TODAY board (named `daily` since the daily challenge, so older saves keep working). */
  daily: { date: string; best: number };
}

/** Obstacles with a coaching callout. Counts are clean passes, so the callouts calm down. */
export type TaughtKind = 'dog' | 'bird' | 'carDoor';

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

  /**
   * Best normal run of this local day, for the TODAY board (0 if not played that day). Kept under
   * `daily` (only the last day), the key of the daily challenge removed in 1.5.0, so a best from
   * that mode on the same day still counts: it is already on the same board.
   */
  todayBest(date: string): number {
    const today = this.read<{ date?: unknown; best?: unknown }>('daily', {});
    return today.date === date ? cleanScore(today.best) : 0;
  }

  /** Records a finished run for that day. Returns true if it beats the day's best. */
  submitToday(date: string, score: number): boolean {
    if (score <= this.todayBest(date)) return false;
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

  /**
   * The Christmas theme switch in Settings (since 1.7.0, src/systems/christmas.ts). Kept in its own
   * key, so older saves and the sound settings stay exactly as they were; only an explicit OFF is
   * stored as false, everything else reads as on.
   */
  get christmas(): boolean {
    return this.read<unknown>('xmas', true) !== false;
  }

  set christmas(on: boolean) {
    this.write('xmas', on);
  }

  /** True once the player has finished at least one run (unlocks the pause button). */
  get playedOnce(): boolean {
    return this.read<unknown>('playedOnce', false) === true;
  }

  markPlayed(): void {
    this.write('playedOnce', true);
  }

  /** The name shown on the online board, or null before the player picked one. */
  get name(): string | null {
    const raw = this.read<unknown>('name', null);
    return typeof raw === 'string' && raw.length > 0 ? raw : null;
  }

  set name(value: string | null) {
    if (value) this.write('name', value);
    else this.remove('name');
  }

  /** Random id of this device for the visit log, made once (GAME_DESIGN section 14c). */
  get deviceId(): string {
    const raw = this.read<unknown>('device', null);
    if (typeof raw === 'string' && DEVICE_ID.test(raw)) return raw;
    const id = randomDeviceId();
    this.write('device', id);
    return id;
  }

  /** The last review this player sent (prefills the form, Settings then says EDIT REVIEW). */
  get review(): SentReview | null {
    const raw = this.read<Partial<Record<keyof SentReview, unknown>> | null>('review', null);
    if (!raw || !isScore(raw.score)) return null;
    return {
      score: raw.score,
      text: typeof raw.text === 'string' ? raw.text.slice(0, REVIEW_TEXT_MAX) : '',
      name: typeof raw.name === 'string' ? raw.name.slice(0, REVIEW_NAME_MAX) : '',
      anonymous: raw.anonymous === true,
    };
  }

  set review(value: SentReview | null) {
    if (value) this.write('review', value);
    else this.remove('review');
  }

  /** The answer to the location card (src/ui/LocationCard.ts), or null before one was given. */
  get locationAnswer(): LocationAnswer | null {
    const raw = this.read<unknown>('location', null);
    return isLocationAnswer(raw) ? raw : null;
  }

  set locationAnswer(value: LocationAnswer | null) {
    if (value) this.write('location', value);
    else this.remove('location');
  }

  /** How often the player handled this obstacle the right way (coaching fades after a few). */
  taught(kind: TaughtKind): number {
    const raw = this.read<Record<string, unknown>>('taught', {});
    return cleanScore(raw[kind]);
  }

  markTaught(kind: TaughtKind): void {
    const raw = this.read<Record<string, unknown>>('taught', {});
    this.write('taught', { ...raw, [kind]: this.taught(kind) + 1 });
  }

  get synced(): SyncedScores {
    const raw = this.read<{ best?: unknown; daily?: { date?: unknown; best?: unknown } }>('synced', {});
    const date = typeof raw.daily?.date === 'string' ? raw.daily.date : '';
    return { best: cleanScore(raw.best), daily: { date, best: cleanScore(raw.daily?.best) } };
  }

  set synced(value: SyncedScores) {
    this.write('synced', value);
  }

  get auth(): AuthSession | null {
    const raw = this.read<Partial<AuthSession> | null>('auth', null);
    if (!raw || typeof raw.uid !== 'string' || typeof raw.refreshToken !== 'string') return null;
    return {
      uid: raw.uid,
      refreshToken: raw.refreshToken,
      idToken: typeof raw.idToken === 'string' ? raw.idToken : '',
      expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : 0,
    };
  }

  set auth(value: AuthSession | null) {
    if (value) this.write('auth', value);
    else this.remove('auth');
  }

  /**
   * Last player count milestone shown on Home (see src/online/players.ts). It never goes down:
   * a smaller number is ignored.
   */
  get players(): number {
    return readMilestone(this.read<unknown>('players', 0));
  }

  set players(value: number) {
    const next = readMilestone(value);
    if (next > this.players) this.write('players', next);
  }

  /** Last "played N+ times" milestone shown on Home (since 1.4.2). Never goes down either. */
  get plays(): number {
    return readMilestone(this.read<unknown>('plays', 0));
  }

  set plays(value: number) {
    const next = readMilestone(value);
    if (next > this.plays) this.write('plays', next);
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
