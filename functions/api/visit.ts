/**
 * Cloudflare Pages Function: POST /api/visit stores one row of the visit and device log
 * (GAME_DESIGN section 14c) in the D1 database bound as DB (see wrangler.toml). The place comes
 * from Cloudflare, never from the device, and the IP address is not stored. Nothing is ever read
 * back over the web.
 */
import { VISIT_MAX_BYTES, cleanVisit, placeFrom } from '../../src/online/visitRecord';

// The few D1 and Pages types used here (keeps @cloudflare/workers-types out of the project).
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(sql: string): D1Statement;
}

interface Context {
  request: Request & { cf?: unknown };
  env: { DB: D1Database };
}

const INSERT = `INSERT INTO visits (at, device, uid, name, version, ua, model, os_version, platform,
  lang, tz, screen_w, screen_h, window_w, window_h, cores, memory_gb, city, region, country, isp)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function status(code: number): Response {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request, env }: Context): Promise<Response> {
  if (Number(request.headers.get('Content-Length') ?? 0) > VISIT_MAX_BYTES) return status(413);
  const raw = await request.text();
  if (raw.length > VISIT_MAX_BYTES) return status(413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return status(400);
  }
  const v = cleanVisit(body);
  if (!v) return status(400);
  const p = placeFrom(request.cf);
  try {
    await env.DB.prepare(INSERT)
      .bind(
        new Date().toISOString(),
        v.device,
        v.uid,
        v.name,
        v.version,
        v.ua,
        v.model,
        v.osVersion,
        v.platform,
        v.lang,
        v.tz,
        v.screenW,
        v.screenH,
        v.windowW,
        v.windowH,
        v.cores,
        v.memoryGb,
        p.city,
        p.region,
        p.country,
        p.isp,
      )
      .run();
  } catch {
    return status(500);
  }
  return status(204);
}
