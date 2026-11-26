/**
 * The visit and device log (GAME_DESIGN section 14c): what the game sends once per open, and how
 * the server cleans it. Pure functions, no fetch and no Phaser, shared by the game and the
 * Cloudflare Pages Function `functions/api/visit.ts`, so both sides agree and it can be unit tested.
 */

/** Bigger request bodies are refused by the server. */
export const VISIT_MAX_BYTES = 4096;

/** A device id made by the game (see randomDeviceId). */
export const DEVICE_ID = /^[A-Za-z0-9_-]{8,64}$/;
const UID = /^[A-Za-z0-9]{1,128}$/;

export interface Visit {
  device: string;
  uid: string | null;
  name: string | null;
  version: string | null;
  ua: string | null;
  model: string | null;
  osVersion: string | null;
  platform: string | null;
  lang: string | null;
  tz: string | null;
  screenW: number | null;
  screenH: number | null;
  windowW: number | null;
  windowH: number | null;
  cores: number | null;
  memoryGb: number | null;
}

/** Approximate place of the visitor, from Cloudflare (never from the device). */
export interface Place {
  city: string | null;
  region: string | null;
  country: string | null;
  isp: string | null;
}

/** The parts of the browser the game reads (a plain object, so tests can pass their own). */
export interface DeviceEnv {
  navigator: {
    userAgent?: string;
    platform?: string;
    language?: string;
    hardwareConcurrency?: number;
    deviceMemory?: number;
  };
  screen: { width?: number; height?: number };
  window: { innerWidth?: number; innerHeight?: number };
  timeZone?: string;
}

/** High entropy User-Agent Client Hints (Chromium browsers only). */
export interface DeviceHints {
  model?: string;
  platformVersion?: string;
}

export interface VisitWho {
  device: string;
  uid: string | null;
  name: string | null;
  version: string | null;
}

/** Text without control characters, trimmed and cut to `max`; null when empty or not text. */
function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  return clean.length > 0 ? clean : null;
}

function int(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const n = Math.round(value);
  return n >= min && n <= max ? n : null;
}

function memory(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1024) return null;
  return Math.round(value * 100) / 100;
}

/** What this browser tells about itself, in the shape the server stores. */
export function deviceVisit(env: DeviceEnv, who: VisitWho, hints: DeviceHints | null): Visit {
  const nav = env.navigator;
  return {
    device: who.device,
    uid: who.uid,
    name: who.name,
    version: who.version,
    ua: nav.userAgent || null,
    model: hints?.model || null,
    osVersion: hints?.platformVersion || null,
    platform: nav.platform || null,
    lang: nav.language || null,
    tz: env.timeZone || null,
    screenW: env.screen.width ?? null,
    screenH: env.screen.height ?? null,
    windowW: env.window.innerWidth ?? null,
    windowH: env.window.innerHeight ?? null,
    cores: nav.hardwareConcurrency ?? null,
    memoryGb: nav.deviceMemory ?? null,
  };
}

/**
 * Server side: an untrusted request body into a visit, or null when it is not one. Bad fields are
 * dropped (stored as null), long text is cut, unknown fields are ignored.
 */
export function cleanVisit(body: unknown): Visit | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.device !== 'string' || !DEVICE_ID.test(b.device)) return null;
  return {
    device: b.device,
    uid: typeof b.uid === 'string' && UID.test(b.uid) ? b.uid : null,
    name: text(b.name, 24),
    version: text(b.version, 16),
    ua: text(b.ua, 512),
    model: text(b.model, 64),
    osVersion: text(b.osVersion, 32),
    platform: text(b.platform, 64),
    lang: text(b.lang, 35),
    tz: text(b.tz, 64),
    screenW: int(b.screenW, 1, 20000),
    screenH: int(b.screenH, 1, 20000),
    windowW: int(b.windowW, 1, 20000),
    windowH: int(b.windowH, 1, 20000),
    cores: int(b.cores, 1, 1024),
    memoryGb: memory(b.memoryGb),
  };
}

/** Server side: the place from Cloudflare's `request.cf` (city, region, country, provider). */
export function placeFrom(cf: unknown): Place {
  const c = cf && typeof cf === 'object' ? (cf as Record<string, unknown>) : {};
  return {
    city: text(c.city, 80),
    region: text(c.region, 80),
    country: text(c.country, 8),
    isp: text(c.asOrganization, 80),
  };
}

/** A random id for this device (not a fingerprint: it is made up once and kept in storage). */
export function randomDeviceId(random: () => number = Math.random): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 20; i++) id += chars[Math.floor(random() * chars.length) % chars.length];
  return id;
}
