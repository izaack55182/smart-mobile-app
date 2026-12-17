import { formatCents, formatDateKey, formatDateTime } from '@/lib/format';
import { esc, pdfDocument, pdfSection } from '@/lib/pdf-html';
import type { Closeout } from '../hooks/use-closeout';
import type { SalesReport } from '../types';

const time = (iso: string) => formatDateTime(iso).split(', ').pop() ?? '';

/** Ventas completadas del reporte (las canceladas no cuentan). Con `adj`, sin las ventas generadas por cambios. */
export const completedSales = (report: SalesReport, adj?: Closeout | null) =>
  report.sales.filter((s) => s.status === 'completed' && !adj?.exchangeFolios.has(s.folio));

/** Neto del día: el del cierre final si cuadra con el servidor; si no, el del servidor. Es el mismo de los demás reportes. */
export const netOf = (report: SalesReport, adj?: Closeout | null) => (adj ? adj.netCents : report.summary.netCents);
export const returnedOf = (report: SalesReport, adj?: Closeout | null) => (adj ? adj.refundCashCents : report.summary.returnsCents);

/** Reporte rápido: ventas completadas del día en una tabla corta; la cifra principal es siempre el neto. */
export function buildQuickReportHtml(report: SalesReport, generatedAt: string, adj?: Closeout | null) {
  const sales = completedSales(report, adj);
  const sold = sales.reduce((n, s) => n + s.totalCents, 0);
  const pieces = sales.reduce((n, s) => n + s.itemsCount, 0);
  const net = netOf(report, adj);
  const returned = returnedOf(report, adj);
  const kpi = (label: string, value: string, hl = false) => `<div class="kpi${hl ? ' hl' : ''}"><small>${esc(label)}</small><b>${esc(value)}</b></div>`;

  const table = sales.length
    ? `<table><thead><tr><th>Folio</th><th>Hora</th><th>Vendedor</th><th class="n">Art.</th><th class="n">Total</th><th class="n">Cambio</th></tr></thead>
        ${sales.map((s) => `<tr><td>${esc(s.folio)}</td><td>${esc(time(s.createdAt))}</td><td>${esc(s.sellerName ?? '—')}</td><td class="n">${s.itemsCount}</td><td class="n">${formatCents(s.totalCents)}</td><td class="n">${s.refundedCents ? `− ${formatCents(s.refundedCents)}` : '—'}</td></tr>`).join('')}
        <tr class="total"><td colspan="3">Vendido</td><td class="n">${pieces}</td><td class="n">${formatCents(sold)}</td><td class="n">${returned ? `− ${formatCents(returned)}` : '—'}</td></tr>
        <tr class="total"><td colspan="5">Neto del día</td><td class="n">${formatCents(net)}</td></tr></table>`
    : '<div class="note">No hubo ventas completadas.</div>';

  return pdfDocument({
    title: `Ventas del día ${report.dateKey}`,
    heading: 'Ventas completadas del día',
    lines: [formatDateKey(report.dateKey), report.sellerName ? `Vendedor: ${report.sellerName}` : 'Todos los vendedores', `Generado: ${formatDateTime(generatedAt)}`],
    body: `<div class="kpis">${kpi('Neto del día', formatCents(net), true)}${kpi('Ventas', String(sales.length))}${kpi('Artículos', String(pieces))}${kpi('En cambios', formatCents(returned))}</div>
    ${pdfSection('Ventas', table, false)}`,
  });
}
