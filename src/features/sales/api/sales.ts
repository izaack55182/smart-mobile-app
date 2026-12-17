import { api } from '@/lib/api';
import { toQuery } from '@/lib/pagination';
import { queryClient } from '@/lib/query-client';
import type {
  DailyReportResponse,
  SalesReportFilters,
  SalesReportResponse,
  Page,
  ReturnFilters,
  ReturnListItem,
  SaleDetail,
  SaleFilters,
  SaleListItem,
} from '../types';

export const PAGE_SIZE = 30;

/** GET /sales */
export const fetchSales = (filters: SaleFilters, cursor?: number) =>
  api<Page<SaleListItem>>(`/sales?${toQuery({ limit: PAGE_SIZE, cursor, ...filters })}`);

/** GET /sales/:id */
export const fetchSale = (id: number) => api<SaleDetail>(`/sales/${id}`);

/** GET /returns */
export const fetchReturns = (filters: ReturnFilters, cursor?: number) =>
  api<Page<ReturnListItem>>(`/returns?${toQuery({ limit: PAGE_SIZE, cursor, ...filters })}`);

/** GET /reports/daily?date=YYYY-MM-DD */
export const fetchDailyReport = (date?: string) => api<DailyReportResponse>(`/reports/daily?${toQuery({ date })}`);

/** GET /reports/sales: periodo (`period`), un día (`date`) o rango (`from`+`to`); `sellerId` solo con `sale.report`. */
export const fetchSalesReport = (filters: SalesReportFilters) => api<SalesReportResponse>(`/reports/sales?${toQuery(filters)}`);

/** Detalle de varias ventas (con caché) para armar reportes. Máximo `limit` en paralelo y hasta `max` ventas. */
export async function loadSaleDetails(ids: number[], { limit = 6, max = 150 } = {}): Promise<Map<number, SaleDetail>> {
  const out = new Map<number, SaleDetail>();
  const queue = [...new Set(ids)].slice(0, max);
  const worker = async () => {
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      try {
        out.set(id, await queryClient.fetchQuery({ queryKey: ['sales', 'detail', id], queryFn: () => fetchSale(id), staleTime: 60_000 }));
      } catch {
        /* sin detalle: el reporte muestra solo la cantidad de artículos */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, worker));
  return out;
}
