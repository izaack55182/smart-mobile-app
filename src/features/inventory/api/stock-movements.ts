import { api } from '@/lib/api';
import { type Page, toQuery } from '@/lib/pagination';
import type { StockMovement, StockMovementFilters, StockMovementInput, StockMovementResult } from '../types';

/** GET /stock-movements */
export const fetchStockMovements = (filters: StockMovementFilters, cursor?: number) =>
  api<Page<StockMovement>>(`/stock-movements?${toQuery({ limit: 30, cursor, ...filters })}`);

/** POST /stock-movements. Exige `Idempotency-Key`: reintenta con la MISMA clave si no sabes si llegó. */
export const createStockMovement = (input: StockMovementInput, idempotencyKey: string) =>
  api<StockMovementResult>('/stock-movements', { method: 'POST', body: input, idempotencyKey });
