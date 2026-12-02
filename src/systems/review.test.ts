import { describe, expect, it } from 'vitest';
import { t, type TextKey } from '../i18n';
import { REVIEW_GAME, REVIEW_NAME_MAX, REVIEW_TEXT_MAX, isScore, reviewBody, reviewOutcome, type ReviewDraft } from '../online/review';
import { SaveData, type KeyValueStore } from './saveData';

const META = { device: 'abcdefghij0123456789', version: '1.3.0', lang: 'id', website: '' };

const REVIEW_KEYS: TextKey[] = [
  'reviewWrite',
  'reviewEdit',
  'reviewTitle',
  'reviewScore',
  'reviewText',
  'reviewTextPlaceholder',
  'reviewName',
  'reviewNamePlaceholder',
  'reviewAnonymous',
  'reviewNote',
  'reviewSend',
  'reviewCancel',
  'reviewNoScore',
  'reviewOffline',
  'reviewFailed',
  'reviewBusy',
  'reviewThanks',
];

function draft(over: Partial<ReviewDraft> = {}): ReviewDraft {
  return { score: 8, text: '', name: 'Budi', anonymous: false, ...over };
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('review body', () => {
  it('has exactly the fields the server reads, trimmed', () => {
    const body = reviewBody(draft({ text: '  Fun!\r\nMore obstacles please.  ', name: '  Budi   Santoso ' }), META);
    expect(body).toEqual({
      game: REVIEW_GAME,
      device: META.device,
      score: 8,
      text: 'Fun!\nMore obstacles please.',
      name: 'Budi Santoso',
      anonymous: false,
      version: '1.3.0',
      lang: 'id',
      website: '',
    });
  });

  it('cuts text and name to the server limits', () => {
    const body = reviewBody(draft({ text: 'x'.repeat(REVIEW_TEXT_MAX + 50), name: 'n'.repeat(REVIEW_NAME_MAX + 5) }), META);
    expect(body?.text).toHaveLength(REVIEW_TEXT_MAX);
    expect(body?.name).toHaveLength(REVIEW_NAME_MAX);
  });

  it('keeps a full review under the 8 KB the server accepts', () => {
    const body = reviewBody(draft({ text: '"'.repeat(REVIEW_TEXT_MAX), name: '"'.repeat(REVIEW_NAME_MAX) }), META);
    expect(new TextEncoder().encode(JSON.stringify(body)).length).toBeLessThan(8192);
  });

  it('drops the name when sent anonymously', () => {
    const body = reviewBody(draft({ anonymous: true, name: 'Budi' }), META);
    expect(body?.name).toBe('');
    expect(body?.anonymous).toBe(true);
  });

  it('passes the honeypot through', () => {
    expect(reviewBody(draft(), { ...META, website: 'spam.example' })?.website).toBe('spam.example');
  });

  it('needs a whole score from 1 to 10', () => {
    expect(reviewBody(draft({ score: null }), META)).toBeNull();
    for (const bad of [0, 11, 7.5, Number.NaN, -1]) expect(reviewBody(draft({ score: bad }), META), String(bad)).toBeNull();
    expect(reviewBody(draft({ score: 1 }), META)?.score).toBe(1);
    expect(reviewBody(draft({ score: 10 }), META)?.score).toBe(10);
    expect(isScore('5')).toBe(false);
  });
});

describe('review outcome', () => {
  it('maps the server answer', () => {
    expect(reviewOutcome(204)).toBe('sent');
    expect(reviewOutcome(429)).toBe('busy');
    for (const status of [200, 400, 403, 413, 500, 0]) expect(reviewOutcome(status), String(status)).toBe('failed');
  });

  it('treats a thrown fetch as could not send, or offline when the browser says so', () => {
    expect(reviewOutcome(null)).toBe('failed');
    expect(reviewOutcome(null, true)).toBe('failed');
    expect(reviewOutcome(null, false)).toBe('offline');
  });
});

describe('saved review', () => {
  it('starts empty and remembers the last sent review', () => {
    const store = memoryStore();
    const a = new SaveData(store);
    expect(a.review).toBeNull();
    a.review = { score: 9, text: 'Nice', name: '', anonymous: true };
    expect(store.data.has('dstc:review')).toBe(true);
    expect(new SaveData(store).review).toEqual({ score: 9, text: 'Nice', name: '', anonymous: true });
  });

  it('ignores broken data', () => {
    const store = memoryStore();
    store.data.set('dstc:review', JSON.stringify({ score: 12, text: 'x' }));
    expect(new SaveData(store).review).toBeNull();
    store.data.set('dstc:review', '{not json');
    expect(new SaveData(store).review).toBeNull();
    store.data.set('dstc:review', JSON.stringify({ score: 4, text: 5, name: null }));
    expect(new SaveData(store).review).toEqual({ score: 4, text: '', name: '', anonymous: false });
  });
});

describe('review text', () => {
  it('exists in both languages without the dashes the owner does not want', () => {
    for (const lang of ['en', 'id'] as const) {
      for (const key of REVIEW_KEYS) {
        const text = t(key, {}, lang);
        expect(text.length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(text, `${lang} ${key}`).not.toMatch(/[\u2013\u2014]/);
      }
    }
    expect(t('reviewWrite', {}, 'id')).toBe('TULIS REVIEW');
  });
});
