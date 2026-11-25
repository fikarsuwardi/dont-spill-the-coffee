import { describe, expect, it } from 'vitest';
import { pickLang, t } from '../i18n';
import { aboveQuery, decodeCount, decodeTop, entryPath, parentPath, writeBody } from '../online/firestoreRest';
import { NAME_MAX, cleanName, isBlockedName, nameProblem, randomName } from './playerName';
import { mulberry32 } from '../utils/random';
import { SaveData, type KeyValueStore } from './saveData';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('language', () => {
  it('follows the device: Indonesian only for id / in', () => {
    expect(pickLang(['id-ID', 'en-US'])).toBe('id');
    expect(pickLang(['in'])).toBe('id');
    expect(pickLang(['en-GB', 'id'])).toBe('en');
    expect(pickLang(['ms-MY'])).toBe('en');
    expect(pickLang([])).toBe('en');
  });

  it('fills placeholders in both languages', () => {
    expect(t('yourRank', { rank: 7 }, 'en')).toBe('YOUR RANK #7');
    expect(t('yourRank', { rank: 7 }, 'id')).toBe('PERINGKATMU #7');
    expect(t('topScorerLine', { name: 'Budi', score: 1520 }, 'id')).toBe('TOP SCORER Budi 1520 m');
    expect(t('holdLeft', {}, 'id')).toBe('TAHAN KIRI!');
  });

  it('has no dashes the owner does not want', () => {
    for (const lang of ['en', 'id'] as const) {
      for (const key of ['dogReady', 'doorReadyHow', 'birdReadyHow', 'tipSpill', 'tipCarDoor', 'nameBody'] as const) {
        expect(t(key, {}, lang)).not.toMatch(/[–—]/);
      }
    }
  });
});

describe('player names', () => {
  it('cleans spaces and length', () => {
    expect(cleanName('  Budi   Santoso  ')).toBe('Budi Santoso');
    expect(cleanName('ABCDEFGHIJKLMNOP')).toHaveLength(NAME_MAX);
    expect(cleanName('abcdefghijk  z')).toBe('abcdefghijk');
  });

  it('reports what is wrong', () => {
    expect(nameProblem('B')).toBe('tooShort');
    expect(nameProblem('Budi!')).toBe('badChars');
    expect(nameProblem('Bü')).toBe('badChars');
    expect(nameProblem('Budi_99')).toBeNull();
    expect(nameProblem('dr.kopi-1')).toBeNull();
  });

  it('blocks rude names in English and Indonesian, also disguised', () => {
    for (const bad of ['fuck', 'F.u_c-k', 'anjing', '4nj1ng', 'Kontol 1', 'ASU', 'tai', 'bangsat']) {
      expect(isBlockedName(bad), bad).toBe(true);
    }
    for (const ok of ['Kasur', 'Masuk', 'Pantai', 'Glass', 'Essex', 'Budi', 'Taiga']) {
      expect(isBlockedName(ok), ok).toBe(false);
    }
  });

  it('suggests valid random names', () => {
    const rand = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const name = randomName(rand);
      expect(nameProblem(name), name).toBeNull();
    }
  });
});

describe('firestore rest', () => {
  it('builds paths for both boards', () => {
    expect(parentPath('all', '2026-11-24')).toBe('');
    expect(parentPath('daily', '2026-11-24')).toBe('/daily/2026-11-24');
    expect(entryPath('all', '2026-11-24', 'u1')).toBe('scores/u1');
    expect(entryPath('daily', '2026-11-24', 'u1')).toBe('daily/2026-11-24/scores/u1');
  });

  it('writes the name, a whole score and the server time', () => {
    const body = writeBody('projects/p/databases/(default)/documents/scores/u1', 'Budi', 512.9) as {
      writes: { update: { fields: { score: { integerValue: string } } }; updateTransforms: unknown[] }[];
    };
    expect(body.writes[0].update.fields.score.integerValue).toBe('512');
    expect(body.writes[0].updateTransforms).toEqual([{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]);
    expect(JSON.stringify(aboveQuery(300))).toContain('"integerValue":"300"');
  });

  it('reads query and count answers, ignoring junk', () => {
    const rows = [
      { document: { name: 'projects/p/databases/(default)/documents/scores/abc', fields: { name: { stringValue: 'Ann' }, score: { integerValue: '900' } } } },
      { document: { name: 'x/scores/def', fields: { name: { stringValue: 'Bo' }, score: { integerValue: '450' } } } },
      { document: { name: 'x/scores/bad', fields: { score: { integerValue: '1' } } } },
      { readTime: '2026-11-24T00:00:00Z' },
    ];
    expect(decodeTop(rows)).toEqual([
      { uid: 'abc', name: 'Ann', score: 900 },
      { uid: 'def', name: 'Bo', score: 450 },
    ]);
    expect(decodeTop([{ readTime: 'x' }])).toEqual([]);
    expect(decodeTop(null)).toEqual([]);
    expect(decodeCount([{ result: { aggregateFields: { n: { integerValue: '12' } } } }])).toBe(12);
    expect(decodeCount([{}])).toBeNull();
  });
});

describe('save data for the board and coaching', () => {
  it('keeps the name, coaching counts, sync state and sign-in', () => {
    const store = memoryStore();
    const a = new SaveData(store);
    expect(a.name).toBeNull();
    expect(a.taught('dog')).toBe(0);
    expect(a.synced).toEqual({ best: 0, daily: { date: '', best: 0 } });
    expect(a.auth).toBeNull();
    a.name = 'Budi';
    a.markTaught('dog');
    a.markTaught('dog');
    a.markTaught('bird');
    a.synced = { best: 300, daily: { date: '2026-11-24', best: 120 } };
    a.auth = { uid: 'u1', refreshToken: 'r', idToken: 'i', expiresAt: 5 };
    const b = new SaveData(store);
    expect(b.name).toBe('Budi');
    expect(b.taught('dog')).toBe(2);
    expect(b.taught('bird')).toBe(1);
    expect(b.taught('carDoor')).toBe(0);
    expect(b.synced.daily.best).toBe(120);
    expect(b.auth?.uid).toBe('u1');
    b.resetBests();
    expect(b.name).toBe('Budi');
    expect(b.synced.best).toBe(300);
  });
});
