import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { ITCH_HOST } from '../online/itch';
import { GEO_OPTIONS, LIVE_HOST, isLocationAnswer, locationBody, roundCoord, shouldAsk, shouldSendLocation } from '../online/location';
import { REVIEW_GAME } from '../online/review';
import { SaveData, type KeyValueStore } from './saveData';

const DEVICE = 'abcdefghij0123456789';
const DASH = /[\u2013\u2014]/;

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('location body', () => {
  it('cuts the position to 2 decimals and rounds the accuracy', () => {
    expect(locationBody(DEVICE, { latitude: -7.98123, longitude: 112.63049, accuracy: 35.6 })).toEqual({
      game: REVIEW_GAME,
      device: DEVICE,
      lat: -7.98,
      lon: 112.63,
      akurasi: 36,
    });
    expect(roundCoord(106.8456)).toBe(106.85);
  });

  it('refuses positions that cannot be real', () => {
    expect(locationBody(DEVICE, { latitude: Number.NaN, longitude: 1, accuracy: 1 })).toBeNull();
    expect(locationBody(DEVICE, { latitude: -91, longitude: 1, accuracy: 1 })).toBeNull();
    expect(locationBody(DEVICE, { latitude: 1, longitude: 181, accuracy: 1 })).toBeNull();
    expect(locationBody(DEVICE, { latitude: 1, longitude: 1, accuracy: Number.POSITIVE_INFINITY })).toBeNull();
    expect(locationBody(DEVICE, { latitude: 1, longitude: 1, accuracy: -1 })).toBeNull();
  });

  it('asks the browser for a rough, day old fix at most', () => {
    expect(GEO_OPTIONS).toEqual({ enableHighAccuracy: false, timeout: 15000, maximumAge: 86400000 });
  });
});

describe('when the card shows and the position goes out', () => {
  it('shows until answered, never on itch.io or without geolocation', () => {
    expect(shouldAsk(LIVE_HOST, true, null)).toBe(true);
    expect(shouldAsk('localhost', true, null)).toBe(true);
    expect(shouldAsk(ITCH_HOST, true, null)).toBe(false);
    expect(shouldAsk(LIVE_HOST, false, null)).toBe(false);
    expect(shouldAsk(LIVE_HOST, true, 'yes')).toBe(false);
    expect(shouldAsk(LIVE_HOST, true, 'no')).toBe(false);
  });

  it('sends from the live site only, online, outside debug and dev', () => {
    expect(shouldSendLocation(LIVE_HOST, true, false, false)).toBe(true);
    expect(shouldSendLocation(LIVE_HOST, false, false, false)).toBe(false);
    expect(shouldSendLocation(LIVE_HOST, true, true, false)).toBe(false);
    expect(shouldSendLocation(LIVE_HOST, true, false, true)).toBe(false);
    expect(shouldSendLocation('localhost', true, false, false)).toBe(false);
    expect(shouldSendLocation(ITCH_HOST, true, false, false)).toBe(false);
  });
});

describe('the saved answer', () => {
  it('is kept under dstc:location and read back', () => {
    const store = memoryStore();
    const s = new SaveData(store);
    expect(s.locationAnswer).toBeNull();
    s.locationAnswer = 'no';
    expect(store.data.get('dstc:location')).toBe('"no"');
    expect(new SaveData(store).locationAnswer).toBe('no');
    s.locationAnswer = 'yes';
    expect(s.locationAnswer).toBe('yes');
  });

  it('ignores anything else', () => {
    const store = memoryStore();
    store.data.set('dstc:location', '"maybe"');
    expect(new SaveData(store).locationAnswer).toBeNull();
    store.data.set('dstc:location', 'not json');
    expect(new SaveData(store).locationAnswer).toBeNull();
    expect(isLocationAnswer('yes')).toBe(true);
    expect(isLocationAnswer(true)).toBe(false);
  });
});

describe('location text', () => {
  it('exists in both languages without dashes', () => {
    for (const lang of ['en', 'id'] as const) {
      for (const key of ['locationAsk', 'locationYes', 'locationNo', 'dataNotice'] as const) {
        const text = t(key, {}, lang);
        expect(text.length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(text, `${lang} ${key}`).not.toMatch(DASH);
      }
    }
    expect(t('locationAsk', {}, 'id')).toBe('Boleh tahu kira-kira lokasimu? Hanya untuk statistik pemain, disimpan kasar sekitar 1 km.');
  });
});
