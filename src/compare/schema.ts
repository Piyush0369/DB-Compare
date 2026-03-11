import { DbPool } from '../db/connection';
import { getTables, getColumns } from '../db/query';
import { TableListDiff, SchemaDiff, ColumnInfo } from '../types';
import { logger } from '../utils/logger';

// ---------------------------------------------------------------------------
// Compare the list of tables present in both databases
// ---------------------------------------------------------------------------
export async function compareTableLists(
  oldPool: DbPool,
  newPool: DbPool,
): Promise<TableListDiff> {
  const [oldTables, newTables] = await Promise.all([
    getTables(oldPool),
    getTables(newPool),
  ]);

  const oldSet = new Set(oldTables);
  const newSet = new Set(newTables);

  const common = oldTables.filter((t) => newSet.has(t));
  const onlyInOld = oldTables.filter((t) => !newSet.has(t));
  const onlyInNew = newTables.filter((t) => !oldSet.has(t));

  if (onlyInOld.length > 0) {
    logger.warn(`Tables only in oldDb: ${onlyInOld.join(', ')}`);
  }
  if (onlyInNew.length > 0) {
    logger.warn(`Tables only in newDb: ${onlyInNew.join(', ')}`);
  }
  logger.info(`Common tables: ${common.length}`);

  return { common, onlyInOld, onlyInNew };
}

// ---------------------------------------------------------------------------
// Compare column schemas for a single table across both databases
// ---------------------------------------------------------------------------
export async function compareTableSchema(
  oldPool: DbPool,
  newPool: DbPool,
  table: string,
): Promise<SchemaDiff> {
  const [oldCols, newCols] = await Promise.all([
    getColumns(oldPool, table),
    getColumns(newPool, table),
  ]);

  const oldMap = new Map<string, ColumnInfo>();
  const newMap = new Map<string, ColumnInfo>();
  for (const c of oldCols) oldMap.set(c.columnName, c);
  for (const c of newCols) newMap.set(c.columnName, c);

  const onlyInOld = oldCols
    .filter((c) => !newMap.has(c.columnName))
    .map((c) => c.columnName);

  const onlyInNew = newCols
    .filter((c) => !oldMap.has(c.columnName))
    .map((c) => c.columnName);

  const typeMismatches: SchemaDiff['typeMismatches'] = [];
  for (const c of oldCols) {
    const nc = newMap.get(c.columnName);
    if (nc && c.dataType !== nc.dataType) {
      typeMismatches.push({
        column: c.columnName,
        oldType: c.dataType,
        newType: nc.dataType,
      });
    }
  }

  return { table, onlyInOld, onlyInNew, typeMismatches };
}
