/**
 * Player names for the online top scorer board. Pure logic so it can be unit tested. The same
 * limits are enforced by the Firestore rules (firestore.rules), so a modified client cannot post
 * anything else.
 */

export const NAME_MIN = 2;
export const NAME_MAX = 12;

/** Letters, digits, space, dot, underscore and hyphen (same pattern as firestore.rules). */
const ALLOWED = /^[A-Za-z0-9 ._-]+$/;

export type NameProblem = 'tooShort' | 'badChars' | 'blocked';

/** Trims, collapses inner spaces and cuts to the maximum length. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
}

/** What is wrong with a cleaned name, or null when it can be used. */
export function nameProblem(name: string): NameProblem | null {
  if (name.length < NAME_MIN) return 'tooShort';
  if (!ALLOWED.test(name)) return 'badChars';
  if (isBlockedName(name)) return 'blocked';
  return null;
}

/**
 * Words that may not appear anywhere in a name (English and Indonesian). Checked after removing
 * separators and undoing common digit swaps, so "f.u_c-k" and "4nj1ng" are caught too.
 */
const BLOCKED_PARTS = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'nigg', 'fagg', 'asshole', 'porn', 'rape',
  'nazi', 'hitler', 'whore', 'slut', 'penis', 'vagina',
  'anjing', 'anjir', 'anjg', 'bangsat', 'kontol', 'memek', 'ngentot', 'ngewe', 'jancok', 'jancuk',
  'goblok', 'tolol', 'kampret', 'bajingan', 'keparat', 'pepek', 'lonte', 'pelacur', 'bencong',
  'tetek', 'jembut', 'itil', 'coli', 'perek',
];

/** Short words that are only blocked as a whole word (they hide inside normal words otherwise). */
const BLOCKED_WORDS = ['ass', 'sex', 'fag', 'asu', 'tai', 'babi', 'bego', 'puki', 'kntl', 'mmk', 'jnck', 'ngtd', 'gblk'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g' };

function unleet(s: string): string {
  return s.replace(/[0-9]/g, (d) => LEET[d] ?? d);
}

export function isBlockedName(name: string): boolean {
  const lower = name.toLowerCase();
  const squashed = unleet(lower.replace(/[^a-z0-9]/g, ''));
  if (BLOCKED_PARTS.some((w) => squashed.includes(w))) return true;
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean).map(unleet);
  return words.some((w) => BLOCKED_WORDS.includes(w));
}
