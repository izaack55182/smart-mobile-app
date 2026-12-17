export type CashSession = {
  id: number;
  status: 'open' | 'closed';
  openingFloatCents: number;
  openedAt: string;
  /** Desde cuándo cuenta el turno: 00:00 del día de apertura o el cierre del turno anterior (lo más reciente). */
  coversFrom: string;
  openedById: number;
  closedAt: string | null;
  closedById: number | null;
  expectedCashCents: number | null;
  countedCashCents: number | null;
  /** contado − esperado: negativo = faltante, positivo = sobrante. */
  differenceCents: number | null;
  notes: string | null;
};

export type CashMovementType = 'in' | 'out';

export type CashMovement = {
  id: number;
  type: CashMovementType;
  amountCents: number;
  reason: string;
  userId: number;
  createdAt: string;
};

export type CashSummary = {
  openingFloatCents: number;
  cashSalesCents: number;
  cashRefundsCents: number;
  movementsInCents: number;
  movementsOutCents: number;
  expectedCashCents: number;
  cardSalesCents: number;
  transferSalesCents: number;
  salesCount: number;
};

/** GET /cash (y GET /cash/sessions/:id sin `open`). */
export type CurrentCash =
  | { open: false; session: null; summary: null; movements: [] }
  | { open: true; session: CashSession; summary: CashSummary; movements: CashMovement[] };

export type CashSessionDetail = { session: CashSession; summary: CashSummary; movements: CashMovement[] };
