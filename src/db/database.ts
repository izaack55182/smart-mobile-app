import * as SQLite from 'expo-sqlite';

const DB_NAME = 'smart-mobile.db';

// Cada entrada sube `PRAGMA user_version` en 1. Agrega migraciones al final; nunca edites las anteriores.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE catalog_items (
    id INTEGER PRIMARY KEY NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    brand TEXT,
    category_id INTEGER NOT NULL,
    category_name TEXT NOT NULL,
    variant_name TEXT NOT NULL,
    sku TEXT,
    barcode TEXT,
    attributes TEXT,
    price_cents INTEGER NOT NULL,
    compare_at_price_cents INTEGER,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    image_url TEXT,
    status TEXT NOT NULL,
    product_status TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    search_text TEXT NOT NULL,
    sync_run INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX catalog_items_barcode_idx ON catalog_items (barcode);
  CREATE INDEX catalog_items_sku_idx ON catalog_items (sku);
  CREATE INDEX catalog_items_product_status_idx ON catalog_items (product_status);
  CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `,
  // Ventas hechas en el teléfono pendientes de enviar a POST /sync.
  `
  CREATE TABLE sale_outbox (
    client_event_id TEXT PRIMARY KEY NOT NULL,
    occurred_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    summary TEXT NOT NULL,
    total_cents INTEGER NOT NULL,
    change_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    error_code TEXT,
    error_message TEXT,
    server_sale_id INTEGER,
    folio TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX sale_outbox_status_idx ON sale_outbox (status, created_at);
  `,
];

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${next};`);
    });
    version = next;
  }
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Base local única de la app (se abre y migra una sola vez). */
export function getDb() {
  dbPromise ??= SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
    await migrate(db);
    return db;
  });
  return dbPromise;
}
