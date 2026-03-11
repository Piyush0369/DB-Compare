import { loadConfig } from './config/env';
import { createPools, DbPool } from './db/connection';
import { compareTableLists, compareTableSchema } from './compare/schema';
import { compareRowCounts } from './compare/rowCount';
import { compareRows } from './compare/rows';
import { printConsoleReport } from './report/console';
import { writeTableCsvs } from './report/csv';
import { writeSummary } from './report/summary';
import { TableCompareResult } from './types';
import { logger } from './utils/logger';

// ---------------------------------------------------------------------------
// Main orchestrator
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  logger.info('Loading configuration…');
  const config = loadConfig();
  logger.info(`DB type: ${config.dbType} | Batch size: ${config.batchSize}`);
  logger.info(`Old DB: ${config.oldDb.host}:${config.oldDb.port}/${config.oldDb.database}`);
  logger.info(`New DB: ${config.newDb.host}:${config.newDb.port}/${config.newDb.database}`);

  let oldPool: DbPool | undefined;
  let newPool: DbPool | undefined;

  try {
    // ---- Connect ----------------------------------------------------------
    logger.info('Creating connection pools…');
    const pools = createPools(config);
    oldPool = pools.oldPool;
    newPool = pools.newPool;

    // ---- Compare table lists ----------------------------------------------
    logger.info('Comparing table lists…');
    const tableListDiff = await compareTableLists(oldPool, newPool);

    if (tableListDiff.common.length === 0) {
      logger.warn('No common tables found — nothing to compare.');
      return;
    }

    // ---- Iterate common tables --------------------------------------------
    const results: TableCompareResult[] = [];

    for (const table of tableListDiff.common) {
      logger.info(`\n${'─'.repeat(60)}`);
      logger.info(`Comparing table: ${table}`);

      // Schema diff
      const schemaDiff = await compareTableSchema(oldPool, newPool, table);

      // Row count diff
      const rowCountDiff = await compareRowCounts(oldPool, newPool, table);

      // Row-level diff (batched)
      const { primaryKey, missingInNew, extraInNew, mismatched } =
        await compareRows(oldPool, newPool, table, config.batchSize);

      results.push({
        table,
        primaryKey,
        rowCountDiff,
        schemaDiff,
        missingInNew,
        extraInNew,
        mismatched,
      });
    }

    // ---- Reporting --------------------------------------------------------
    logger.info('\n' + '═'.repeat(60));
    logger.info('Generating reports…');

    printConsoleReport(tableListDiff, results);
    await writeTableCsvs(results);
    await writeSummary(tableListDiff, results);

    logger.info('Comparison complete.');
  } catch (error) {
    logger.error(`Fatal error: ${error instanceof Error ? error.message : String(error)}`);
    if (error instanceof Error && error.stack) {
      logger.error(error.stack);
    }
    process.exitCode = 1;
  } finally {
    // ---- Cleanup ----------------------------------------------------------
    if (oldPool) {
      await oldPool.close().catch((e) => logger.error(`Error closing oldDb pool: ${e}`));
    }
    if (newPool) {
      await newPool.close().catch((e) => logger.error(`Error closing newDb pool: ${e}`));
    }
  }
}

main();
