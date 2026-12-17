import { ApiError } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { postSync } from '../api/sync';
import { bumpAttempts, markRejected, markSynced, purgeSynced, takePending } from './outbox-store';

export type OutboxOutcome = { applied: number; rejected: number; offline: boolean };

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
        const batch = await takePending(20);
        if (!batch.length) break;

        let results;
        try {
          ({ results } = await postSync(batch.map((s) => ({ clientEventId: s.clientEventId, type: 'sale' as const, occurredAt: s.occurredAt, payload: s.payload }))));
        } catch (e) {
          outcome.offline = e instanceof ApiError && e.code === 'network_error';
          await bumpAttempts(batch.map((s) => s.clientEventId));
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
        if (!handled) break; // el servidor no respondió por ningún evento: evita un ciclo infinito
      }
    } finally {
      await purgeSynced().catch(() => {});
      running = null;
    }
    await queryClient.invalidateQueries({ queryKey: ['outbox'] });
    if (outcome.applied > 0) {
      void queryClient.invalidateQueries({ queryKey: ['sales'] });
      void refreshCatalog(); // baja el stock real del servidor
    }
    return outcome;
  })();
  return running;
}
