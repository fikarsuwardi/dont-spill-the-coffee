import { version } from '../../package.json';
import { DEBUG, ONLINE } from '../config';
import { save } from '../systems/saveData';
import { LIVE_VISIT_URL, onItch, visitVersion } from './itch';
import { deviceVisit, type DeviceHints } from './visitRecord';

interface UserAgentData {
  getHighEntropyValues(hints: string[]): Promise<DeviceHints>;
}

let sent = false;

/** Phone model and OS version from User-Agent Client Hints (Chromium only), or null. */
async function clientHints(): Promise<DeviceHints | null> {
  const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  if (!data?.getHighEntropyValues) return null;
  try {
    return await Promise.race([
      data.getHighEntropyValues(['model', 'platformVersion']),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000)),
    ]);
  } catch {
    return null;
  }
}

/**
 * Adds this open of the game to the private visit and device log (GAME_DESIGN section 14c), once
 * per page load. Fire and forget: it never throws, the game never waits for it, failures are
 * ignored. Off with `?offline=1`, in debug and on the dev server.
 */
export function logVisit(): void {
  if (sent) return;
  sent = true;
  if (!ONLINE.enabled || DEBUG || import.meta.env.DEV || typeof fetch === 'undefined') return;
  void (async () => {
    try {
      const hints = await clientHints();
      const env = { navigator, screen, window, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      const host = location.hostname;
      const who = { device: save.deviceId, uid: save.auth?.uid ?? null, name: save.name, version: visitVersion(version, host) };
      const body = JSON.stringify(deviceVisit(env, who, hints));
      if (onItch(host)) {
        // itch.io runs the game on its own host: send to the live site as a simple cross-origin
        // request (text, nothing read back, so no CORS is needed).
        await fetch(LIVE_VISIT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true });
        return;
      }
      await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      });
    } catch {
      // The log is optional.
    }
  })();
}
