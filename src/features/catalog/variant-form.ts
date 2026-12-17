import { ApiError } from '@/lib/api';

/** Código de barras válido para la API: 4–64 caracteres (letras, números, punto, guion y guion bajo). */
export const BARCODE_RE = /^[A-Za-z0-9._-]{4,64}$/;

/** Traduce el error del servidor a mensajes legibles para el formulario de variantes. */
export function describeVariantError(e: unknown): string[] {
  if (!(e instanceof ApiError)) return ['Error inesperado.'];
  if (e.code === 'barcode_in_use') return ['Ese código de barras ya lo usa otro producto.'];
  if (e.code === 'sku_in_use') return ['Ese SKU ya lo usa otro producto.'];
  if (e.code === 'not_found') return ['El producto ya no existe.'];
  if (e.code === 'validation_error') {
    const fields = e.details?.fields;
    if (fields && typeof fields === 'object') {
      const msgs = Object.values(fields as Record<string, unknown>).flatMap((v) => (Array.isArray(v) ? v : [v])).map(String);
      if (msgs.length) return msgs;
    }
  }
  return [e.message];
}
