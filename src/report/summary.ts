import { createObjectCsvWriter } from 'csv-writer';
import * as fs from 'fs';
import * as path from 'path';
import { TableCompareResult, SummaryEntry, TableListDiff } from '../types';
import { buildSummaryEntries } from './console';
import { logger } from '../utils/logger';

const OUTPUT_DIR = path.resolve(process.cwd(), 'output');

// ---------------------------------------------------------------------------
// Write aggregated summary across all tables (JSON + CSV)
// ---------------------------------------------------------------------------
export async function writeSummary(
  tableListDiff: TableListDiff,
  results: TableCompareResult[],
): Promise<void> {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const entries = buildSummaryEntries(results);

  // ---- JSON ---------------------------------------------------------------
  const jsonPayload = {
    generatedAt: new Date().toISOString(),
    tablesOnlyInOld: tableListDiff.onlyInOld,
    tablesOnlyInNew: tableListDiff.onlyInNew,
    tables: entries,
    totals: aggregateTotals(entries),
  };

  const jsonPath = path.join(OUTPUT_DIR, 'summary.json');
  fs.writeFileSync(jsonPath, JSON.stringify(jsonPayload, null, 2), 'utf-8');
  logger.info(`Summary JSON → ${jsonPath}`);

  // ---- CSV ----------------------------------------------------------------
  const csvPath = path.join(OUTPUT_DIR, 'summary.csv');
  const writer = createObjectCsvWriter({
    path: csvPath,
    header: [
      { id: 'table', title: 'Table' },
      { id: 'oldRowCount', title: 'Old Row Count' },
      { id: 'newRowCount', title: 'New Row Count' },
      { id: 'countDelta', title: 'Count Delta' },
      { id: 'missingInNew', title: 'Missing in New' },
      { id: 'extraInNew', title: 'Extra in New' },
      { id: 'mismatched', title: 'Mismatched' },
      { id: 'columnsOnlyInOld', title: 'Cols Only in Old' },
      { id: 'columnsOnlyInNew', title: 'Cols Only in New' },
      { id: 'columnTypeMismatches', title: 'Type Mismatches' },
    ],
  });
  await writer.writeRecords(entries);
  logger.info(`Summary CSV  → ${csvPath}`);
}

// ---------------------------------------------------------------------------
// Aggregate totals
// ---------------------------------------------------------------------------
function aggregateTotals(entries: SummaryEntry[]) {
  return entries.reduce(
    (acc, e) => ({
      totalTables: acc.totalTables + 1,
      totalMissing: acc.totalMissing + e.missingInNew,
      totalExtra: acc.totalExtra + e.extraInNew,
      totalMismatched: acc.totalMismatched + e.mismatched,
    }),
    { totalTables: 0, totalMissing: 0, totalExtra: 0, totalMismatched: 0 },
  );
}
