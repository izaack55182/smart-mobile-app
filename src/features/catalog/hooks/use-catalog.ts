import { usePaginated } from '@/lib/pagination';
import { searchLocalCatalog } from '../db/catalog-store';
import type { CatalogFilters } from '../types';

export const catalogKeys = { list: (filters: CatalogFilters) => ['catalog', 'local', filters] as const };

/** Catálogo leído de la base local (funciona sin conexión). El cursor es el offset. */
export const useCatalog = (filters: CatalogFilters) =>
  usePaginated(catalogKeys.list(filters), (cursor) => searchLocalCatalog(filters, cursor ?? 0));
