import { useCallback, useMemo, useState } from 'react';
import type { CatalogItem } from '@/features/catalog/types';

export type CartLine = {
  variantId: number;
  name: string;
  variantName: string;
  sku: string | null;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  /** Stock local al agregarlo; solo para avisar, no bloquea la venta. */
  stock: number;
};

const MAX_QTY = 999;

export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);

  const add = useCallback((item: CatalogItem) => {
    setLines((ls) =>
      ls.some((l) => l.variantId === item.id)
        ? ls.map((l) => (l.variantId === item.id ? { ...l, quantity: Math.min(l.quantity + 1, MAX_QTY) } : l))
        : [
            ...ls,
            {
              variantId: item.id,
              name: item.productName,
              variantName: item.variantName,
              sku: item.sku,
              imageUrl: item.imageUrl,
              unitPriceCents: item.priceCents,
              quantity: 1,
              stock: item.stockQuantity,
            },
          ],
    );
  }, []);

  const change = useCallback((variantId: number, delta: number) => {
    setLines((ls) =>
      ls
        .map((l) => (l.variantId === variantId ? { ...l, quantity: Math.min(l.quantity + delta, MAX_QTY) } : l))
        .filter((l) => l.quantity > 0),
    );
  }, []);

  const remove = useCallback((variantId: number) => setLines((ls) => ls.filter((l) => l.variantId !== variantId)), []);
  const clear = useCallback(() => setLines([]), []);

  const subtotalCents = useMemo(() => lines.reduce((n, l) => n + l.unitPriceCents * l.quantity, 0), [lines]);
  const pieces = useMemo(() => lines.reduce((n, l) => n + l.quantity, 0), [lines]);

  return { lines, add, change, remove, clear, subtotalCents, pieces };
}
