import type { SQLiteDatabase } from 'expo-sqlite';
import { getDb } from '@/db/database';
import { normalize } from '@/lib/normalize';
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
  extra_barcodes: string | null;
  attributes: string | null;
  price_cents: number;
  compare_at_price_cents: number | null;
  stock_quantity: number;
  image_url: string | null;
  status: string;
  product_status: string;
  updated_at: string;
};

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
  barcodes: r.extra_barcodes ? JSON.parse(r.extra_barcodes) : [],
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
        extra_barcodes, attributes, price_cents, compare_at_price_cents, stock_quantity, image_url, status,
        product_status, updated_at, search_text, variant_text, sync_run
      ) VALUES ($id,$productId,$productName,$brand,$categoryId,$categoryName,$variantName,$sku,$barcode,
        $extraBarcodes,$attributes,$priceCents,$compareAt,$stock,$imageUrl,$status,$productStatus,$updatedAt,$search,$variantText,$run)`,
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
          $extraBarcodes: i.barcodes?.length ? JSON.stringify(i.barcodes) : null,
          $attributes: i.attributes ? JSON.stringify(i.attributes) : null,
          $priceCents: i.priceCents,
          $compareAt: i.compareAtPriceCents,
          $stock: i.stockQuantity,
          $imageUrl: i.imageUrl,
          $status: i.status,
          $productStatus: i.productStatus,
          $updatedAt: i.updatedAt,
          $search: normalize(
            [i.productName, i.variantName, i.brand, i.categoryName, i.sku, i.barcode, ...(i.barcodes ?? [])].filter(Boolean).join(' '),
          ),
          $variantText: normalize([i.variantName, i.sku, i.barcode, ...(i.barcodes ?? [])].filter(Boolean).join(' ')),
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

/**
 * Búsqueda local con paginación por offset. Todos los términos deben aparecer.
 * Primero se busca en la propia variante (nombre, SKU, código): escribir "cargador" muestra las variantes que se llaman
 * así y no todas las del producto "Cargadores". Si ninguna variante coincide, se amplía al producto, marca y categoría.
 */
export async function searchLocalCatalog(filters: CatalogFilters, offset = 0): Promise<{ items: CatalogItem[]; nextCursor: number | null }> {
  const db = await getDb();
  const where: string[] = [];
  const params: (string | number)[] = [];
  const terms = normalize(filters.search ?? '').split(/\s+/).filter(Boolean);
  if (filters.status) {
    where.push('product_status = ?');
    params.push(filters.status);
  }
  if (filters.sellable) where.push("product_status = 'active' AND status = 'active'");
  if (filters.categoryId) {
    where.push('category_id = ?');
    params.push(filters.categoryId);
  }
  const buildWhere = (column: 'variant_text' | 'search_text') => [
    ...terms.map(() => `${column} LIKE ?`),
    ...where,
  ];
  const termParams = terms.map((t) => `%${t}%`);
  let column: 'variant_text' | 'search_text' = 'search_text';
  if (terms.length) {
    const strong = buildWhere('variant_text');
    const hit = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM catalog_items WHERE ${strong.join(' AND ')} LIMIT 1`,
      [...termParams, ...params],
    );
    if (hit) column = 'variant_text';
  }
  const allWhere = buildWhere(column);
  const allParams = [...termParams, ...params];
  // Relevancia: 0 = SKU o código exacto, o variante que se llama justo así; 1 = el nombre de la variante empieza
  // con lo escrito; 2 = alguna palabra empieza con ello; 3 = el resto. Dentro de cada grupo, alfabético.
  const query = terms.join(' ');
  const rank = terms.length
    ? `CASE
        WHEN lower(sku) = ? OR barcode = ? OR lower(variant_name) = ? THEN 0
        WHEN variant_text LIKE ? THEN 1
        WHEN variant_text LIKE ? THEN 2
        ELSE 3 END,`
    : '';
  const rankParams = terms.length ? [query, query, query, `${query}%`, `% ${query}%`] : [];
  const sql = `SELECT * FROM catalog_items ${allWhere.length ? `WHERE ${allWhere.join(' AND ')}` : ''}
    ORDER BY ${rank} product_name COLLATE NOCASE, variant_name COLLATE NOCASE LIMIT ? OFFSET ?`;
  const rows = await db.getAllAsync<Row>(sql, [...allParams, ...rankParams, LOCAL_PAGE_SIZE + 1, offset]);
  const hasMore = rows.length > LOCAL_PAGE_SIZE;
  return { items: rows.slice(0, LOCAL_PAGE_SIZE).map(toItem), nextCursor: hasMore ? offset + LOCAL_PAGE_SIZE : null };
}

/** Lo que entrega el escáner: código de barras exacto (principal o adicional) o, si no, SKU exacto. */
export async function findLocalByCode(code: string): Promise<CatalogItem | null> {
  const db = await getDb();
  const row =
    (await db.getFirstAsync<Row>('SELECT * FROM catalog_items WHERE barcode = ? LIMIT 1', code)) ??
    // El LIKE descarta casi todo rápido; json_each confirma que el código coincide exacto.
    (await db.getFirstAsync<Row>(
      `SELECT * FROM catalog_items WHERE extra_barcodes LIKE ?
         AND EXISTS (SELECT 1 FROM json_each(extra_barcodes) WHERE value = ?) LIMIT 1`,
      `%"${code}"%`,
      code,
    )) ??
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
