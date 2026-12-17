import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { fetchSale } from '../api/sales';
import type { DailyReport, SaleDetail } from '../types';
import { salesKeys } from './use-sales';

export type Closeout = {
  /** false mientras se identifican los cambios; hasta entonces se muestran las cifras del servidor. */
  ready: boolean;
  /** Folios de ventas que nacieron de un cambio. */
  exchangeFolios: Set<string>;
  /** Venta original (folio) -> cambio. */
  exchangeByOriginal: Map<string, { exchangeFolio: string; exchangeTotalCents: number; returnFolio: string }[]>;
  /** Devolución (id) -> folio de su venta de cambio. */
  exchangeByReturn: Map<number, string>;
  /** Ventas reales: sin las ventas generadas por cambios. */
  salesCount: number;
  itemsCount: number;
  salesCents: number;
  averageTicketCents: number;
  exchangeCount: number;
  /** Lo que el cliente pagó de diferencia en cambios (producto nuevo − crédito de lo devuelto). */
  exchangeDifferenceCents: number;
  /** Dinero entregado al cliente por devoluciones (sin el crédito aplicado a un cambio). */
  refundCashCents: number;
  /** salesCents + exchangeDifferenceCents − refundCashCents; debe coincidir con el neto del servidor. */
  netCents: number;
  consistent: boolean;
};

function combineFolios(results: { data?: SaleDetail }[]) {
  const map = new Map<number, string>();
  for (const d of results) for (const r of d.data?.returns ?? []) if (r.exchangeSaleFolio) map.set(r.id, r.exchangeSaleFolio);
  return { map, pending: results.some((r) => (r as { isPending?: boolean }).isPending) };
}

/**
 * Cierre final del día. Una venta de cambio no es una venta nueva para el negocio: el valor devuelto paga el
 * producto nuevo. Para no contarla dos veces (una como venta y otra dentro de la devolución) se muestra:
 *   ventas reales + diferencia cobrada en cambios − dinero devuelto = neto.
 */
export function useCloseout(report: DailyReport | undefined): Closeout | null {
  const exchangeReturns = useMemo(() => (report?.returns ?? []).filter((r) => r.creditCents > 0), [report]);
  // El reporte ya trae de qué devolución nació cada venta de cambio (`exchangeFor`): sirve para cualquier rango y no pide detalles.
  const direct = useMemo(() => {
    if (!report || !report.sales.some((s) => s.exchangeFor !== undefined)) return null;
    const idByFolio = new Map(report.returns.map((r) => [r.folio, r.id]));
    const map = new Map<number, string>();
    for (const s of report.sales) {
      const id = s.exchangeFor ? idByFolio.get(s.exchangeFor.returnFolio) : undefined;
      if (id !== undefined) map.set(id, s.folio);
    }
    return map;
  }, [report]);
  const saleIds = useMemo(() => (direct ? [] : [...new Set(exchangeReturns.map((r) => r.saleId))].slice(0, 20)), [direct, exchangeReturns]);

  const folios = useQueries({
    queries: saleIds.map((id) => ({ queryKey: salesKeys.detail(id), queryFn: () => fetchSale(id), staleTime: 60_000 })),
    combine: combineFolios,
  });

  return useMemo(() => {
    if (!report) return null;
    const completed = report.sales.filter((s) => s.status === 'completed');
    const byFolio = new Map(completed.map((s) => [s.folio, s]));

    const exchangeByReturn = direct ?? folios.map;
    const exchangeFolios = new Set<string>();
    const exchangeByOriginal: Closeout['exchangeByOriginal'] = new Map();
    let creditCents = 0;
    let exchangeTotal = 0;
    for (const r of exchangeReturns) {
      const exFolio = exchangeByReturn.get(r.id);
      const ex = exFolio ? byFolio.get(exFolio) : undefined;
      if (!exFolio || !ex || exchangeFolios.has(exFolio)) continue;
      exchangeFolios.add(exFolio);
      creditCents += r.creditCents;
      exchangeTotal += ex.totalCents;
      exchangeByOriginal.set(r.saleFolio, [...(exchangeByOriginal.get(r.saleFolio) ?? []), { exchangeFolio: exFolio, exchangeTotalCents: ex.totalCents, returnFolio: r.folio }]);
    }

    const real = completed.filter((s) => !exchangeFolios.has(s.folio));
    const salesCents = real.reduce((n, s) => n + s.totalCents, 0);
    const refundCashCents = report.returns.reduce((n, r) => n + r.refundCents, 0);
    const exchangeDifferenceCents = exchangeTotal - creditCents;
    const netCents = salesCents + exchangeDifferenceCents - refundCashCents;

    return {
      ready: direct ? true : !folios.pending,
      exchangeFolios,
      exchangeByOriginal,
      exchangeByReturn,
      salesCount: real.length,
      itemsCount: real.reduce((n, s) => n + s.itemsCount, 0),
      salesCents,
      averageTicketCents: real.length ? Math.round(salesCents / real.length) : 0,
      exchangeCount: exchangeFolios.size,
      exchangeDifferenceCents,
      refundCashCents,
      netCents,
      consistent: netCents === report.summary.netCents,
    };
  }, [report, exchangeReturns, folios, direct]);
}
