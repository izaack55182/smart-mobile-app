import { useSyncExternalStore } from 'react';

export type CatalogSyncState = {
  syncing: boolean;
  /** Número de variantes descargadas en la sincronización en curso. */
  progress: number;
  /** Última sincronización exitosa (ms). */
  lastSyncAt: number | null;
  /** Mensaje del último intento fallido, si lo hubo. */
  error: string | null;
  /** El último intento falló por falta de conexión. */
  offline: boolean;
};

let state: CatalogSyncState = { syncing: false, progress: 0, lastSyncAt: null, error: null, offline: false };
const listeners = new Set<() => void>();

export const getSyncState = () => state;

export function setSyncState(patch: Partial<CatalogSyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useCatalogSyncState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSyncState,
  );
}
