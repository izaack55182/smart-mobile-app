import { useEffect } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { syncOutbox } from '../outbox/outbox-sync';

const RETRY_EVERY_MS = 30_000;

/** Envía al instante cuando vuelve la red las ventas pendientes al abrir la sesión, al volver a primer plano y cada 30 s mientras la app está activa. */
export function useOutboxAutoSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    void syncOutbox();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void syncOutbox();
    }, RETRY_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void syncOutbox();
    });
    // Al volver el wifi/datos se envía de inmediato, sin esperar al reintento periódico.
    const net = addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void syncOutbox();
    });
    return () => {
      net.remove();
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled]);
}
