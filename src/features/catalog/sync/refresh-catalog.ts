import { queryClient } from '@/lib/query-client';
import { syncCatalog } from './catalog-sync';

/** Sincroniza y refresca las pantallas que leen el catálogo local. */
export async function refreshCatalog(opts: { full?: boolean } = {}) {
  await syncCatalog(opts);
  await queryClient.invalidateQueries({ queryKey: ['catalog'] });
}
