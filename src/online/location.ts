/**
 * Rough player location (owner request 2026-12-08, GAME_DESIGN section 14f). After a run, the
 * first Game Over of a page load shows a small card asking whether the game may know roughly where
 * the player is, only for the owner's player statistics. Only after "Sure" does the browser ask
 * for its location permission. The position is cut to 2 decimals (about 1 km) before it leaves the
 * device and goes once to the owner's private report site (its own project, `../laporan-game`).
 * Any answer is kept (`dstc:location`), so the card never comes back. Never on itch.io; the game
 * never waits for it and every failure is ignored. Pure functions, no fetch and no Phaser, so they
 * can be unit tested. The card is `src/ui/LocationCard.ts`.
 */
import { ITCH_HOST } from './itch';
import { REVIEW_GAME } from './review';

export const LOCATION_URL = 'https://laporan-game.pages.dev/api/lokasi';
/** Only the live site sends (the report accepts only its origin). */
export const LIVE_HOST = 'dont-spill-the-coffee.pages.dev';
/** A rough fix is enough; a position up to a day old is fine. */
export const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: false, timeout: 15000, maximumAge: 24 * 60 * 60 * 1000 };

export type LocationAnswer = 'yes' | 'no';

/** The body `POST /api/lokasi` of laporan-game expects. */
export interface LocationBody {
  game: string;
  device: string;
  lat: number;
  lon: number;
  akurasi: number;
}

export function isLocationAnswer(value: unknown): value is LocationAnswer {
  return value === 'yes' || value === 'no';
}

/** 2 decimals, about 1 km. */
export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The request body for a position, or null when the browser gave something unusable. */
export function locationBody(device: string, coords: Pick<GeolocationCoordinates, 'latitude' | 'longitude' | 'accuracy'>): LocationBody | null {
  const { latitude, longitude, accuracy } = coords;
  if (![latitude, longitude, accuracy].every(Number.isFinite)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0) return null;
  return { game: REVIEW_GAME, device, lat: roundCoord(latitude), lon: roundCoord(longitude), akurasi: Math.round(accuracy) };
}

/** The card shows only where the browser can locate, never on itch.io, and only until answered. */
export function shouldAsk(host: string, hasGeolocation: boolean, answer: LocationAnswer | null): boolean {
  return host !== ITCH_HOST && hasGeolocation && answer === null;
}

/** Sends only from the live site, never with `?offline=1`, in debug or on the dev server. */
export function shouldSendLocation(host: string, online: boolean, debug: boolean, dev: boolean): boolean {
  return host === LIVE_HOST && online && !debug && !dev;
}
