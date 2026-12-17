import { formatCents, formatDateTime } from '@/lib/format';
import { esc, pdfDocument } from '@/lib/pdf-html';
import { PAYMENT_METHOD_LABELS } from '../constants';
import type { SaleDetail } from '../types';

/** HTML del comprobante de una venta (con cambios de producto si los hubo). */
export function buildTicketHtml(data: SaleDetail) {
  const { sale, items, payments, returns } = data;
  const cancelled = sale.status === 'cancelled';
  const received = sale.totalCents + sale.changeCents;

  const body = `
    ${cancelled ? '<div class="note"><b class="neg">Venta cancelada</b></div>' : ''}

    <h2>Productos</h2><table>
      <tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Importe</th></tr>
      ${items.map((i) => `<tr><td>${esc(i.nameSnapshot)}${i.skuSnapshot ? `<div class="muted">${esc(i.skuSnapshot)}</div>` : ''}${i.returnedQuantity ? `<div class="tag">Regresaron: ${i.returnedQuantity}</div>` : ''}</td><td class="n">${i.quantity}</td><td class="n">${formatCents(i.unitPriceCentsSnapshot)}</td><td class="n">${formatCents(i.lineTotalCents)}</td></tr>`).join('')}
    </table>

    <h2>Resumen</h2><table>
      <tr><td>Subtotal</td><td class="n">${formatCents(sale.subtotalCents)}</td></tr>
      ${sale.discountCents ? `<tr><td>Descuento</td><td class="n neg">− ${formatCents(sale.discountCents)}</td></tr>` : ''}
      <tr class="total"><td>Total</td><td class="n">${formatCents(sale.totalCents)}</td></tr>
      ${!cancelled ? `<tr><td>Dinero recibido</td><td class="n">${formatCents(received)}</td></tr><tr><td>Vuelto entregado</td><td class="n">${formatCents(sale.changeCents)}</td></tr>` : ''}
    </table>

    ${payments.length ? `<h2>Pagos</h2><table>${payments.map((p) => `<tr><td>${esc(PAYMENT_METHOD_LABELS[p.method] ?? p.method)}${p.reference ? ` · Ref. ${esc(p.reference)}` : ''}</td><td class="n">${formatCents(p.amountCents)}</td></tr>`).join('')}</table>` : ''}

    ${returns.length ? `<h2>Cambios de producto</h2>${returns
      .map(
        (r) => `<table><tr><td><b>${esc(r.folio)}</b> · ${esc(formatDateTime(r.createdAt))}${r.exchangeSaleFolio ? `<div class="tag">↔ Cambio por la venta ${esc(r.exchangeSaleFolio)}</div>` : ''}
          ${r.items.map((i) => `<div>${i.quantity} × ${esc(i.nameSnapshot)}</div>`).join('')}<div class="muted">${esc(r.reason)}</div>
          ${r.creditCents ? `<div class="muted">Crédito aplicado al cambio: ${formatCents(r.creditCents)}</div>` : ''}
          ${r.refundCents ? `<div>Dinero devuelto: <b>${formatCents(r.refundCents)}</b> · ${esc(PAYMENT_METHOD_LABELS[r.refundMethod] ?? r.refundMethod)}</div>` : ''}</td>
          <td class="n">${formatCents(r.valueCents)}</td></tr></table>`,
      )
      .join('')}` : ''}

    ${cancelled ? `<div class="note"><b>Cancelada${sale.cancelledAt ? ` · ${esc(formatDateTime(sale.cancelledAt))}` : ''}.</b> ${esc(sale.cancelReason ?? '')}</div>` : ''}
    ${sale.notes ? `<div class="note">Notas: ${esc(sale.notes)}</div>` : ''}
  `;
  return pdfDocument({ title: `Venta ${sale.folio}`, heading: `Venta ${sale.folio}`, lines: [formatDateTime(sale.createdAt), data.sellerName ? `Atendió: ${data.sellerName}` : ''].filter(Boolean), body });
}
