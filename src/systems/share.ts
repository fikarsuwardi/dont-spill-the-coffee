import { LINKS } from '../config';
import { ITCH_PAGE, onItch } from '../online/itch';
import type { RunResult } from './run';

/** The public game link: the configured one, the itch.io page when played there, or this page. */
export function gameUrl(): string {
  if (LINKS.game) return LINKS.game;
  if (typeof window === 'undefined') return '';
  if (onItch(window.location.hostname)) return ITCH_PAGE;
  return `${window.location.origin}${window.location.pathname}`;
}

/** The share line (GAME_DESIGN section 14). */
export function shareText(result: Pick<RunResult, 'distance' | 'mode' | 'date'>, url = gameUrl()): string {
  const lead = result.mode === 'daily' ? `Daily Challenge ${result.date}: ` : '';
  return `${lead}I delivered ${result.distance} m without spilling my coffee. Can you beat me?${url ? ` ${url}` : ''}`;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * Shares the result with the Web Share API (with the image card when the browser accepts files),
 * or copies the text to the clipboard. Must be called from a tap or click.
 */
export async function shareResult(text: string, card: File | null): Promise<ShareOutcome> {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  try {
    if (card && nav.canShare?.({ files: [card] })) {
      await nav.share({ files: [card], text, title: "Don't Spill the Coffee" });
      return 'shared';
    }
    if (nav.share) {
      await nav.share({ text, title: "Don't Spill the Coffee" });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    // Fall through to the clipboard.
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
