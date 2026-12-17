import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { usePaginated } from '@/lib/pagination';
import { fetchDailyReport, fetchReturns, fetchSale, fetchSales, fetchSalesReport } from '../api/sales';
import type { ReturnFilters, SaleFilters, SalesReportFilters } from '../types';

export const salesKeys = {
  all: ['sales'] as const,
  list: (filters: SaleFilters) => ['sales', 'list', filters] as const,
  detail: (id: number) => ['sales', 'detail', id] as const,
  returns: (filters: ReturnFilters) => ['sales', 'returns', filters] as const,
  report: (date?: string) => ['sales', 'report', date ?? 'today'] as const,
  range: (filters: SalesReportFilters) => ['sales', 'range', filters] as const,
};

/** Historial de ventas (más reciente primero). */
export const useSales = (filters: SaleFilters) => usePaginated(salesKeys.list(filters), (cursor) => fetchSales(filters, cursor));

export function useSale(id: number) {
  return useQuery({ queryKey: salesKeys.detail(id), queryFn: () => fetchSale(id), enabled: Number.isFinite(id) });
}

/** Historial de devoluciones. */
export const useReturns = (filters: ReturnFilters) => usePaginated(salesKeys.returns(filters), (cursor) => fetchReturns(filters, cursor));

/** Reporte de cierre de un día (YYYY-MM-DD); sin fecha, hoy. */
export function useDailyReport(date?: string) {
  return useQuery({ queryKey: salesKeys.report(date), queryFn: () => fetchDailyReport(date) });
}

/** Reporte por periodo/día y vendedor. Conserva el anterior mientras carga para que los filtros no parpadeen. */
export function useSalesReport(filters: SalesReportFilters) {
  return useQuery({ queryKey: salesKeys.range(filters), queryFn: () => fetchSalesReport(filters), placeholderData: keepPreviousData });
}
