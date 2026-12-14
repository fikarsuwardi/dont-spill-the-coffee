import { save } from './saveData';

/**
 * Christmas theme (owner request 2026-12-14, 1.7.0, GAME_DESIGN section 12b): snow, Christmas
 * lights, a Santa hat, a candy cane cup and bells in the music, from 1 December to 6 January by the
 * device's local date. Looks and sound only: routes, rules and scores never change. Players can turn
 * it off in Settings (`dstc:xmas`). `?xmas=1` and `?xmas=0` force the season on or off (testing).
 */

/** 1 December to 6 January (Epiphany), by the local date. */
export function isChristmasSeason(date: Date): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

/** `?xmas=1` forces the season on, `?xmas=0` off, anything else follows the date. */
export function seasonOverride(search: string): boolean | null {
  const value = new URLSearchParams(search).get('xmas');
  return value === '1' ? true : value === '0' ? false : null;
}

export function christmasSeason(date: Date, search: string): boolean {
  return seasonOverride(search) ?? isChristmasSeason(date);
}

/**
 * Whether this page load is in the season. Fixed at startup, so the theme textures drawn at boot
 * always exist for every scene of the session (a page left open past 6 January keeps it).
 */
export const CHRISTMAS_SEASON =
  typeof window !== 'undefined' && christmasSeason(new Date(), window.location.search);

/** True when the theme shows: in season and not turned off in Settings. */
export function christmasOn(): boolean {
  return CHRISTMAS_SEASON && save.christmas;
}
