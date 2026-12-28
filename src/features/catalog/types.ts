export type ProductStatus = 'draft' | 'active' | 'archived';

/** Item de GET /catalog: una variante con su producto y categoría. */
export type CatalogItem = {
  id: number;
  productId: number;
  productName: string;
  brand: string | null;
  categoryId: number;
  categoryName: string;
  variantName: string;
  sku: string | null;
  barcode: string | null;
  /** Códigos de barras adicionales (mismo producto, otro empaque o color). Vacía si no hay. */
  barcodes: string[];
  attributes: Record<string, string | number | boolean | null> | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stockQuantity: number;
  imageUrl: string | null;
  status: string;
  productStatus: ProductStatus;
  updatedAt: string;
};

export type CatalogFilters = {
  search?: string;
  /** Coincidencia exacta con código de barras o SKU (escáner). */
  code?: string;
  categoryId?: number;
  status?: ProductStatus;
  /** Solo productos y variantes activos (lo que se puede vender). */
  sellable?: boolean;
};

/** Item de GET /categories. */
export type Category = { id: number; name: string; slug: string; imageUrl: string | null; productsCount: number };

/** Item de GET /products: producto base con su cantidad de variantes. */
export type BaseProduct = {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  imageUrl: string | null;
  status: ProductStatus;
  categoryId: number;
  categoryName: string;
  variantsCount: number;
};

/** Cuerpo de POST /products/:id/variants. Obligatorios: `name` y `priceCents`. */
export type NewVariantInput = {
  name: string;
  priceCents: number;
  sku?: string;
  barcode?: string;
  stockQuantity?: number;
  imageUrl?: string;
  compatibleModel?: string;
  variantType?: string;
};

export type NewVariantResult = {
  id: number;
  productId: number;
  name: string;
  sku: string | null;
  barcode: string | null;
  priceCents: number;
  compareAtPriceCents?: number | null;
  stockQuantity: number;
  imageUrl: string | null;
  status: string;
  attributes?: Record<string, string | number | boolean | null> | null;
};

/** Cuerpo de PUT /variants/:id: solo cambian los campos que se envían y `null` quita el dato. */
export type UpdateVariantInput = {
  name?: string;
  sku?: string | null;
  barcode?: string | null;
  priceCents?: number;
  compareAtPriceCents?: number | null;
  imageUrl?: string | null;
  compatibleModel?: string | null;
  variantType?: string | null;
  isPopular?: boolean;
  status?: 'draft' | 'active' | 'archived';
};
