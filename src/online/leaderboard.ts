import { ONLINE } from '../config';
import { localDateKey } from '../systems/today';
import { save, type AuthSession } from '../systems/saveData';
import {
  aboveQuery,
  decodeCount,
  decodeDocument,
  decodeTop,
  entryPath,
  parentPath,
  topQuery,
  writeBody,
  type Board,
  type Entry,
} from './firestoreRest';

export type { Board, Entry } from './firestoreRest';

const DB = `projects/${ONLINE.projectId}/databases/(default)/documents`;
const FIRESTORE = `https://firestore.googleapis.com/v1/${DB}`;
const SIGN_UP = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${ONLINE.apiKey}`;
const REFRESH = `https://securetoken.googleapis.com/v1/token?key=${ONLINE.apiKey}`;

interface Reply {
  ok: boolean;
  status: number;
  body: unknown;
}

/** fetch with a timeout. Never throws: network trouble comes back as status 0. */
async function request(url: string, init: RequestInit = {}): Promise<Reply> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ONLINE.timeoutMs) : null;
  try {
    const res = await fetch(url, { ...init, signal: controller?.signal });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { ok: res.ok, status: res.status, body };
  } catch {
    return { ok: false, status: 0, body: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function postJson(url: string, body: unknown, token?: string): Promise<Reply> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return request(url, { method: 'POST', headers, body: JSON.stringify(body) });
}

interface CachedBoard {
  at: number;
  limit: number;
  entries: Entry[];
}

/**
 * The online top scorer board: an all-time board and a TODAY board per local date. Reads
 * are public; writes need an anonymous Firebase sign-in, created the first time this player has
 * a score to post. Everything fails soft: offline or blocked, the game just shows its local best.
 */
class Leaderboard {
  private readonly cache = new Map<string, CachedBoard>();
  private syncing: Promise<void> | null = null;

  get enabled(): boolean {
    return ONLINE.enabled && (typeof navigator === 'undefined' || navigator.onLine !== false);
  }

  /** This player's id on the board, once signed in. */
  get uid(): string | null {
    return save.auth?.uid ?? null;
  }

  /** The best `limit` entries (cached for a minute), or null when the board cannot be reached. */
  async top(board: Board, date: string, limit: number = ONLINE.boardSize, maxAgeMs: number = ONLINE.cacheMs): Promise<Entry[] | null> {
    const key = `${board}:${date}`;
    const hit = this.cache.get(key);
    if (hit && hit.limit >= limit && Date.now() - hit.at < maxAgeMs) return hit.entries.slice(0, limit);
    if (!this.enabled) return null;
    const reply = await postJson(`${FIRESTORE}${parentPath(board, date)}:runQuery`, topQuery(limit));
    if (!reply.ok) return null;
    const entries = decodeTop(reply.body);
    this.cache.set(key, { at: Date.now(), limit, entries });
    return entries;
  }

  /** The #1 entry from the cache only (no request), for the HUD. */
  cachedLeader(board: Board, date: string): Entry | null {
    return this.cache.get(`${board}:${date}`)?.entries[0] ?? null;
  }

  /** Rank of a score on a board (1 = best), or null when the board cannot be reached. */
  async rank(board: Board, date: string, score: number): Promise<number | null> {
    if (!this.enabled || score <= 0) return null;
    const reply = await postJson(`${FIRESTORE}${parentPath(board, date)}:runAggregationQuery`, aboveQuery(score));
    const above = reply.ok ? decodeCount(reply.body) : null;
    return above === null ? null : above + 1;
  }

  /**
   * Posts the local best and today's best run when they beat what the board already has.
   * Safe to call often: it does nothing without a name or a better score. Calls share one run.
   */
  sync(): Promise<void> {
    if (!this.syncing) {
      this.syncing = this.runSync().finally(() => {
        this.syncing = null;
      });
    }
    return this.syncing;
  }

  /** New name: saves it and re-posts both bests under it (same score is allowed by the rules). */
  async rename(name: string): Promise<void> {
    save.name = name;
    if (this.syncing) await this.syncing;
    if (!this.enabled) return;
    const synced = save.synced;
    const today = localDateKey();
    const best = Math.max(save.best, synced.best);
    if (best > 0) await this.post('all', today, best);
    const todayBest = Math.max(save.todayBest(today), synced.daily.date === today ? synced.daily.best : 0);
    if (todayBest > 0) await this.post('today', today, todayBest);
  }

  private async runSync(): Promise<void> {
    if (!this.enabled || !save.name) return;
    const synced = save.synced;
    const today = localDateKey();
    if (save.best > synced.best) await this.post('all', today, save.best);
    const todayBest = save.todayBest(today);
    const postedToday = synced.daily.date === today ? synced.daily.best : 0;
    if (todayBest > postedToday) await this.post('today', today, todayBest);
  }

  /** Writes one entry; on success remembers it as posted and drops that board's cache. */
  private async post(board: Board, date: string, score: number): Promise<boolean> {
    const name = save.name;
    if (!name || score <= 0) return false;
    const auth = await this.session();
    if (!auth) return false;
    const path = entryPath(board, date, auth.uid);
    let reply = await postJson(`${FIRESTORE}:commit`, writeBody(`${DB}/${path}`, name, score), auth.idToken);
    if (reply.status === 403) {
      // The board already has a higher score for this player (rules only allow raising it): post
      // that score with the current name instead, so a rename still shows up.
      const existing = await request(`${FIRESTORE}/${path}`);
      const entry = existing.ok ? decodeDocument(existing.body) : null;
      if (entry && entry.score > score) {
        score = entry.score;
        reply = await postJson(`${FIRESTORE}:commit`, writeBody(`${DB}/${path}`, name, score), auth.idToken);
      }
    }
    if (!reply.ok) return false;
    const synced = save.synced;
    if (board === 'all') synced.best = Math.max(synced.best, score);
    else synced.daily = { date, best: synced.daily.date === date ? Math.max(synced.daily.best, score) : score };
    save.synced = synced;
    this.cache.delete(`${board}:${date}`);
    return true;
  }

  /** A valid anonymous sign-in: reuses, refreshes or creates one. */
  private async session(): Promise<AuthSession | null> {
    const current = save.auth;
    if (current && current.idToken && current.expiresAt - 60_000 > Date.now()) return current;
    if (current) {
      const reply = await request(REFRESH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(current.refreshToken)}`,
      });
      const b = reply.body as { id_token?: string; refresh_token?: string; expires_in?: string; user_id?: string } | null;
      if (reply.ok && b?.id_token && b.refresh_token && b.user_id === current.uid) {
        const next = { uid: current.uid, idToken: b.id_token, refreshToken: b.refresh_token, expiresAt: Date.now() + Number(b.expires_in ?? 3600) * 1000 };
        save.auth = next;
        return next;
      }
      // Network trouble: try again later. A rejected token (account gone): start a new one.
      if (reply.status === 0 || reply.status >= 500) return null;
    }
    const reply = await postJson(SIGN_UP, { returnSecureToken: true });
    const b = reply.body as { idToken?: string; refreshToken?: string; expiresIn?: string; localId?: string } | null;
    if (!reply.ok || !b?.idToken || !b.refreshToken || !b.localId) return null;
    const next = { uid: b.localId, idToken: b.idToken, refreshToken: b.refreshToken, expiresAt: Date.now() + Number(b.expiresIn ?? 3600) * 1000 };
    save.auth = next;
    // A new account has nothing posted yet.
    save.synced = { best: 0, daily: { date: '', best: 0 } };
    return next;
  }
}

export const leaderboard = new Leaderboard();
