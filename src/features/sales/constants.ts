import type { PaymentMethod, SaleStatus } from './types';

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  completed: 'Completada',
  cancelled: 'Cancelada',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  exchange: 'Cambio de producto',
};

/** Tarjeta/tabla de "más vendidos" en el reporte y su PDF. Oculta por ahora. */
export const REPORT_SHOW_TOP_PRODUCTS = false;
