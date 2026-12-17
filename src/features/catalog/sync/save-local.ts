import { getDb } from '@/db/database';
import { queryClient } from '@/lib/query-client';
import { upsertItems } from '../db/catalog-store';
import type { CatalogItem } from '../types';

/**
 * Guarda de inmediato en el catálogo local una variante recién creada o editada (con la respuesta del servidor)
 * y refresca las pantallas que la leen. Así se ve el cambio al instante, sin esperar la siguiente sincronización.
 */
export async function saveLocalVariant(item: CatalogItem) {
  const db = await getDb();
  await upsertItems(db, [item], Date.now());
  await queryClient.invalidateQueries({ queryKey: ['catalog'] });
}
