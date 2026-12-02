/**
 * Player count on Home (owner request 2026-12-02): "Played by 400+ people". The number is rounded
 * down (100+, 200+ ... 900+, 1,000+, 2,000+ ...) and comes from the owner's report site
 * (`GET https://laporan-game.pages.dev/api/pemain`, its own project `../laporan-game`), which counts
 * the unique devices in this game's visit log. Nothing shows below 100 players. The last number is
 * kept on the device (`dstc:players`) so it shows at once and offline, and it never goes down.
 * The request only reads: nothing about the device is sent.
 */
import { t, type Lang, LANG } from '../i18n';

export const PLAYERS_URL = 'https://laporan-game.pages.dev/api/pemain?game=dont-spill-the-coffee';
/** The first number that shows. */
export const FIRST_SHOWN = 100;

/** A milestone from the server or the device, or 0 when it is not one (or below 100). */
export function readMilestone(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= FIRST_SHOWN ? value : 0;
}

/** The line on Home, or '' below 100. */
export function playersLine(milestone: number, lang: Lang = LANG): string {
  if (milestone < FIRST_SHOWN) return '';
  return t('playedBy', { count: milestone.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US') }, lang);
}

/** The latest milestone from the server, or 0 when it cannot be read. Never throws. */
export async function fetchMilestone(timeoutMs: number): Promise<number> {
  try {
    const res = await fetch(PLAYERS_URL, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return 0;
    return readMilestone(((await res.json()) as { tonggak?: unknown } | null)?.tonggak);
  } catch {
    return 0;
  }
}
