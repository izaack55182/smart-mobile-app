import { api } from '@/lib/api';
import type { SyncResult, SyncSalePayload } from '../types';

export type SyncEvent = { clientEventId: string; type: 'sale'; occurredAt: string; payload: SyncSalePayload };

/** POST /sync: hasta 20 eventos. Es seguro reintentar el lote completo (idempotente por clientEventId). */
export const postSync = (events: SyncEvent[]) =>
  api<{ results: SyncResult[]; serverTime: string }>('/sync', { method: 'POST', body: { events } });
