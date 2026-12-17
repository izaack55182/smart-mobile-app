export type StockMovementType =
  | 'initial'
  | 'purchase'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'damage'
  | 'sale'
  | 'sale_cancel'
  | 'sale_return';

/** Item de GET /stock-movements. `quantity` lleva signo. */
export type StockMovement = {
  id: number;
  productVariantId: number | null;
  productName: string | null;
  variantName: string | null;
  sku: string | null;
  type: StockMovementType;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  referenceType: string | null;
  referenceId: number | null;
  notes: string | null;
  createdAt: string;
  userName: string | null;
};

export type StockMovementFilters = {
  search?: string;
  type?: StockMovementType;
  variantId?: number;
};

/** Tipos que se capturan a mano (POST /stock-movements). */
export type ManualMovementType = 'purchase' | 'adjustment_in' | 'adjustment_out' | 'damage';

export type StockMovementInput = {
  variantId: number;
  type: ManualMovementType;
  /** Siempre positiva; el signo lo define el tipo. */
  quantity: number;
  /** Obligatoria en ajustes y mermas. */
  notes?: string;
};

export type StockMovementResult = {
  id: number;
  productVariantId: number;
  type: ManualMovementType;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
};
