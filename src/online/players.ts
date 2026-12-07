/**
 * Player count on Home (owner request 2026-12-02): "Played by 400+ people", and since 1.4.2
 * (2026-12-07) how many times it was played too: "Played by 500+ people, 900+ times". The numbers
 * are rounded down (100+, 200+ ... 900+, 1,000+, 2,000+ ...) and come from the owner's report site
 * (`GET https://laporan-game.pages.dev/api/pemain`, its own project `../laporan-game`), which counts
 * the unique devices (`tonggak`) and the visits (`main`) in this game's visit log. Each number shows
 * only from 100; with neither, the line is empty. The last numbers are kept on the device
 * (`dstc:players`, `dstc:plays`) so they show at once and offline, and they never go down.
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

/** The line on Home for the people and plays milestones, or '' while both are below 100. */
export function playersLine(people: number, plays: number, lang: Lang = LANG): string {
  const format = (n: number) => n.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
  const count = people >= FIRST_SHOWN ? format(people) : '';
  const times = plays >= FIRST_SHOWN ? format(plays) : '';
  if (count && times) return t('playedByTimes', { count, times }, lang);
  if (count) return t('playedBy', { count }, lang);
  if (times) return t('playedTimes', { times }, lang);
  return '';
}

export interface Milestones {
  people: number;
  plays: number;
}

/** The latest milestones from the server, 0 for any that cannot be read. Never throws. */
export async function fetchMilestones(timeoutMs: number): Promise<Milestones> {
  try {
    const res = await fetch(PLAYERS_URL, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { people: 0, plays: 0 };
    const data = (await res.json()) as { tonggak?: unknown; main?: unknown } | null;
    return { people: readMilestone(data?.tonggak), plays: readMilestone(data?.main) };
  } catch {
    return { people: 0, plays: 0 };
  }
}
