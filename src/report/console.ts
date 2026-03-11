import { TableCompareResult, SummaryEntry, TableListDiff } from '../types';

// ---------------------------------------------------------------------------
// Pretty-print the full comparison result to stdout
// ---------------------------------------------------------------------------
export function printConsoleReport(
  tableListDiff: TableListDiff,
  results: TableCompareResult[],
): void {
  const divider = '═'.repeat(80);
  const thinDiv = '─'.repeat(80);

  console.log(`\n${divider}`);
  console.log('  DATABASE COMPARISON REPORT');
  console.log(divider);

  // ---- Table list overview ------------------------------------------------
  console.log(`\n  Common tables:        ${tableListDiff.common.length}`);
  if (tableListDiff.onlyInOld.length > 0) {
    console.log(`  Only in oldDb (${tableListDiff.onlyInOld.length}):   ${tableListDiff.onlyInOld.join(', ')}`);
  }
  if (tableListDiff.onlyInNew.length > 0) {
    console.log(`  Only in newDb (${tableListDiff.onlyInNew.length}):   ${tableListDiff.onlyInNew.join(', ')}`);
  }

  // ---- Per-table summary --------------------------------------------------
  console.log(`\n${thinDiv}`);
  console.log(
    padRight('  Table', 30) +
    padRight('Old Rows', 12) +
    padRight('New Rows', 12) +
    padRight('Missing', 10) +
    padRight('Extra', 10) +
    padRight('Mismatched', 12),
  );
  console.log(thinDiv);

  let totalMissing = 0;
  let totalExtra = 0;
  let totalMismatched = 0;

  for (const r of results) {
    totalMissing += r.missingInNew.length;
    totalExtra += r.extraInNew.length;
    totalMismatched += r.mismatched.length;

    const marker =
      r.missingInNew.length + r.extraInNew.length + r.mismatched.length > 0
        ? ' ⚠'
        : ' ✓';

    console.log(
      padRight(`  ${r.table}`, 30) +
      padRight(String(r.rowCountDiff.oldCount), 12) +
      padRight(String(r.rowCountDiff.newCount), 12) +
      padRight(String(r.missingInNew.length), 10) +
      padRight(String(r.extraInNew.length), 10) +
      padRight(String(r.mismatched.length), 12) +
      marker,
    );

    // Schema issues
    const sd = r.schemaDiff;
    if (sd.onlyInOld.length > 0) {
      console.log(`    ↳ columns only in oldDb: ${sd.onlyInOld.join(', ')}`);
    }
    if (sd.onlyInNew.length > 0) {
      console.log(`    ↳ columns only in newDb: ${sd.onlyInNew.join(', ')}`);
    }
    for (const tm of sd.typeMismatches) {
      console.log(`    ↳ type mismatch: ${tm.column} (${tm.oldType} → ${tm.newType})`);
    }
  }

  console.log(thinDiv);
  console.log(
    padRight('  TOTAL', 30) +
    padRight('', 12) +
    padRight('', 12) +
    padRight(String(totalMissing), 10) +
    padRight(String(totalExtra), 10) +
    padRight(String(totalMismatched), 12),
  );
  console.log(`${divider}\n`);
}

/** Build summary entries from results (reused by CSV/JSON reports) */
export function buildSummaryEntries(results: TableCompareResult[]): SummaryEntry[] {
  return results.map((r) => ({
    table: r.table,
    oldRowCount: r.rowCountDiff.oldCount,
    newRowCount: r.rowCountDiff.newCount,
    countDelta: r.rowCountDiff.delta,
    missingInNew: r.missingInNew.length,
    extraInNew: r.extraInNew.length,
    mismatched: r.mismatched.length,
    columnsOnlyInOld: r.schemaDiff.onlyInOld.length,
    columnsOnlyInNew: r.schemaDiff.onlyInNew.length,
    columnTypeMismatches: r.schemaDiff.typeMismatches.length,
  }));
}

function padRight(str: string, len: number): string {
  return str.length >= len ? str : str + ' '.repeat(len - str.length);
}
