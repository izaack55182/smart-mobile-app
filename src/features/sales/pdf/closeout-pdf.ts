import { formatCents, formatDateKey, formatDateTime } from '@/lib/format';
import { esc, pdfDocument, pdfSection } from '@/lib/pdf-html';
import { PAYMENT_METHOD_LABELS, REPORT_SHOW_TOP_PRODUCTS } from '../constants';
import type { Closeout } from '../hooks/use-closeout';
import type { DailyReport, SaleDetail, SalesReport } from '../types';

const time = (iso: string) => formatDateTime(iso).split(', ').pop() ?? '';

const kpi = (label: string, value: string, hl = false) => `<div class="kpi${hl ? ' hl' : ''}"><small>${esc(label)}</small><b>${esc(value)}</b></div>`;

/** Productos de una venta, uno por renglón ("1× Cargador… · Blanco"). */
const itemLines = (d: SaleDetail | undefined, cls = '') =>
  d ? d.items.map((i) => `<div class="${cls}">${i.quantity}× ${esc(i.nameSnapshot)}</div>`).join('') : '';

/**
 * HTML del cierre del día. Con `adj` (cierre final) los cambios no cuentan como ventas nuevas: se fusionan con su
 * venta original. `details` trae el detalle de cada venta para listar qué productos se vendieron.
 */
