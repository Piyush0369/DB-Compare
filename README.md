# DB Compare

A Node.js + TypeScript CLI utility that compares two databases (**oldDb** vs **newDb**) and generates detailed difference reports.

Supports **MySQL** (`mysql2`) and **PostgreSQL** (`pg`).

---

## Features

- Compare all common tables between two databases
- Row count comparison per table
- Row-level diff: missing in newDb, extra in newDb, column value mismatches
- Auto-detect primary keys (with manual override + composite key support)
- Schema comparison: missing columns, type mismatches
- Configurable ignore columns (defaults: `created_at`, `updated_at`)
- Batch processing for large tables
- Reports: console summary, per-table CSVs, final JSON + CSV summary
- Structured logging (console + file)

---

## Project Structure

```
├── src/
│   ├── index.ts                 # Entry point — orchestrates comparison
│   ├── config/
│   │   ├── env.ts               # Loads .env, exports typed config
│   │   └── tableConfig.ts       # Per-table PK overrides & ignore columns
│   ├── db/
│   │   ├── connection.ts        # DB pool factory (MySQL / PostgreSQL)
│   │   └── query.ts             # Query helpers (tables, columns, batches)
│   ├── compare/
│   │   ├── schema.ts            # Table list & column schema diff
│   │   ├── rowCount.ts          # Row count comparison
│   │   └── rows.ts              # Batch row-level diff engine
│   ├── report/
│   │   ├── console.ts           # Pretty-print summary
│   │   ├── csv.ts               # Per-table CSV reports
│   │   └── summary.ts           # Final summary JSON + CSV
│   ├── utils/
│   │   └── logger.ts            # Winston logger
│   └── types/
│       └── index.ts             # Shared interfaces
├── output/                      # Generated reports (gitignored)
├── .env.example                 # Environment variable template
├── package.json
├── tsconfig.json
└── README.md
```

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your database connection details:

```env
# Database type: "mysql" or "postgres"
DB_TYPE=mysql

# Old Database (source of truth)
OLD_DB_HOST=localhost
OLD_DB_PORT=3306
OLD_DB_USER=root
OLD_DB_PASS=password
OLD_DB_NAME=old_database

# New Database (target to compare against)
NEW_DB_HOST=localhost
NEW_DB_PORT=3306
NEW_DB_USER=root
NEW_DB_PASS=password
NEW_DB_NAME=new_database

# Batch size for row fetching (default: 1000)
BATCH_SIZE=1000
```

### 3. Configure table overrides (optional)

Edit `src/config/tableConfig.ts` to set per-table primary keys or extra ignore columns:

```ts
export const TABLE_OVERRIDES: Record<string, TableOverride> = {
  // Composite primary key example
  'order_items': {
    primaryKey: ['order_id', 'product_id'],
    ignoreColumns: ['cached_total'],
  },
  // Override auto-detected PK
  'users': {
    primaryKey: ['user_id'],
  },
};
```

---

## Usage

### Run the comparison

```bash
npm run compare
```

### Build and run from compiled JS

```bash
npm run build
npm start
```

---

## Output

All reports are written to the `output/` directory:

| File | Description |
|------|-------------|
| `summary.json` | Full summary with per-table stats and totals |
| `summary.csv` | Same summary in CSV format |
| `<table>_missing.csv` | Rows present in oldDb but missing in newDb |
| `<table>_extra.csv` | Rows present in newDb but not in oldDb |
| `<table>_mismatched.csv` | Rows with same PK but different column values |
| `compare.log` | Detailed log file |

### Console output example

```
════════════════════════════════════════════════════════════════════════════════
  DATABASE COMPARISON REPORT
════════════════════════════════════════════════════════════════════════════════

  Common tables:        12
  Only in oldDb (1):    legacy_logs

────────────────────────────────────────────────────────────────────────────────
  Table                         Old Rows    New Rows    Missing   Extra     Mismatched
────────────────────────────────────────────────────────────────────────────────
  users                         1500        1498        3         1         5          ⚠
  products                      800         800         0         0         0          ✓
  orders                        5230        5230        0         0         2          ⚠
────────────────────────────────────────────────────────────────────────────────
  TOTAL                                                 3         1         7
════════════════════════════════════════════════════════════════════════════════
```

---

## Configuration Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DB_TYPE` | Yes | — | `mysql` or `postgres` |
| `OLD_DB_HOST` | Yes | — | Old database host |
| `OLD_DB_PORT` | No | 3306/5432 | Old database port |
| `OLD_DB_USER` | Yes | — | Old database user |
| `OLD_DB_PASS` | Yes | — | Old database password |
| `OLD_DB_NAME` | Yes | — | Old database name |
| `NEW_DB_HOST` | Yes | — | New database host |
| `NEW_DB_PORT` | No | 3306/5432 | New database port |
| `NEW_DB_USER` | Yes | — | New database user |
| `NEW_DB_PASS` | Yes | — | New database password |
| `NEW_DB_NAME` | Yes | — | New database name |
| `BATCH_SIZE` | No | 1000 | Rows fetched per batch |

---

## License

ISC
