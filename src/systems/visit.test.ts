import { describe, expect, it } from 'vitest';
import { onRequestPost } from '../../functions/api/visit';
import schema from '../../schema.sql?raw';
import { DEVICE_ID, cleanVisit, deviceVisit, placeFrom, randomDeviceId, type DeviceEnv } from '../online/visitRecord';
import { ITCH_HOST, ITCH_PAGE, LIVE_VISIT_URL, onItch, visitVersion } from '../online/itch';
import { SaveData, type KeyValueStore } from './saveData';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

// The owner's example: an Android phone in Chrome.
const ANDROID: DeviceEnv = {
  navigator: {
    userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36',
    platform: 'Linux armv81',
    language: 'en-US',
    hardwareConcurrency: 8,
    deviceMemory: 8,
  },
  screen: { width: 393, height: 873 },
  window: { innerWidth: 392, innerHeight: 779 },
  timeZone: 'Asia/Jakarta',
};

const WHO = { device: 'abcdefghij0123456789', uid: 'VhZt3oQlvcRRl2cxnOckx4nC15J3', name: 'Gibran', version: '1.2.0' };

describe('visit record', () => {
  it('maps the device the way the owner described it, and the server accepts it unchanged', () => {
    const visit = deviceVisit(ANDROID, WHO, { model: 'SM-A525F', platformVersion: '13.0.0' });
    expect(visit).toEqual({
      device: WHO.device,
      uid: WHO.uid,
      name: 'Gibran',
      version: '1.2.0',
      ua: ANDROID.navigator.userAgent,
      model: 'SM-A525F',
      osVersion: '13.0.0',
      platform: 'Linux armv81',
      lang: 'en-US',
      tz: 'Asia/Jakarta',
      screenW: 393,
      screenH: 873,
      windowW: 392,
      windowH: 779,
      cores: 8,
      memoryGb: 8,
    });
    expect(cleanVisit(JSON.parse(JSON.stringify(visit)))).toEqual(visit);
  });

  it('leaves out what a browser does not tell (iPhone Safari, new player)', () => {
    const iphone: DeviceEnv = {
      navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', platform: 'iPhone', language: 'id-ID', hardwareConcurrency: 6 },
      screen: { width: 390, height: 844 },
      window: { innerWidth: 390, innerHeight: 664 },
      timeZone: 'Asia/Makassar',
    };
    const visit = deviceVisit(iphone, { device: WHO.device, uid: null, name: null, version: '1.2.0' }, null);
    expect(visit.model).toBeNull();
    expect(visit.osVersion).toBeNull();
    expect(visit.memoryGb).toBeNull();
    expect(visit.uid).toBeNull();
    expect(visit.name).toBeNull();
    expect(cleanVisit(visit)).toEqual(visit);
  });

  it('rejects bodies that are not a visit', () => {
    expect(cleanVisit(null)).toBeNull();
    expect(cleanVisit('hello')).toBeNull();
    expect(cleanVisit([])).toBeNull();
    expect(cleanVisit({})).toBeNull();
    expect(cleanVisit({ device: 'short' })).toBeNull();
    expect(cleanVisit({ device: 'has spaces in it' })).toBeNull();
  });

  it('trims, cuts and drops bad fields instead of storing them', () => {
    const visit = cleanVisit({
      device: WHO.device,
      uid: 'not a uid!',
      name: '  Ratu\u0000 Cecil  ',
      ua: 'x'.repeat(2000),
      model: 42,
      lang: '',
      screenW: 393.6,
      screenH: -5,
      windowW: Number.NaN,
      windowH: '779',
      cores: 0,
      memoryGb: 0.5,
      extra: 'ignored',
    });
    expect(visit).not.toBeNull();
    expect(visit?.uid).toBeNull();
    expect(visit?.name).toBe('Ratu Cecil');
    expect(visit?.ua).toHaveLength(512);
    expect(visit?.model).toBeNull();
    expect(visit?.lang).toBeNull();
    expect(visit?.screenW).toBe(394);
    expect(visit?.screenH).toBeNull();
    expect(visit?.windowW).toBeNull();
    expect(visit?.windowH).toBeNull();
    expect(visit?.cores).toBeNull();
    expect(visit?.memoryGb).toBe(0.5);
    expect(visit).not.toHaveProperty('extra');
  });

  it('reads the place from Cloudflare, and nothing when it is missing', () => {
    expect(placeFrom({ city: 'Malang', region: 'East Java', country: 'ID', asOrganization: 'Telkomsel', colo: 'CGK' })).toEqual({
      city: 'Malang',
      region: 'East Java',
      country: 'ID',
      isp: 'Telkomsel',
    });
    expect(placeFrom(undefined)).toEqual({ city: null, region: null, country: null, isp: null });
    expect(placeFrom({ city: 7 })).toEqual({ city: null, region: null, country: null, isp: null });
  });

  it('makes random device ids the server accepts', () => {
    const a = randomDeviceId();
    const b = randomDeviceId();
    expect(a).toMatch(DEVICE_ID);
    expect(a).not.toBe(b);
  });

  it('keeps one device id per device, also after resetting the bests', () => {
    const store = memoryStore();
    const save = new SaveData(store);
    const id = save.deviceId;
    expect(id).toMatch(DEVICE_ID);
    expect(save.deviceId).toBe(id);
    save.resetBests();
    expect(new SaveData(store).deviceId).toBe(id);
  });
});

