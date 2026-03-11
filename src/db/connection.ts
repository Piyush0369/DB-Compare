import mysql from 'mysql2/promise';
import { Pool as PgPool } from 'pg';
import { AppConfig, DbConfig, DbType } from '../types';

// ---------------------------------------------------------------------------
// Unified pool wrapper so callers don't need to know the engine
// ---------------------------------------------------------------------------
export interface DbPool {
  /** Execute a query and return rows as plain objects */
  query(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  /** Gracefully close the pool */
  close(): Promise<void>;
  /** Underlying engine type */
  type: DbType;
}

// ---- MySQL wrapper --------------------------------------------------------

function createMysqlPool(cfg: DbConfig): DbPool {
  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
    namedPlaceholders: false,
  });

  return {
    type: 'mysql',
    async query(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
      const [rows] = await pool.query(sql, params as any[]);
      return rows as Record<string, unknown>[];
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

// ---- PostgreSQL wrapper ---------------------------------------------------

function createPgPool(cfg: DbConfig): DbPool {
  const pool = new PgPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    max: 10,
  });

  return {
    type: 'postgres',
    async query(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
      // pg uses $1, $2 … placeholders — callers must supply the correct syntax.
      const result = await pool.query(sql, params);
      return result.rows as Record<string, unknown>[];
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

// ---- Factory --------------------------------------------------------------

export function createPool(dbType: DbType, cfg: DbConfig): DbPool {
  return dbType === 'mysql' ? createMysqlPool(cfg) : createPgPool(cfg);
}

export function createPools(config: AppConfig): { oldPool: DbPool; newPool: DbPool } {
  return {
    oldPool: createPool(config.dbType, config.oldDb),
    newPool: createPool(config.dbType, config.newDb),
  };
}
