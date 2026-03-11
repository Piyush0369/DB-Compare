import { TableOverride } from '../types';

// ---------------------------------------------------------------------------
// Default columns to ignore when comparing row values.
// These are applied to ALL tables unless overridden per-table below.
// ---------------------------------------------------------------------------
export const DEFAULT_IGNORE_COLUMNS: string[] = [
  'created_at',
  'updated_at',
];

// ---------------------------------------------------------------------------
// Per-table overrides.
//
// Key   = exact table name
// Value = { primaryKey?: string[], ignoreColumns?: string[] }
//
// • primaryKey   – set this when auto-detection fails or you want a custom key.
//                  Supports composite keys: ['col_a', 'col_b'].
// • ignoreColumns – *additional* columns to ignore for THIS table (on top of
//                   the DEFAULT_IGNORE_COLUMNS above).
//
// Example:
//   'order_items': {
//     primaryKey: ['order_id', 'product_id'],
//     ignoreColumns: ['cached_total'],
//   },
// ---------------------------------------------------------------------------
export const TABLE_OVERRIDES: Record<string, TableOverride> = {
  // Add your per-table overrides here.
  // 'users': { primaryKey: ['id'] },
};
