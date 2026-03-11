import { DbPool } from '../db/connection';
import { getRowCount } from '../db/query';
import { RowCountDiff } from '../types';
import { logger } from '../utils/logger';

// ---------------------------------------------------------------------------
// Compare row counts for a single table
// ---------------------------------------------------------------------------
export async function compareRowCounts(
  oldPool: DbPool,
  newPool: DbPool,
  table: string,
): Promise<RowCountDiff> {
  const [oldCount, newCount] = await Promise.all([
    getRowCount(oldPool, table),
    getRowCount(newPool, table),
  ]);

  const delta = newCount - oldCount;

  if (delta !== 0) {
    logger.info(
      `[${table}] Row count — old: ${oldCount}, new: ${newCount} (delta: ${delta > 0 ? '+' : ''}${delta})`,
    );
  } else {
    logger.info(`[${table}] Row count — ${oldCount} (identical)`);
  }

  return { table, oldCount, newCount, delta };
}
