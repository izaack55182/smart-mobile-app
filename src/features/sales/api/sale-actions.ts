import { api } from '@/lib/api';
import { withIdempotency } from '@/lib/idempotency';
import { queryClient } from '@/lib/query-client';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import type { ReturnInput, ReturnResult } from '../types';

/** Tras cancelar o hacer un cambio de producto cambian ventas, existencias y movimientos: se refrescan las pantallas que los leen. */
function afterChange() {
  void queryClient.invalidateQueries({ queryKey: ['sales'] });
  void queryClient.invalidateQueries({ queryKey: ['inventory'] });
  void refreshCatalog();
}

/** POST /sales/:id/cancel (solo ventas del mismo día y sin cambios de producto). */
export async function cancelSale(id: number, reason: string) {
  const res = await withIdempotency((key) => api<{ id: number; folio: string }>(`/sales/${id}/cancel`, { method: 'POST', body: { reason }, idempotencyKey: key }));
  afterChange();
  return res;
}

/** POST /sales/:id/returns (cambio de producto: lo que regresa y, opcionalmente, lo que se lleva). */
export async function returnSale(id: number, input: ReturnInput) {
  const res = await withIdempotency((key) => api<ReturnResult>(`/sales/${id}/returns`, { method: 'POST', body: input, idempotencyKey: key }));
  afterChange();
  return res;
}

/** POST /sales/:id/review: da por revisada una venta marcada `needsReview`. */
export async function reviewSale(id: number) {
  const res = await api<{ id: number; needsReview: boolean }>(`/sales/${id}/review`, { method: 'POST' });
  void queryClient.invalidateQueries({ queryKey: ['sales'] });
  return res;
}
