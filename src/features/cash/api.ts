import { api } from '@/lib/api';
import { withIdempotency } from '@/lib/idempotency';
import { queryClient } from '@/lib/query-client';
import { type Page, toQuery } from '@/lib/pagination';
import type { CashMovement, CashMovementType, CashSession, CashSessionDetail, CashSummary, CurrentCash } from './types';

/** GET /cash · `cash.view` */
export const fetchCash = () => api<CurrentCash>('/cash');

/** GET /cash/sessions · `cash.view` (más reciente primero). */
export const fetchCashSessions = (cursor?: number) => api<Page<CashSession>>(`/cash/sessions?${toQuery({ limit: 30, cursor })}`);

/** GET /cash/sessions/:id · `cash.view` */
export const fetchCashSession = (id: number) => api<CashSessionDetail>(`/cash/sessions/${id}`);

function refresh() {
  void queryClient.invalidateQueries({ queryKey: ['cash'] });
}

/** POST /cash/open · `cash.manage`. Reintenta con la MISMA clave si falla la red. */
export async function openCash(openingFloatCents: number) {
  const res = await withIdempotency((key) => api<{ session: CashSession }>('/cash/open', { method: 'POST', body: { openingFloatCents }, idempotencyKey: key }));
  refresh();
  return res;
}

/** POST /cash/movements · `cash.manage`. Necesita caja abierta; un retiro no puede superar el efectivo en caja. */
export async function addCashMovement(input: { type: CashMovementType; amountCents: number; reason: string }) {
  const res = await withIdempotency((key) => api<{ movement: CashMovement }>('/cash/movements', { method: 'POST', body: input, idempotencyKey: key }));
  refresh();
  return res;
}

/** POST /cash/close · `cash.manage`. Con diferencia, `notes` es obligatorio. */
export async function closeCash(input: { countedCashCents: number; notes?: string }) {
  const res = await withIdempotency((key) => api<{ session: CashSession; summary: CashSummary }>('/cash/close', { method: 'POST', body: input, idempotencyKey: key }));
  refresh();
  return res;
}
