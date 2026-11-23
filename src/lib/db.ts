import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = process.env.PLUTO_DB_PATH || path.join(process.cwd(), "data", "pluto.db");

// Each entry upgrades the schema by one version. Never edit an entry that has
// shipped; add a new one instead.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE pluggy_items (
    id TEXT PRIMARY KEY,
    connector_name TEXT NOT NULL,
    status TEXT NOT NULL,
    error TEXT,
    last_synced_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE accounts (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    bank TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('conta', 'cartao')),
    balance_cents INTEGER NOT NULL DEFAULT 0,
    closing_day INTEGER,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'pluggy')),
    pluggy_account_id TEXT UNIQUE,
    pluggy_item_id TEXT REFERENCES pluggy_items(id) ON DELETE CASCADE,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE transactions (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    category TEXT NOT NULL,
    category_source TEXT NOT NULL DEFAULT 'auto',
    needs_review INTEGER NOT NULL DEFAULT 0,
    tags TEXT NOT NULL DEFAULT '[]',
    pluggy_transaction_id TEXT UNIQUE,
    pluggy_category TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX transactions_date ON transactions(date);
  CREATE TABLE rules (
    description TEXT PRIMARY KEY,
    category TEXT NOT NULL
  );
  CREATE TABLE divisions (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    limit_cents INTEGER NOT NULL,
    fixed INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE division_categories (
    category TEXT PRIMARY KEY,
    division_id INTEGER NOT NULL REFERENCES divisions(id) ON DELETE CASCADE
  );
  CREATE TABLE goals (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    target_cents INTEGER NOT NULL,
    initial_cents INTEGER NOT NULL DEFAULT 0,
    deadline TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE goal_contributions (
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL,
    date TEXT NOT NULL
  );
  `,
  // v2: accounts and sessions. Existing rows keep user_id NULL until the first
  // person signs up, who then takes them over (see claimOrphanData in auth.ts).
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  ALTER TABLE pluggy_items ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE accounts ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE divisions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  ALTER TABLE goals ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
  CREATE INDEX accounts_user ON accounts(user_id);
  CREATE INDEX divisions_user ON divisions(user_id);
  CREATE INDEX goals_user ON goals(user_id);
  CREATE INDEX pluggy_items_user ON pluggy_items(user_id);

  CREATE TABLE rules_v2 (
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    UNIQUE (user_id, description)
  );
  INSERT INTO rules_v2 (description, category) SELECT description, category FROM rules;
  DROP TABLE rules;
  ALTER TABLE rules_v2 RENAME TO rules;

  CREATE TABLE division_categories_v2 (
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    division_id INTEGER NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
    UNIQUE (user_id, category)
  );
  INSERT INTO division_categories_v2 (category, division_id) SELECT category, division_id FROM division_categories;
  DROP TABLE division_categories;
  ALTER TABLE division_categories_v2 RENAME TO division_categories;
  `,
];

function migrate(d: DatabaseSync) {
  const { user_version } = d.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    d.exec("BEGIN");
    try {
      d.exec(MIGRATIONS[v]);
      d.exec(`PRAGMA user_version = ${v + 1}`);
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  }
}

// Reuse one connection across hot reloads in development.
const g = globalThis as unknown as { __plutoDb?: DatabaseSync; __plutoDbVersion?: number };

export function db(): DatabaseSync {
  if (!g.__plutoDb) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const d = new DatabaseSync(DB_PATH);
    d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    g.__plutoDb = d;
  }
  // Also catches migrations added while the dev server kept the connection open.
  if (g.__plutoDbVersion !== MIGRATIONS.length) {
    migrate(g.__plutoDb);
    g.__plutoDbVersion = MIGRATIONS.length;
  }
  return g.__plutoDb;
}

/** Runs `fn` inside a transaction, rolling back if it throws. */
export function inTransaction<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN");
  try {
    const result = fn();
    d.exec("COMMIT");
    return result;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
