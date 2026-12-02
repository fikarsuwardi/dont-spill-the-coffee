/**
 * Player reviews (owner request 2026-12-02, GAME_DESIGN section 14d): what the review form sends
 * to the owner's private report site and how its answer is read. Pure functions, no fetch and no
 * Phaser, so they can be unit tested. The dialog is `src/ui/ReviewDialog.ts`.
 */

/** The owner's private report site (its own project, `../laporan-game`). */
export const REVIEW_URL = 'https://laporan-game.pages.dev/api/review';
export const REVIEW_GAME = 'dont-spill-the-coffee';
/** Same limits as the server. */
export const REVIEW_TEXT_MAX = 1000;
export const REVIEW_NAME_MAX = 30;

/** What the player filled in. `score` is null until one is picked. */
export interface ReviewDraft {
  score: number | null;
  text: string;
  name: string;
  anonymous: boolean;
}

/** A review as it was sent (kept on the device to prefill the form next time). */
export interface SentReview {
  score: number;
  text: string;
  name: string;
  anonymous: boolean;
}

/** Who sends it, added by the game. */
export interface ReviewMeta {
  device: string;
  version: string;
  lang: string;
  /** The hidden honeypot field, empty for people. */
  website: string;
}

export type ReviewBody = SentReview & ReviewMeta & { game: string };

/** Sent, too many reviews right now, could not send, or no connection. */
export type ReviewOutcome = 'sent' | 'busy' | 'failed' | 'offline';

/** A whole number from 1 to 10. */
export function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10;
}

/** The draft cleaned the way it is sent: trimmed and cut to the limits, no name when anonymous. */
export function cleanDraft(draft: ReviewDraft & { score: number }): SentReview {
  return {
    score: draft.score,
    text: draft.text.replace(/\r\n?/g, '\n').trim().slice(0, REVIEW_TEXT_MAX).trim(),
    name: draft.anonymous ? '' : draft.name.replace(/\s+/g, ' ').trim().slice(0, REVIEW_NAME_MAX).trim(),
    anonymous: draft.anonymous,
  };
}

/** The request body, or null when the draft has no valid score yet. */
export function reviewBody(draft: ReviewDraft, meta: ReviewMeta): ReviewBody | null {
  const score = draft.score;
  if (!isScore(score)) return null;
  return {
    game: REVIEW_GAME,
    device: meta.device,
    ...cleanDraft({ ...draft, score }),
    version: meta.version,
    lang: meta.lang,
    website: meta.website,
  };
}

/** The server's answer as an outcome. `null` means fetch threw (no connection, or blocked). */
export function reviewOutcome(status: number | null, online = true): ReviewOutcome {
  if (status === 204) return 'sent';
  if (status === 429) return 'busy';
  if (status === null && !online) return 'offline';
  return 'failed';
}
