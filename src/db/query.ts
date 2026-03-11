import { DbPool } from './connection';
import { ColumnInfo } from '../types';
import { TABLE_OVERRIDES } from '../config/tableConfig';

// ---------------------------------------------------------------------------
// List all user tables in a database
// ---------------------------------------------------------------------------
export async function getTables(pool: DbPool): Promise<string[]> {
  if (pool.type === 'mysql') {
    const rows = await pool.query(
      `SELECT TABLE_NAME AS tableName
         FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_TYPE = 'BASE TABLE'
        ORDER BY TABLE_NAME`,
    );
    return rows.map((r) => r.tableName as string);
  }

  // PostgreSQL
  const rows = await pool.query(
    `SELECT tablename AS "tableName"
       FROM pg_catalog.pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename`,
  );
  return rows.map((r) => r.tableName as string);
}

// ---------------------------------------------------------------------------
// Get column metadata for a table
// ---------------------------------------------------------------------------
export async function getColumns(pool: DbPool, table: string): Promise<ColumnInfo[]> {
  if (pool.type === 'mysql') {
    const rows = await pool.query(
      `SELECT COLUMN_NAME        AS columnName,
              DATA_TYPE           AS dataType,
              IS_NULLABLE         AS isNullable,
              COLUMN_DEFAULT      AS columnDefault,
              CHARACTER_MAXIMUM_LENGTH AS characterMaximumLength,
              NUMERIC_PRECISION   AS numericPrecision
         FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION`,
      [table],
    );
    return rows as unknown as ColumnInfo[];
  }

  // PostgreSQL
  const rows = await pool.query(
    `SELECT column_name        AS "columnName",
            data_type           AS "dataType",
            is_nullable         AS "isNullable",
            column_default      AS "columnDefault",
            character_maximum_length AS "characterMaximumLength",
            numeric_precision   AS "numericPrecision"
       FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position`,
    [table],
  );
  return rows as unknown as ColumnInfo[];
}

// ---------------------------------------------------------------------------
// Get row count
// ---------------------------------------------------------------------------
export async function getRowCount(pool: DbPool, table: string): Promise<number> {
  // table name is internal — not user-supplied, so safe to interpolate
  const rows = await pool.query(`SELECT COUNT(*) AS cnt FROM ${quoteIdent(pool, table)}`);
  return Number(rows[0].cnt);
}

// ---------------------------------------------------------------------------
// Auto-detect primary key columns for a table
// ---------------------------------------------------------------------------
export async function getPrimaryKey(pool: DbPool, table: string): Promise<string[]> {
  // Check for per-table override first
  const override = TABLE_OVERRIDES[table];
  if (override?.primaryKey && override.primaryKey.length > 0) {
    return override.primaryKey;
  }

  if (pool.type === 'mysql') {
    const rows = await pool.query(
      `SELECT COLUMN_NAME AS columnName
         FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = ?
          AND CONSTRAINT_NAME = 'PRIMARY'
        ORDER BY ORDINAL_POSITION`,
      [table],
    );
    if (rows.length > 0) return rows.map((r) => r.columnName as string);
  } else {
    // PostgreSQL
    const rows = await pool.query(
      `SELECT a.attname AS "columnName"
         FROM pg_index i
         JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        WHERE i.indrelid = $1::regclass
          AND i.indisprimary
        ORDER BY array_position(i.indkey, a.attnum)`,
      [table],
    );
    if (rows.length > 0) return rows.map((r) => r.columnName as string);
  }

  // Fallback: use the first column
  const cols = await getColumns(pool, table);
  if (cols.length === 0) {
    throw new Error(`Table "${table}" has no columns — cannot determine primary key`);
  }
  return [cols[0].columnName];
}

// ---------------------------------------------------------------------------
// Fetch a batch of rows ordered by primary key
// ---------------------------------------------------------------------------
export async function fetchBatch(
  pool: DbPool,
  table: string,
  primaryKey: string[],
  offset: number,
  limit: number,
): Promise<Record<string, unknown>[]> {
  const orderBy = primaryKey.map((k) => quoteIdent(pool, k)).join(', ');
  const quotedTable = quoteIdent(pool, table);

  if (pool.type === 'mysql') {
    return pool.query(
      `SELECT * FROM ${quotedTable} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [limit, offset],
    );
  }

  // PostgreSQL
  return pool.query(
    `SELECT * FROM ${quotedTable} ORDER BY ${orderBy} LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Quote an identifier to prevent SQL injection for internally-derived names */
function quoteIdent(pool: DbPool, name: string): string {
  // Validate that the name is a sane identifier (letters, digits, underscores)
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Invalid identifier: "${name}"`);
  }
  return pool.type === 'mysql' ? `\`${name}\`` : `"${name}"`;
}