export function buildCloseoutHtml(report: DailyReport | SalesReport, adj: Closeout | null, generatedAt: string, details: Map<number, SaleDetail> = new Map()) {
  const s = report.summary;
  const range = 'toKey' in report && report.toKey !== report.fromKey ? report : null;
  const seller = 'sellerName' in report ? report.sellerName : null;
  const netLabel = range ? 'Neto del periodo' : 'Neto del día';
  const byFolio = new Map(report.sales.map((x) => [x.folio, x]));
  const rows = adj ? report.sales.filter((x) => !adj.exchangeFolios.has(x.folio)) : report.sales;
  const payments = report.payments.filter((p) => p.collectedCents || p.refundedCents);

  // ── Indicadores ──────────────────────────────────────────────
  const kpis = adj
    ? [
        kpi(netLabel, formatCents(adj.netCents), true),
        kpi('Ventas', String(adj.salesCount)),
        kpi('Artículos vendidos', String(adj.itemsCount)),
        kpi('Ticket promedio', formatCents(adj.averageTicketCents)),
        kpi('Total vendido', formatCents(adj.salesCents)),
        kpi('Descuentos', formatCents(s.discountCents)),
        kpi('Reembolsos', `${s.returnsCount - adj.exchangeCount} · ${formatCents(adj.refundCashCents)}`),
        kpi('Cambios', `${adj.exchangeCount} · ${formatCents(adj.exchangeDifferenceCents)}`),
      ]
    : [
        kpi(netLabel, formatCents(s.netCents), true),
        kpi('Ventas', String(s.salesCount)),
        kpi('Artículos vendidos', String(s.itemsCount)),
        kpi('Ticket promedio', formatCents(s.averageTicketCents)),
        kpi('Total vendido', formatCents(s.totalCents)),
        kpi('Descuentos', formatCents(s.discountCents)),
        kpi('Cambios', `${s.returnsCount} · ${formatCents(s.returnsCents)}`),
        kpi('Canceladas', `${s.cancelledCount} · ${formatCents(s.cancelledCents)}`),
      ];
  const cancelledNote = adj && s.cancelledCount ? `<div class="sub">Canceladas: ${s.cancelledCount} · ${formatCents(s.cancelledCents)}</div>` : '';

  // ── Cómo se calcula el neto ───────────────────────────────────
  const calc = adj
    ? pdfSection(
        'Cómo se calcula el neto',
        `<table>
        <tr><td>Ventas (${adj.salesCount})</td><td class="n pos">+ ${formatCents(adj.salesCents)}</td></tr>
        ${adj.exchangeCount ? `<tr><td>Diferencia cobrada en cambios (${adj.exchangeCount})</td><td class="n pos">+ ${formatCents(adj.exchangeDifferenceCents)}</td></tr>` : ''}
        ${adj.refundCashCents ? `<tr><td>Dinero devuelto al cliente</td><td class="n neg">− ${formatCents(adj.refundCashCents)}</td></tr>` : ''}
        <tr class="total"><td>${netLabel}</td><td class="n">${formatCents(adj.netCents)}</td></tr></table>
        ${adj.exchangeCount ? '<div class="note">Un cambio no cuenta como venta nueva: el valor de lo que regresa paga el producto nuevo y solo se suma lo que el cliente pagó de diferencia.</div>' : ''}`,
      )
    : '';

  // ── Pagos por método | Ventas por vendedor ────────────────────
  const sum = (f: (p: (typeof payments)[number]) => number) => payments.reduce((n, p) => n + f(p), 0);
  const paymentsSec = payments.length
    ? pdfSection(
        'Pagos por método',
        `<table><thead><tr><th>Método</th><th class="n">Cobrado</th><th class="n">Devuelto</th><th class="n">Neto</th></tr></thead>
        ${payments.map((p) => `<tr><td>${esc(PAYMENT_METHOD_LABELS[p.method] ?? p.method)}</td><td class="n">${formatCents(p.collectedCents)}</td><td class="n">${formatCents(p.refundedCents)}</td><td class="n">${formatCents(p.netCents)}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td class="n">${formatCents(sum((p) => p.collectedCents))}</td><td class="n">${formatCents(sum((p) => p.refundedCents))}</td><td class="n">${formatCents(sum((p) => p.netCents))}</td></tr></table>`,
      )
    : '';

  // Por vendedor con el mismo criterio del cierre final: ventas reales (sin las de cambio).
  const sellers = report.sellers.map((x) => {
    const mine = rows.filter((r) => r.status === 'completed' && (r.sellerName ?? 'Sin vendedor') === x.name);
    return adj ? { name: x.name, count: mine.length, sold: mine.reduce((n, r) => n + r.totalCents, 0), net: x.netCents } : { name: x.name, count: x.count, sold: x.soldCents, net: x.netCents };
  });
  const sellersSec = sellers.length
    ? pdfSection(
        'Ventas por vendedor',
        `<table><thead><tr><th>Vendedor</th><th class="n">Ventas</th><th class="n">Vendido</th><th class="n">Neto</th></tr></thead>
        ${sellers.map((x) => `<tr><td>${esc(x.name)}</td><td class="n">${x.count}</td><td class="n">${formatCents(x.sold)}</td><td class="n">${formatCents(x.net)}</td></tr>`).join('')}</table>`,
      )
    : '';

  // ── Productos más vendidos ────────────────────────────────────
  const productsSec = REPORT_SHOW_TOP_PRODUCTS && report.products.length
    ? pdfSection(
        'Productos más vendidos (neto de cambios)',
        `<table><thead><tr><th>Producto</th><th>SKU</th><th class="n">Cant.</th><th class="n">Importe</th></tr></thead>
        ${report.products.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.sku ?? '—')}</td><td class="n">${p.quantity}</td><td class="n">${formatCents(p.totalCents)}</td></tr>`).join('')}</table>`,
      )
    : '';

  // ── Detalle de ventas: qué productos se vendieron en cada una ──
  const detailRows = rows.map((x) => {
    const swaps = adj?.exchangeByOriginal.get(x.folio) ?? [];
    const cancelled = x.status === 'cancelled';
    const refunded = x.refundedCents;
    const netFinal = cancelled ? 0 : x.netCents + swaps.reduce((n, e) => n + e.exchangeTotalCents, 0);
    const [badge, cls] = cancelled ? ['Cancelada', 'bad'] : swaps.length ? ['Con cambio', 'swap'] : refunded >= x.totalCents && refunded > 0 ? ['Cambiada', 'warn'] : refunded > 0 ? ['Cambio parcial', 'warn'] : ['Completada', ''];
    const exchangeItems = swaps
      .map((e) => `<div class="tag">↔ Cambio ${esc(e.exchangeFolio)}:</div>${itemLines(details.get(byFolio.get(e.exchangeFolio)?.id ?? -1), 'ex')}`)
      .join('');
    return { x, cancelled, refunded, netFinal, html: `<tr>
      <td class="nw">${esc(x.folio)}</td><td class="nw">${esc(time(x.createdAt))}</td><td class="nw">${esc(x.sellerName ?? '—')}</td>
      <td class="items">${itemLines(details.get(x.id)) || `${x.itemsCount} art.`}${exchangeItems}</td>
      <td><span class="badge ${cls}">${badge}</span></td>
      <td class="n">${formatCents(x.totalCents)}</td><td class="n">${refunded ? `− ${formatCents(refunded)}` : '—'}</td><td class="n">${formatCents(netFinal)}</td></tr>` };
  });
  const totals = detailRows.reduce((t, r) => ({ total: t.total + (r.cancelled ? 0 : r.x.totalCents), ref: t.ref + r.refunded, net: t.net + r.netFinal }), { total: 0, ref: 0, net: 0 });
  const salesSec = detailRows.length
    ? pdfSection(
        'Detalle de ventas',
        `<table><thead><tr><th>Folio</th><th>Hora</th><th>Vendedor</th><th>Artículos</th><th>Estado</th><th class="n">Total</th><th class="n">En cambios</th><th class="n">Neto</th></tr></thead>
        ${detailRows.map((r) => r.html).join('')}
        <tr class="total"><td colspan="5">Total</td><td class="n">${formatCents(totals.total)}</td><td class="n">${totals.ref ? `− ${formatCents(totals.ref)}` : '—'}</td><td class="n">${formatCents(totals.net)}</td></tr></table>`,
        false,
        adj && adj.exchangeCount ? 'Las ventas generadas por un cambio se muestran dentro de su venta original.' : undefined,
      )
    : '';

  // ── Cambios de producto ──────────────────────────────────────────────
  const returnsSec = report.returns.length
    ? pdfSection(
        range ? 'Cambios del periodo' : 'Cambios del día',
        `<table><thead><tr><th>Folio</th><th>Hora</th><th>Venta</th><th class="n">Reembolso</th><th class="n">Crédito</th><th>Motivo</th><th class="n">Monto</th></tr></thead>
        ${report.returns
          .map(
            (r) => `<tr><td>${esc(r.folio)}${adj?.exchangeByReturn.get(r.id) ? `<div class="tag">↔ Cambio ${esc(adj.exchangeByReturn.get(r.id))}</div>` : ''}</td><td>${esc(time(r.createdAt))}</td><td>${esc(r.saleFolio)}</td>
            <td class="n">${formatCents(r.refundCents)}</td><td class="n">${formatCents(r.creditCents)}</td><td>${esc(r.reason)}</td><td class="n">${formatCents(r.valueCents)}</td></tr>`,
          )
          .join('')}</table>`,
        report.returns.length <= 10,
      )
    : '';

  const byDaySec = range
    ? pdfSection(
        'Ventas por día',
        `<table><thead><tr><th>Día</th><th class="n">Ventas</th><th class="n">Vendido</th><th class="n">Devuelto</th><th class="n">Neto</th></tr></thead>
        ${range.byDay.map((d) => `<tr><td>${esc(formatDateKey(d.dateKey))}</td><td class="n">${d.salesCount}</td><td class="n">${formatCents(d.totalCents)}</td><td class="n">${d.returnsCents ? `− ${formatCents(d.returnsCents)}` : '—'}</td><td class="n">${formatCents(d.netCents)}</td></tr>`).join('')}</table>`,
        range.byDay.length <= 12,
      )
    : '';

  const body = `
    <div class="kpis">${kpis.join('')}</div>${cancelledNote}
    ${calc}
    <div class="cols">${paymentsSec}${sellersSec}</div>
    ${byDaySec}${productsSec}${salesSec}${returnsSec}`;

  return pdfDocument({
    title: range ? `Reporte ${range.fromKey} al ${range.toKey}` : `Cierre del día ${report.dateKey}`,
    heading: range ? 'Reporte de ventas' : 'Reporte de ventas del día',
    lines: [
      range ? `${formatDateKey(range.fromKey)} al ${formatDateKey(range.toKey)}` : formatDateKey(report.dateKey),
      seller ? `Vendedor: ${seller}` : 'Todos los vendedores',
      `Generado: ${formatDateTime(generatedAt)}`,
    ],
    body,
  });
}
