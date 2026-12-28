import { getDb } from '@/db/database';
import { ApiError } from '@/lib/api';
import { fetchCatalogPage } from '../api/catalog';
import { countLocalItems, deleteNotInRun, getMeta, setMeta, upsertItems } from '../db/catalog-store';
import { setSyncState } from './sync-state';

const KEY_SERVER_TIME = 'catalog_server_time';
const KEY_FULL_AT = 'catalog_full_at';
const KEY_LAST_OK = 'catalog_last_ok';
// Las variantes eliminadas no llegan en los cambios incrementales: se refresca todo cada día.
const FULL_REFRESH_MS = 24 * 60 * 60 * 1000;

let running: Promise<void> | null = null;

/** Carga desde el disco cuándo fue la última sincronización (para mostrarlo sin red). */
export async function loadSyncState() {
  const last = await getMeta(KEY_LAST_OK);
  if (last) setSyncState({ lastSyncAt: Number(last) });
}

/** Obliga a que la siguiente sincronización sea completa (p. ej. el stock local quedó descuadrado). */
export const requestFullRefresh = () => setMeta(KEY_FULL_AT, '0');

/**
 * Sincroniza el catálogo local con el servidor. Primera vez o refresco diario: completo (y se
 * borra lo eliminado). Resto: incremental con `updatedSince`. Si ya hay una en curso, la reutiliza.
 */
export function syncCatalog(opts: { full?: boolean } = {}): Promise<void> {
  running ??= (async () => {
    setSyncState({ syncing: true, progress: 0, error: null });
    try {
      const db = await getDb();
      const [since, fullAt, count] = await Promise.all([getMeta(KEY_SERVER_TIME), getMeta(KEY_FULL_AT), countLocalItems()]);
      const full = !!opts.full || !since || count === 0 || Date.now() - Number(fullAt ?? 0) > FULL_REFRESH_MS;
      const runId = Date.now();

      let cursor: number | undefined;
      let firstServerTime: string | null = null;
      let total = 0;
      do {
        const page = await fetchCatalogPage({ cursor, updatedSince: full ? undefined : (since ?? undefined) });
        // Se guarda el serverTime de la PRIMERA página: lo que cambie durante la descarga se
        // vuelve a traer en la siguiente sincronización (es idempotente).
        firstServerTime ??= page.serverTime;
        await upsertItems(db, page.items, runId);
        total += page.items.length;
        setSyncState({ progress: total });
        cursor = page.nextCursor ?? undefined;
      } while (cursor);

      if (full) await deleteNotInRun(db, runId);
      const now = Date.now();
      if (firstServerTime) await setMeta(KEY_SERVER_TIME, firstServerTime);
      if (full) await setMeta(KEY_FULL_AT, String(now));
      await setMeta(KEY_LAST_OK, String(now));
      setSyncState({ lastSyncAt: now, offline: false, error: null });
    } catch (e) {
      const offline = e instanceof ApiError && e.code === 'network_error';
      setSyncState({
        offline,
        error: offline ? null : e instanceof ApiError ? e.message : 'No se pudo sincronizar el catálogo.',
      });
    } finally {
      setSyncState({ syncing: false });
      running = null;
    }
  })();
  return running;
}
