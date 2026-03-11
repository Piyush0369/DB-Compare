import { createObjectCsvWriter } from 'csv-writer';
import * as fs from 'fs';
import * as path from 'path';
import { TableCompareResult, RowDiffEntry } from '../types';
import { logger } from '../utils/logger';

const OUTPUT_DIR = path.resolve(process.cwd(), 'output');

// ---------------------------------------------------------------------------
// Write per-table CSV files for missing / extra / mismatched rows
// ---------------------------------------------------------------------------
export async function writeTableCsvs(results: TableCompareResult[]): Promise<void> {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const r of results) {
    if (r.missingInNew.length > 0) {
      await writeDiffCsv(r.table, 'missing', r.missingInNew);
    }
    if (r.extraInNew.length > 0) {
      await writeDiffCsv(r.table, 'extra', r.extraInNew);
    }
    if (r.mismatched.length > 0) {
      await writeMismatchCsv(r.table, r.mismatched);
    }
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function writeDiffCsv(
  table: string,
  kind: 'missing' | 'extra',
  entries: RowDiffEntry[],
): Promise<void> {
  if (entries.length === 0) return;

  const filePath = path.join(OUTPUT_DIR, `${table}_${kind}.csv`);
  const headers = Object.keys(entries[0].rowData).map((col) => ({ id: col, title: col }));

  const writer = createObjectCsvWriter({ path: filePath, header: headers });
  const records = entries.map((e) => serialiseRow(e.rowData));
  await writer.writeRecords(records);

  logger.info(`Wrote ${entries.length} ${kind} rows → ${filePath}`);
}

async function writeMismatchCsv(
  table: string,
  entries: RowDiffEntry[],
): Promise<void> {
  if (entries.length === 0) return;

  const filePath = path.join(OUTPUT_DIR, `${table}_mismatched.csv`);

  // Build one row per mismatch: pk columns + column + oldValue + newValue
  const pkCols = Object.keys(entries[0].primaryKeyValues);
  const headers = [
    ...pkCols.map((c) => ({ id: c, title: c })),
    { id: 'column', title: 'column' },
    { id: 'oldValue', title: 'oldValue' },
    { id: 'newValue', title: 'newValue' },
  ];

  const records: Record<string, unknown>[] = [];
  for (const e of entries) {
    for (const d of e.differences ?? []) {
      records.push({
        ...serialiseRow(e.primaryKeyValues),
        column: d.column,
        oldValue: serialiseValue(d.oldValue),
        newValue: serialiseValue(d.newValue),
      });
    }
  }

  const writer = createObjectCsvWriter({ path: filePath, header: headers });
  await writer.writeRecords(records);

  logger.info(`Wrote ${records.length} mismatched diffs → ${filePath}`);
}

function serialiseRow(row: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = serialiseValue(v);
  }
  return out;
}

function serialiseValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  if (Buffer.isBuffer(val)) return val.toString('hex');
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}