/** A stand-in for D1 that keeps every insert (or fails, to test the error path). */
function fakeDb(fail = false) {
  const inserts: { sql: string; params: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          params = values;
          return statement;
        },
        async run() {
          if (fail) throw new Error('D1 is down');
          inserts.push({ sql, params });
          return {};
        },
      };
      return statement;
    },
  };
  return { DB, inserts };
}

function post(body: string, cf?: unknown): Request & { cf?: unknown } {
  const request = new Request('https://dont-spill-the-coffee.pages.dev/api/visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  return Object.assign(request, { cf });
}

const SCHEMA_COLUMNS = [...schema.matchAll(/^\s+([a-z_]+) (?:INTEGER|TEXT|REAL)/gm)].map((m) => m[1]);

describe('POST /api/visit', () => {
  const visit = deviceVisit(ANDROID, WHO, { model: 'SM-A525F', platformVersion: '13.0.0' });

  it('stores one row whose columns match schema.sql, with the place from Cloudflare', async () => {
    const { DB, inserts } = fakeDb();
    const cf = { city: 'Malang', region: 'East Java', country: 'ID', asOrganization: 'Telkomsel' };
    const res = await onRequestPost({ request: post(JSON.stringify(visit), cf), env: { DB } });
    expect(res.status).toBe(204);
    expect(inserts).toHaveLength(1);
    const { sql, params } = inserts[0];
    const columns = /INSERT INTO visits \(([^)]+)\)/.exec(sql)?.[1].split(',').map((c) => c.trim()) ?? [];
    expect(columns.every((c) => SCHEMA_COLUMNS.includes(c))).toBe(true);
    expect(SCHEMA_COLUMNS.filter((c) => c !== 'id')).toEqual(columns);
    expect(sql.match(/\?/g)).toHaveLength(columns.length);
    const row = Object.fromEntries(columns.map((c, i) => [c, params[i]]));
    expect(row).toMatchObject({
      device: WHO.device,
      uid: WHO.uid,
      name: 'Gibran',
      model: 'SM-A525F',
      os_version: '13.0.0',
      screen_w: 393,
      window_h: 779,
      memory_gb: 8,
      city: 'Malang',
      region: 'East Java',
      country: 'ID',
      isp: 'Telkomsel',
    });
    expect(Number.isNaN(Date.parse(String(row.at)))).toBe(false);
  });

  it('refuses bad requests without touching the database', async () => {
    const { DB, inserts } = fakeDb();
    expect((await onRequestPost({ request: post('not json'), env: { DB } })).status).toBe(400);
    expect((await onRequestPost({ request: post('{"device":"x"}'), env: { DB } })).status).toBe(400);
    const huge = JSON.stringify({ ...visit, ua: 'x'.repeat(5000) });
    expect((await onRequestPost({ request: post(huge), env: { DB } })).status).toBe(413);
    expect(inserts).toHaveLength(0);
  });

  it('answers 500 when the database fails', async () => {
    const { DB } = fakeDb(true);
    expect((await onRequestPost({ request: post(JSON.stringify(visit)), env: { DB } })).status).toBe(500);
  });
});

describe('itch.io', () => {
  it('marks visits from the itch.io build and sends them to the live site', () => {
    expect(onItch(ITCH_HOST)).toBe(true);
    expect(onItch('dont-spill-the-coffee.pages.dev')).toBe(false);
    expect(onItch('localhost')).toBe(false);
    expect(visitVersion('1.4.0', ITCH_HOST)).toBe('1.4.0 itch');
    expect(visitVersion('1.4.0', 'dont-spill-the-coffee.pages.dev')).toBe('1.4.0');
    expect(LIVE_VISIT_URL).toBe('https://dont-spill-the-coffee.pages.dev/api/visit');
    expect(ITCH_PAGE).toBe('https://fikarsuwardi.itch.io/dont-spill-the-coffee');
  });

  it('the server keeps the marked version', async () => {
    const visit = deviceVisit(ANDROID, { ...WHO, version: visitVersion('1.4.0', ITCH_HOST) }, null);
    expect(cleanVisit(JSON.parse(JSON.stringify(visit)))?.version).toBe('1.4.0 itch');
  });
});
