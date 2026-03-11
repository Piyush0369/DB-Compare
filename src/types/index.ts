// ---------------------------------------------------------------------------
// Shared TypeScript interfaces for the DB Compare utility
// ---------------------------------------------------------------------------

/** Supported database engines */
export type DbType = 'mysql' | 'postgres';

/** Connection configuration for a single database */
export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/** Application-wide configuration */
export interface AppConfig {
  dbType: DbType;
  oldDb: DbConfig;
  newDb: DbConfig;
  batchSize: number;
}

/** Per-table overrides for comparison behaviour */
export interface TableOverride {
  /** Column(s) that form the primary key. Auto-detected if omitted. */
  primaryKey?: string[];
  /** Extra columns to ignore during value comparison (on top of global defaults). */
  ignoreColumns?: string[];
}

/** Column metadata returned from information_schema */
export interface ColumnInfo {
  columnName: string;
  dataType: string;
  isNullable: string;
  columnDefault: string | null;
  characterMaximumLength: number | null;
  numericPrecision: number | null;
}

/** Difference between schemas of the same table across two databases */
export interface SchemaDiff {
  table: string;
  onlyInOld: string[];   // columns only in oldDb
  onlyInNew: string[];   // columns only in newDb
  typeMismatches: {
    column: string;
    oldType: string;
    newType: string;
  }[];
}

/** High-level result for the table-list comparison */
export interface TableListDiff {
  common: string[];
  onlyInOld: string[];
  onlyInNew: string[];
}

/** Row-count comparison for a single table */
export interface RowCountDiff {
  table: string;
  oldCount: number;
  newCount: number;
  delta: number;
}

/** A single row that is missing, extra, or mismatched */
export interface RowDiffEntry {
  primaryKeyValues: Record<string, unknown>;
  type: 'missing_in_new' | 'extra_in_new' | 'mismatched';
  /** Only populated when type === 'mismatched' */
  differences?: {
    column: string;
    oldValue: unknown;
    newValue: unknown;
  }[];
  /** Full row data from oldDb (missing / mismatched) or newDb (extra) */
  rowData: Record<string, unknown>;
}

/** Aggregate comparison result for one table */
export interface TableCompareResult {
  table: string;
  primaryKey: string[];
  rowCountDiff: RowCountDiff;
  schemaDiff: SchemaDiff;
  missingInNew: RowDiffEntry[];
  extraInNew: RowDiffEntry[];
  mismatched: RowDiffEntry[];
}

/** Final summary entry written to summary.json / summary.csv */
export interface SummaryEntry {
  table: string;
  oldRowCount: number;
  newRowCount: number;
  countDelta: number;
  missingInNew: number;
  extraInNew: number;
  mismatched: number;
  columnsOnlyInOld: number;
  columnsOnlyInNew: number;
  columnTypeMismatches: number;
}
