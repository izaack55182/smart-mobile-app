import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { fetchSale } from '../api/sales';
import type { ReturnListItem, SaleDetail } from '../types';
import { salesKeys, useReturns } from './use-sales';

export type SaleLinks = {
  /** Devoluciones registradas en el rango, por id de la venta original. */
  returnsBySale: Map<number, { item: ReturnListItem; exchangeFolio: string | null }[]>;
  /** Folio de una venta de cambio -> venta original. */
  exchangeOf: Map<string, { saleId: number; saleFolio: string; returnFolio: string }>;
};

const MAX_DETAILS = 20;

/**
 * Enlaza cada venta con sus devoluciones y cambios. La lista de ventas no dice qué venta nació de un
 * cambio; sí lo dice el detalle de la venta original (`returns[].exchangeSaleFolio`). Se consultan solo
 * las devoluciones con crédito (las que llevan cambio), y el detalle queda en caché para la pantalla de la venta.
 */
export function useSaleLinks(range: { from?: string; to?: string; sellerId?: number }): SaleLinks {
  const returns = useReturns(range);
  const items = useMemo(() => returns.data?.pages.flatMap((p) => p.items) ?? [], [returns.data]);

  const exchangeSaleIds = useMemo(
    () => [...new Set(items.filter((r) => r.creditCents > 0).map((r) => r.saleId))].slice(0, MAX_DETAILS),
    [items],
  );
  // `combine` entrega un resultado estable mientras los datos no cambien.
  const folioByReturn = useQueries({
    queries: exchangeSaleIds.map((id) => ({ queryKey: salesKeys.detail(id), queryFn: () => fetchSale(id), staleTime: 60_000 })),
    combine: combineExchangeFolios,
  });

  return useMemo(() => {
    const returnsBySale: SaleLinks['returnsBySale'] = new Map();
    const exchangeOf: SaleLinks['exchangeOf'] = new Map();
    for (const item of items) {
      const exchangeFolio = folioByReturn.get(item.id) ?? null;
      returnsBySale.set(item.saleId, [...(returnsBySale.get(item.saleId) ?? []), { item, exchangeFolio }]);
      if (exchangeFolio) exchangeOf.set(exchangeFolio, { saleId: item.saleId, saleFolio: item.saleFolio, returnFolio: item.folio });
    }
    return { returnsBySale, exchangeOf };
  }, [items, folioByReturn]);
}

/** id de devolución -> folio de su venta de cambio. */
function combineExchangeFolios(results: { data?: SaleDetail }[]) {
  const map = new Map<number, string>();
  for (const d of results) for (const r of d.data?.returns ?? []) if (r.exchangeSaleFolio) map.set(r.id, r.exchangeSaleFolio);
  return map;
}
