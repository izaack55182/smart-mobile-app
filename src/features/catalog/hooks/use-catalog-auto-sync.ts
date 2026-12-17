import { useEffect } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { getSyncState } from '../sync/sync-state';
import { loadSyncState } from '../sync/catalog-sync';
import { refreshCatalog } from '../sync/refresh-catalog';

const MIN_INTERVAL_MS = 5 * 60 * 1000;

/** Mantiene el catálogo local al día: al abrir la sesión y cada vez que la app vuelve a primer plano. */
export function useCatalogAutoSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    void loadSyncState().then(() => refreshCatalog());
    const sub = AppState.addEventListener('change', (s) => {
      const { lastSyncAt, syncing } = getSyncState();
      if (s === 'active' && !syncing && (!lastSyncAt || Date.now() - lastSyncAt > MIN_INTERVAL_MS)) void refreshCatalog();
    });
    // Al volver la red se actualiza de inmediato si el último intento falló por falta de conexión.
    const net = addNetworkStateListener((n) => {
      const { syncing, offline, error } = getSyncState();
      if (n.isConnected && n.isInternetReachable !== false && !syncing && (offline || error)) void refreshCatalog();
    });
    return () => {
      sub.remove();
      net.remove();
    };
  }, [enabled]);
}
