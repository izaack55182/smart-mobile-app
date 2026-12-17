export const PERMISSIONS = {
  mobileAccess: 'mobile.access',
  saleView: 'sale.view',
  saleCreate: 'sale.create',
  saleCancel: 'sale.cancel',
  saleReturn: 'sale.return',
  saleReturnExpired: 'sale.return_expired',
  /** Reportes de todos los vendedores (y filtrar por uno). Sin él, el reporte es solo del propio usuario. */
  saleReport: 'sale.report',
  /** Subir la foto de una variante (POST /uploads). */
  fileManage: 'file.manage',
  /** Ver la caja (turno actual e historial de cortes). */
  cashView: 'cash.view',
  /** Abrir caja, registrar entradas/retiros y hacer el corte. */
  cashManage: 'cash.manage',
  productView: 'product.view',
  productEdit: 'product.edit',
  productStock: 'product.stock',
  productMovements: 'product.movements',
  /** Ver quién registró cada movimiento de inventario. Sin él, `userName` llega null. */
  productMovementsUsers: 'product.movements_users',
} as const;
