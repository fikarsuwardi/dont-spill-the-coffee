-- Visit and device log (GAME_DESIGN section 14c). Cloudflare D1 database `dstc-visits`.
-- Apply with: wrangler d1 execute dstc-visits --remote --file=schema.sql
-- One row per game open. Times are UTC (ISO 8601). The IP address is never stored.

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,          -- server time, UTC
  device TEXT NOT NULL,      -- random id made by the game (dstc:device)
  uid TEXT,                  -- top scorer board uid, when the player has one
  name TEXT,                 -- player name at the time of the visit
  version TEXT,              -- game version
  ua TEXT,                   -- user agent
  model TEXT,                -- phone model (Client Hints, Chromium only)
  os_version TEXT,           -- Android / OS version (Client Hints, Chromium only)
  platform TEXT,             -- navigator.platform
  lang TEXT,                 -- navigator.language
  tz TEXT,                   -- device time zone
  screen_w INTEGER,
  screen_h INTEGER,
  window_w INTEGER,
  window_h INTEGER,
  cores INTEGER,             -- navigator.hardwareConcurrency
  memory_gb REAL,            -- navigator.deviceMemory (Chromium only)
  city TEXT,                 -- from Cloudflare, approximate
  region TEXT,
  country TEXT,
  isp TEXT
);

CREATE INDEX IF NOT EXISTS visits_at ON visits (at);
CREATE INDEX IF NOT EXISTS visits_device ON visits (device);
