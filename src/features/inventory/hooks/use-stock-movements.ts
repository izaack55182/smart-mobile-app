import { usePaginated } from '@/lib/pagination';
import { fetchStockMovements } from '../api/stock-movements';
import type { StockMovementFilters } from '../types';

export const inventoryKeys = { movements: (filters: StockMovementFilters) => ['inventory', 'movements', filters] as const };

export const useStockMovements = (filters: StockMovementFilters) =>
  usePaginated(inventoryKeys.movements(filters), (cursor) => fetchStockMovements(filters, cursor));
