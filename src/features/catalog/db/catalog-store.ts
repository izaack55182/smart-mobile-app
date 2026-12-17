import type { SQLiteDatabase } from 'expo-sqlite';
import { getDb } from '@/db/database';
import type { CatalogFilters, CatalogItem, ProductStatus } from '../types';

type Row = {
  id: number;
  product_id: number;
  product_name: string;
  brand: string | null;
  category_id: number;
  category_name: string;
  variant_name: string;
  sku: string | null;
  barcode: string | null;
  attributes: string | null;
  price_cents: number;
  compare_at_price_cents: number | null;
  stock_quantity: number;
  image_url: string | null;
  status: string;
  product_status: string;
  updated_at: string;
};

/** Minúsculas y sin acentos, para buscar "funda" y encontrar "Fundá". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const toItem = (r: Row): CatalogItem => ({
  id: r.id,
  productId: r.product_id,
  productName: r.product_name,
  brand: r.brand,
  categoryId: r.category_id,
  categoryName: r.category_name,
  variantName: r.variant_name,
  sku: r.sku,
  barcode: r.barcode,
  attributes: r.attributes ? JSON.parse(r.attributes) : null,
  priceCents: r.price_cents,
  compareAtPriceCents: r.compare_at_price_cents,
  stockQuantity: r.stock_quantity,
  imageUrl: r.image_url,
  status: r.status,
  productStatus: r.product_status as ProductStatus,
  updatedAt: r.updated_at,
});

/** Inserta o actualiza una página del catálogo dentro de una transacción. */
export async function upsertItems(db: SQLiteDatabase, items: CatalogItem[], runId: number) {
  if (!items.length) return;
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      `INSERT OR REPLACE INTO catalog_items (
        id, product_id, product_name, brand, category_id, category_name, variant_name, sku, barcode,
        attributes, price_cents, compare_at_price_cents, stock_quantity, image_url, status,
        product_status, updated_at, search_text, sync_run
      ) VALUES ($id,$productId,$productName,$brand,$categoryId,$categoryName,$variantName,$sku,$barcode,
        $attributes,$priceCents,$compareAt,$stock,$imageUrl,$status,$productStatus,$updatedAt,$search,$run)`,
    );
    try {
      for (const i of items) {
        await stmt.executeAsync({
          $id: i.id,
          $productId: i.productId,
          $productName: i.productName,
          $brand: i.brand,
          $categoryId: i.categoryId,
          $categoryName: i.categoryName,
          $variantName: i.variantName,
          $sku: i.sku,
          $barcode: i.barcode,
          $attributes: i.attributes ? JSON.stringify(i.attributes) : null,
          $priceCents: i.priceCents,
          $compareAt: i.compareAtPriceCents,
          $stock: i.stockQuantity,
          $imageUrl: i.imageUrl,
          $status: i.status,
          $productStatus: i.productStatus,
          $updatedAt: i.updatedAt,
          $search: normalize(
            [i.productName, i.variantName, i.brand, i.categoryName, i.sku, i.barcode].filter(Boolean).join(' '),
          ),
          $run: runId,
        });
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}

/** Tras un refresco completo: borra lo que el servidor ya no tiene (variantes eliminadas). */
export async function deleteNotInRun(db: SQLiteDatabase, runId: number) {
  await db.runAsync('DELETE FROM catalog_items WHERE sync_run <> ?', runId);
}

export const LOCAL_PAGE_SIZE = 50;

/** Búsqueda local con paginación por offset. Todos los términos deben aparecer. */
export async function searchLocalCatalog(filters: CatalogFilters, offset = 0): Promise<{ items: CatalogItem[]; nextCursor: number | null }> {
  const db = await getDb();
  const where: string[] = [];
  const params: (string | number)[] = [];
  for (const term of normalize(filters.search ?? '').split(/\s+/).filter(Boolean)) {
    where.push('search_text LIKE ?');
    params.push(`%${term}%`);
  }
  if (filters.status) {
    where.push('product_status = ?');
    params.push(filters.status);
  }
  if (filters.sellable) where.push("product_status = 'active' AND status = 'active'");
  if (filters.categoryId) {
    where.push('category_id = ?');
    params.push(filters.categoryId);
  }
  const sql = `SELECT * FROM catalog_items ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY product_name COLLATE NOCASE, variant_name COLLATE NOCASE LIMIT ? OFFSET ?`;
  const rows = await db.getAllAsync<Row>(sql, [...params, LOCAL_PAGE_SIZE + 1, offset]);
  const hasMore = rows.length > LOCAL_PAGE_SIZE;
  return { items: rows.slice(0, LOCAL_PAGE_SIZE).map(toItem), nextCursor: hasMore ? offset + LOCAL_PAGE_SIZE : null };
}

/** Lo que entrega el escáner: código de barras exacto o, si no, SKU exacto. */
export async function findLocalByCode(code: string): Promise<CatalogItem | null> {
  const db = await getDb();
  const row =
    (await db.getFirstAsync<Row>('SELECT * FROM catalog_items WHERE barcode = ? LIMIT 1', code)) ??
    (await db.getFirstAsync<Row>('SELECT * FROM catalog_items WHERE sku = ? LIMIT 1', code));
  return row ? toItem(row) : null;
}

export async function findLocalById(id: number): Promise<CatalogItem | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>('SELECT * FROM catalog_items WHERE id = ? LIMIT 1', id);
  return row ? toItem(row) : null;
}

export async function countLocalItems(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM catalog_items');
  return row?.n ?? 0;
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  return (await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key))?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}
