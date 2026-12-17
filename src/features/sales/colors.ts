import type { PaymentMethod } from './types';

// Paleta compartida por el cierre del día y el detalle de venta.
export const SALE_COLORS = {
  sales: '#255c4b', // verde de marca
  cancelled: '#dc2626',
  returns: '#d97706',
  discount: '#2563eb',
  review: '#d97706',
  payment: { cash: '#0284c7', card: '#7c3aed', transfer: '#0891b2', exchange: '#d97706' } as Record<PaymentMethod, string>,
};

/** Color con ~12% de opacidad, para fondos de iconos y etiquetas. */
export const tint = (hex: string) => `${hex}1f`;

export const PAYMENT_ICONS: Record<PaymentMethod, string> = {
  cash: 'cash-outline',
  card: 'card-outline',
  transfer: 'swap-horizontal-outline',
  exchange: 'repeat-outline',
};
