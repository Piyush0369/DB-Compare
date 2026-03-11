import * as dotenv from 'dotenv';
import { AppConfig, DbType } from '../types';

dotenv.config();

function required(key: string): string {
  const val = process.env[key];
  if (val === undefined || val === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export function loadConfig(): AppConfig {
  const dbType = required('DB_TYPE') as DbType;
  if (dbType !== 'mysql' && dbType !== 'postgres') {
    throw new Error(`DB_TYPE must be "mysql" or "postgres", got "${dbType}"`);
  }

  const defaultPort = dbType === 'mysql' ? '3306' : '5432';

  return {
    dbType,
    oldDb: {
      host: required('OLD_DB_HOST'),
      port: parseInt(optional('OLD_DB_PORT', defaultPort), 10),
      user: required('OLD_DB_USER'),
      password: required('OLD_DB_PASS'),
      database: required('OLD_DB_NAME'),
    },
    newDb: {
      host: required('NEW_DB_HOST'),
      port: parseInt(optional('NEW_DB_PORT', defaultPort), 10),
      user: required('NEW_DB_USER'),
      password: required('NEW_DB_PASS'),
      database: required('NEW_DB_NAME'),
    },
    batchSize: parseInt(optional('BATCH_SIZE', '1000'), 10),
  };
}
