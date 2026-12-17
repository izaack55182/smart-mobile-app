import { api } from '@/lib/api';
import { type Page, toQuery } from '@/lib/pagination';
import type { CatalogFilters, CatalogItem } from '../types';

export const CATALOG_PAGE_SIZE = 50;

/** GET /catalog (el servidor también devuelve `serverTime`, útil para sincronizar sin conexión). */
export const fetchCatalog = (filters: CatalogFilters, cursor?: number) =>
  api<Page<CatalogItem> & { serverTime: string }>(`/catalog?${toQuery({ limit: CATALOG_PAGE_SIZE, cursor, ...filters })}`);

/**
 * Busca una variante por lo que entrega el escáner (código de barras o SKU exacto).
 * Si coinciden dos, prefiere la que tenga `barcode` igual (regla del contrato de la API).
 */
export async function fetchVariantByCode(code: string): Promise<CatalogItem | null> {
  const res = await api<Page<CatalogItem>>(`/catalog?${toQuery({ code, limit: 5 })}`);
  return res.items.find((i) => i.barcode === code) ?? res.items[0] ?? null;
}

/** Página para sincronizar: hasta 500 variantes; `updatedSince` limita a lo cambiado desde esa fecha. */
export const fetchCatalogPage = (params: { cursor?: number; updatedSince?: string }) =>
  api<Page<CatalogItem> & { serverTime: string }>(`/catalog?${toQuery({ limit: 500, ...params })}`);
