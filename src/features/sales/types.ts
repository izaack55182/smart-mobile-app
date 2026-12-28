export type SaleStatus = 'completed' | 'cancelled';
export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'exchange';

export type { Page } from '@/lib/pagination';

/** Item de GET /sales. */
export type SaleListItem = {
  id: number;
  folio: string;
  status: SaleStatus;
  source: 'web' | 'mobile';
  needsReview: boolean;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  createdAt: string;
  sellerName: string | null;
  itemsCount: number;
};

export type SaleFilters = {
  search?: string;
  status?: SaleStatus;
  from?: string;
  to?: string;
  needsReview?: boolean;
  /** Solo con `sale.report`; sin ese permiso el servidor lo ignora. */
  sellerId?: number;
};

export type Sale = {
  id: number;
  folio: string;
  status: SaleStatus;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  changeCents: number;
  notes: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  source: 'web' | 'mobile';
  needsReview: boolean;
  reviewReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type SaleLine = {
  id: number;
  nameSnapshot: string;
  skuSnapshot: string | null;
  unitPriceCentsSnapshot: number;
  quantity: number;
  lineTotalCents: number;
  imageUrl: string | null;
  returnedQuantity: number;
  refundedCents: number;
};

export type SalePayment = { id: number; method: PaymentMethod; amountCents: number; reference: string | null };

export type SaleReturn = {
  id: number;
  folio: string;
  reason: string;
  refundMethod: PaymentMethod;
  refundCents: number;
  creditCents: number;
  valueCents: number;
  exchangeSaleFolio: string | null;
  createdAt: string;
  createdByName: string | null;
  items: { id: number; nameSnapshot: string; quantity: number; refundCents: number; restocked: boolean }[];
};

/** GET /sales/:id. */
export type SaleDetail = {
  sale: Sale;
  sellerName: string | null;
  items: SaleLine[];
  payments: SalePayment[];
  returns: SaleReturn[];
};

export type RefundMethod = PaymentMethod;

/** Item de GET /returns. */
export type ReturnListItem = {
  id: number;
  folio: string;
  saleId: number;
  saleFolio: string;
  reason: string;
  refundMethod: RefundMethod;
  refundCents: number;
  creditCents: number;
  createdAt: string;
  createdByName: string | null;
  itemsCount: number;
};

export type ReturnFilters = {
  search?: string;
  /** Solo con `sale.report`; sin ese permiso el servidor lo ignora. */
  sellerId?: number;
  refundMethod?: RefundMethod;
  from?: string;
  to?: string;
};

/** GET /reports/daily → report. */
export type DailyReport = {
  dateKey: string;
  summary: {
    salesCount: number;
    itemsCount: number;
    subtotalCents: number;
    discountCents: number;
    totalCents: number;
    averageTicketCents: number;
    cancelledCount: number;
    cancelledCents: number;
    returnsCount: number;
    returnsCents: number;
    netCents: number;
  };
  sales: {
    id: number;
    folio: string;
    createdAt: string;
    status: SaleStatus;
    subtotalCents: number;
    discountCents: number;
    totalCents: number;
    cancelReason: string | null;
    sellerName: string | null;
    itemsCount: number;
    refundedCents: number;
    netCents: number;
    /** Si esta venta es el producto nuevo de un cambio: de qué venta y devolución viene. `null` = venta normal; ausente = servidor anterior. */
    exchangeFor?: { returnFolio: string; saleId: number; saleFolio: string; returnValueCents: number } | null;
  }[];
  payments: { method: PaymentMethod; collectedCents: number; refundedCents: number; netCents: number }[];
  returns: {
    id: number;
    folio: string;
    createdAt: string;
    refundMethod: RefundMethod;
    refundCents: number;
    creditCents: number;
    valueCents: number;
    reason: string;
    saleId: number;
    saleFolio: string;
    sellerName: string | null;
  }[];
  products: { name: string; sku: string | null; quantity: number; totalCents: number }[];
  sellers: { name: string; count: number; soldCents: number; returnedCents: number; netCents: number }[];
};

export type DailyReportResponse = { report: DailyReport; timeZone: string; generatedAt: string };

export type ReportPeriod = 'today' | 'yesterday' | 'week' | 'last-week' | 'month' | 'last-month';

/** GET /reports/sales → report: el reporte diario ampliado a un rango (y opcionalmente a un vendedor). */
export type SalesReport = DailyReport & {
  fromKey: string;
  toKey: string;
  sellerId: number | null;
  sellerName: string | null;
  /** false en rangos de más de 31 días: las ventas llegan sin artículos. */
  itemsIncluded: boolean;
  byDay: { dateKey: string; salesCount: number; totalCents: number; cancelledCount: number; returnsCount: number; returnsCents: number; netCents: number }[];
};

export type SalesReportFilters = { period?: ReportPeriod; date?: string; from?: string; to?: string; sellerId?: number };

export type SalesReportResponse = {
  report: SalesReport;
  /** true con `sale.report`: puede ver a todos los vendedores y filtrar por uno. */
  canSeeAllSellers: boolean;
  /** Vendedores para el filtro; vacío sin `sale.report`. */
  sellers: { id: number; name: string }[];
  period: ReportPeriod | 'custom';
  timeZone: string;
  generatedAt: string;
};

export type SalePaymentMethod = 'cash' | 'card' | 'transfer';

/** Cuerpo de un evento `sale` de POST /sync. */
export type SyncSalePayload = {
  items: { productVariantId: number; quantity: number; unitPriceCents: number }[];
  payments: { method: SalePaymentMethod; amountCents: number }[];
  discountCents: number;
  notes?: string;
};

export type SyncResult = {
  clientEventId: string;
  status: 'applied' | 'duplicate' | 'rejected';
  result?: { type: string; id: number | null; folio?: string; totalCents?: number; changeCents?: number; needsReview?: boolean };
  error?: { code: string; message: string };
};

export type OutboxStatus = 'pending' | 'rejected' | 'synced';

/** Venta guardada en el teléfono. */
export type OutboxSale = {
  clientEventId: string;
  occurredAt: string;
  payload: SyncSalePayload;
  /** Nombres para mostrarla (el payload solo trae ids). */
  summary: { name: string; quantity: number; unitPriceCents: number }[];
  totalCents: number;
  changeCents: number;
  status: OutboxStatus;
  attempts: number;
  errorCode: string | null;
  errorMessage: string | null;
  serverSaleId: number | null;
  folio: string | null;
  createdAt: number;
  userId: number | null;
  userName: string | null;
};

/** Cuerpo de POST /sales/:id/returns. */
export type ReturnInput = {
  items: { saleItemId: number; quantity: number; restock: boolean }[];
  exchangeItems?: { productVariantId: number; quantity: number }[];
  refundMethod: 'cash' | 'card' | 'transfer';
  reason: string;
};

export type ReturnResult = {
  id: number;
  folio: string;
  saleId: number;
  valueCents: number;
  cashRefundCents: number;
  exchangeSale: { id: number; folio: string; totalCents: number } | null;
  /** Positivo: el cliente pagó diferencia. Negativo: se le devolvió dinero. */
  differenceCents: number;
};
