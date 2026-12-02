import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { PLAYERS_URL, playersLine, readMilestone } from '../online/players';
import { SaveData, type KeyValueStore } from './saveData';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('player count on Home', () => {
  it('reads from the owner report site over https', () => {
    expect(PLAYERS_URL).toBe('https://laporan-game.pages.dev/api/pemain?game=dont-spill-the-coffee');
  });

  it('accepts only whole numbers from 100 up', () => {
    expect(readMilestone(400)).toBe(400);
    expect(readMilestone(1000)).toBe(1000);
    expect(readMilestone(0)).toBe(0);
    expect(readMilestone(99)).toBe(0);
    expect(readMilestone(450.5)).toBe(0);
    expect(readMilestone('400')).toBe(0);
    expect(readMilestone(null)).toBe(0);
  });

  it('writes the line in both languages with their own thousands separator', () => {
    expect(playersLine(0, 'en')).toBe('');
    expect(playersLine(400, 'en')).toBe('Played by 400+ people');
    expect(playersLine(2000, 'en')).toBe('Played by 2,000+ people');
    expect(playersLine(400, 'id')).toBe('Sudah dimainkan 400+ orang');
    expect(playersLine(2000, 'id')).toBe('Sudah dimainkan 2.000+ orang');
    expect(t('playedBy', { count: '1,000' }, 'en')).toBe('Played by 1,000+ people');
  });

  it('keeps the last number on the device and never lowers it', () => {
    const s = new SaveData(memoryStore());
    expect(s.players).toBe(0);
    s.players = 400;
    expect(s.players).toBe(400);
    s.players = 100;
    expect(s.players).toBe(400);
    s.players = 500;
    expect(s.players).toBe(500);
  });
});
