/**
 * Request bodies and response parsing for the Firestore REST API. Pure functions, no fetch, so
 * they can be unit tested. Data layout (see firestore.rules):
 *   scores/{uid}                 all-time best per player: { name, score, updatedAt }
 *   daily/{YYYY-MM-DD}/scores/{uid}  best normal run of that local day (the TODAY board; the path
 *                                    is from the daily challenge it replaced in 1.5.0)
 */

export type Board = 'all' | 'today';

export interface Entry {
  uid: string;
  name: string;
  score: number;
}

/** Document path (relative to `.../documents`) of the collection's parent: '' or '/daily/DATE'. */
export function parentPath(board: Board, date: string): string {
  return board === 'all' ? '' : `/daily/${date}`;
}

/** Document path of one player's entry, relative to `.../documents/`. */
export function entryPath(board: Board, date: string, uid: string): string {
  return board === 'all' ? `scores/${uid}` : `daily/${date}/scores/${uid}`;
}

/** Top `limit` entries, best first. */
export function topQuery(limit: number): unknown {
  return {
    structuredQuery: {
      from: [{ collectionId: 'scores' }],
      orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }],
      limit,
    },
  };
}

/** Count of entries with a higher score than `score` (rank = count + 1). */
export function aboveQuery(score: number): unknown {
  return {
    structuredAggregationQuery: {
      structuredQuery: {
        from: [{ collectionId: 'scores' }],
        where: {
          fieldFilter: { field: { fieldPath: 'score' }, op: 'GREATER_THAN', value: { integerValue: String(score) } },
        },
      },
      aggregations: [{ alias: 'n', count: {} }],
    },
  };
}

/** A commit that sets name and score and stamps updatedAt with the server time. */
export function writeBody(docName: string, name: string, score: number): unknown {
  return {
    writes: [
      {
        update: {
          name: docName,
          fields: { name: { stringValue: name }, score: { integerValue: String(Math.floor(score)) } },
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
  };
}

interface RestDocument {
  name?: unknown;
  fields?: Record<string, { stringValue?: unknown; integerValue?: unknown }>;
}

/** One document into an entry, or null if it does not look like one. */
export function decodeDocument(value: unknown): Entry | null {
  const doc = value as RestDocument | null | undefined;
  if (!doc || typeof doc.name !== 'string') return null;
  const name = doc.fields?.name?.stringValue;
  const score = Number(doc.fields?.score?.integerValue);
  if (typeof name !== 'string' || !Number.isFinite(score)) return null;
  return { uid: doc.name.slice(doc.name.lastIndexOf('/') + 1), name, score };
}

/** runQuery returns one row per document (and a row without a document when empty). */
export function decodeTop(rows: unknown): Entry[] {
  if (!Array.isArray(rows)) return [];
  const entries: Entry[] = [];
  for (const row of rows as { document?: RestDocument }[]) {
    const entry = decodeDocument(row?.document);
    if (entry) entries.push(entry);
  }
  return entries;
}

/** runAggregationQuery count result, or null if missing. */
export function decodeCount(rows: unknown): number | null {
  if (!Array.isArray(rows)) return null;
  const value = (rows[0] as { result?: { aggregateFields?: { n?: { integerValue?: unknown } } } } | undefined)?.result
    ?.aggregateFields?.n?.integerValue;
  const n = Number(value);
  return value !== undefined && Number.isFinite(n) ? n : null;
}
