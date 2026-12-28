import { ApiError } from '@/lib/api';
import { getCurrentUserId } from '@/lib/current-user';
import { queryClient } from '@/lib/query-client';
import { requestFullRefresh } from '@/features/catalog/sync/catalog-sync';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { postSync } from '../api/sync';
import { bumpAttempts, markRejected, markSynced, purgeSynced, takePending } from './outbox-store';

export type OutboxOutcome = { applied: number; rejected: number; offline: boolean; /** Por qué no se pudo enviar (las ventas siguen pendientes). */ error?: string };

let running: Promise<OutboxOutcome> | null = null;

/**
 * Envía a POST /sync las ventas pendientes, de 20 en 20. Un fallo de red las deja pendientes
 * (se reintentan solas); un rechazo del servidor las marca para que el usuario las revise.
 * Si ya hay un envío en curso, lo reutiliza.
 */
export function syncOutbox(): Promise<OutboxOutcome> {
  running ??= (async () => {
    const outcome: OutboxOutcome = { applied: 0, rejected: 0, offline: false };
    try {
      for (;;) {
        // Solo las del usuario actual: con otra sesión quedarían registradas a nombre de otra persona.
        const userId = getCurrentUserId();
        if (userId === null) break;
        const batch = await takePending(userId);
        if (!batch.length || getCurrentUserId() !== userId) break;

        let results;
        try {
          ({ results } = await postSync(batch.map((s) => ({ clientEventId: s.clientEventId, type: 'sale' as const, occurredAt: s.occurredAt, payload: s.payload }))));
        } catch (e) {
          outcome.offline = e instanceof ApiError && e.code === 'network_error';
          const code = e instanceof ApiError ? e.code : 'unknown';
          outcome.error = e instanceof ApiError ? e.message : 'Error inesperado al enviar.';
          await bumpAttempts(batch.map((s) => s.clientEventId), code, outcome.error);
          break; // pendientes: se reintentan más tarde
        }

        let handled = 0;
        for (const r of results) {
          if (r.status === 'rejected') {
            await markRejected(r.clientEventId, r.error?.code ?? 'rejected', r.error?.message ?? 'La venta fue rechazada.');
            outcome.rejected++;
            handled++;
          } else {
            await markSynced(r.clientEventId, r.result?.id ?? null, r.result?.folio ?? null);
            outcome.applied++;
            handled++;
          }
        }
        if (!handled) {
          // El servidor no respondió por ningún evento: se corta para evitar un ciclo infinito.
          outcome.error = 'El servidor no confirmó la venta. Se volverá a intentar.';
          await bumpAttempts(batch.map((s) => s.clientEventId), 'no_result', outcome.error);
          break;
        }
      }
    } finally {
      await purgeSynced().catch(() => {});
      running = null;
    }
    await queryClient.invalidateQueries({ queryKey: ['outbox'] });
    if (outcome.applied > 0) {
      void queryClient.invalidateQueries({ queryKey: ['sales'] });
    }
    if (outcome.rejected > 0) {
      // El stock ya se había descontado en el teléfono y el incremental no trae lo que no cambió: se baja todo.
      // Dos pasadas: si había una sincronización en curso, la primera solo la espera.
      await requestFullRefresh();
      void refreshCatalog().then(() => refreshCatalog());
    } else if (outcome.applied > 0) {
      void refreshCatalog(); // baja el stock real del servidor
    }
    return outcome;
  })();
  return running;
}
