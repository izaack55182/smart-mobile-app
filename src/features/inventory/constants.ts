import type { ManualMovementType, StockMovementType } from './types';

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  initial: 'Stock inicial',
  purchase: 'Entrada de mercancía',
  adjustment_in: 'Ajuste (aumento)',
  adjustment_out: 'Ajuste (disminución)',
  damage: 'Merma / daño',
  sale: 'Venta',
  sale_cancel: 'Venta cancelada',
  sale_return: 'Cambio de producto',
};

export const STOCK_MOVEMENT_TYPES = Object.keys(STOCK_MOVEMENT_LABELS) as StockMovementType[];


/** Tipos que el usuario puede registrar, y si exigen nota. */
export const MANUAL_MOVEMENT_OPTIONS: { value: ManualMovementType; label: string; notesRequired: boolean }[] = [
  { value: 'purchase', label: 'Entrada', notesRequired: false },
  { value: 'adjustment_in', label: 'Ajuste +', notesRequired: true },
  { value: 'adjustment_out', label: 'Ajuste −', notesRequired: true },
  { value: 'damage', label: 'Merma', notesRequired: true },
];

export const MOVEMENT_COLORS = { in: '#16a34a', out: '#dc2626', adjust: '#2563eb', sale: '#7c3aed', warn: '#d97706', neutral: '#717171' };

/** Icono, color y etiqueta corta de cada tipo de movimiento (para leerlos de un vistazo). */
export const MOVEMENT_META: Record<StockMovementType, { icon: string; color: string; short: string }> = {
  initial: { icon: 'flag', color: MOVEMENT_COLORS.neutral, short: 'Inicial' },
  purchase: { icon: 'arrow-down-circle', color: MOVEMENT_COLORS.in, short: 'Entrada' },
  adjustment_in: { icon: 'add-circle', color: MOVEMENT_COLORS.adjust, short: 'Ajuste +' },
  adjustment_out: { icon: 'remove-circle', color: MOVEMENT_COLORS.adjust, short: 'Ajuste −' },
  damage: { icon: 'warning', color: MOVEMENT_COLORS.out, short: 'Merma' },
  sale: { icon: 'cart', color: MOVEMENT_COLORS.sale, short: 'Venta' },
  sale_cancel: { icon: 'close-circle', color: MOVEMENT_COLORS.warn, short: 'Cancelación' },
  sale_return: { icon: 'return-down-back', color: MOVEMENT_COLORS.warn, short: 'Cambio' },
};
