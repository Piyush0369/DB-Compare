import { DbPool } from '../db/connection';
import { fetchBatch, getPrimaryKey, getColumns } from '../db/query';
import { RowDiffEntry } from '../types';
import { DEFAULT_IGNORE_COLUMNS, TABLE_OVERRIDES } from '../config/tableConfig';
import { logger } from '../utils/logger';

// ---------------------------------------------------------------------------
// Compare rows of a single table between oldDb and newDb (batch-processed)
// ---------------------------------------------------------------------------
export async function compareRows(
  oldPool: DbPool,
  newPool: DbPool,
  table: string,
  batchSize: number,
): Promise<{
  primaryKey: string[];
  missingInNew: RowDiffEntry[];
  extraInNew: RowDiffEntry[];
  mismatched: RowDiffEntry[];
}> {
  const primaryKey = await getPrimaryKey(oldPool, table);
  logger.info(`[${table}] Using primary key: ${primaryKey.join(', ')}`);

  // Build the set of columns to ignore
  const tableOverride = TABLE_OVERRIDES[table];
  const ignoreSet = new Set([
    ...DEFAULT_IGNORE_COLUMNS,
    ...(tableOverride?.ignoreColumns ?? []),
  ]);

  // Determine comparable columns (present in both DBs, not ignored)
  const [oldCols, newCols] = await Promise.all([
    getColumns(oldPool, table),
    getColumns(newPool, table),
  ]);
  const newColNames = new Set(newCols.map((c) => c.columnName));
  const compareCols = oldCols
    .map((c) => c.columnName)
    .filter((name) => newColNames.has(name) && !ignoreSet.has(name));

  // ---- Fetch all rows from both sides in batches and build maps ----------

  const oldMap = await fetchAllRows(oldPool, table, primaryKey, batchSize);
  const newMap = await fetchAllRows(newPool, table, primaryKey, batchSize);

  logger.info(`[${table}] Fetched ${oldMap.size} old rows, ${newMap.size} new rows`);

  // ---- Diff --------------------------------------------------------------

  const missingInNew: RowDiffEntry[] = [];
  const mismatched: RowDiffEntry[] = [];

  for (const [key, oldRow] of oldMap) {
    const newRow = newMap.get(key);
    if (!newRow) {
      missingInNew.push({
        primaryKeyValues: extractPkValues(oldRow, primaryKey),
        type: 'missing_in_new',
        rowData: oldRow,
      });
      continue;
    }

    // Compare non-ignored columns
    const diffs: RowDiffEntry['differences'] = [];
    for (const col of compareCols) {
      const oldVal = normalise(oldRow[col]);
      const newVal = normalise(newRow[col]);
      if (oldVal !== newVal) {
        diffs.push({ column: col, oldValue: oldRow[col], newValue: newRow[col] });
      }
    }
    if (diffs.length > 0) {
      mismatched.push({
        primaryKeyValues: extractPkValues(oldRow, primaryKey),
        type: 'mismatched',
        differences: diffs,
        rowData: oldRow,
      });
    }
  }

  const extraInNew: RowDiffEntry[] = [];
  for (const [key, newRow] of newMap) {
    if (!oldMap.has(key)) {
      extraInNew.push({
        primaryKeyValues: extractPkValues(newRow, primaryKey),
        type: 'extra_in_new',
        rowData: newRow,
      });
    }
  }

  logger.info(
    `[${table}] Diff — missing: ${missingInNew.length}, extra: ${extraInNew.length}, mismatched: ${mismatched.length}`,
  );

  return { primaryKey, missingInNew, extraInNew, mismatched };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Fetch all rows of a table into a Map keyed by stringified primary key */
async function fetchAllRows(
  pool: DbPool,
  table: string,
  primaryKey: string[],
  batchSize: number,
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  let offset = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const batch = await fetchBatch(pool, table, primaryKey, offset, batchSize);
    if (batch.length === 0) break;

    for (const row of batch) {
      const key = buildKey(row, primaryKey);
      map.set(key, row);
    }

    offset += batch.length;
    if (batch.length < batchSize) break; // last page
  }

  return map;
}

/** Build a composite-key-safe string for a row */
function buildKey(row: Record<string, unknown>, primaryKey: string[]): string {
  if (primaryKey.length === 1) {
    return String(row[primaryKey[0]]);
  }
  return JSON.stringify(primaryKey.map((k) => row[k]));
}

/** Extract primary key column values as an object */
function extractPkValues(row: Record<string, unknown>, primaryKey: string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const k of primaryKey) {
    result[k] = row[k];
  }
  return result;
}

/** Normalise a value so that Date, Buffer, BigInt etc. can be compared as strings */
function normalise(val: unknown): string {
  if (val === null || val === undefined) return '<NULL>';
  if (val instanceof Date) return val.toISOString();
  if (Buffer.isBuffer(val)) return val.toString('hex');
  if (typeof val === 'bigint') return val.toString();
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}
