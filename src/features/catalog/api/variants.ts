import { File, UploadType } from 'expo-file-system';
import { api, ApiError } from '@/lib/api';
import { type Page, toQuery } from '@/lib/pagination';
import type { BaseProduct, Category, NewVariantInput, NewVariantResult, UpdateVariantInput } from '../types';

/** GET /categories (solo activas). */
export const fetchCategories = () => api<{ items: Category[] }>('/categories').then((r) => r.items);

/** GET /products: productos base. Sin `status` el servidor omite los archivados. */
export const fetchBaseProducts = (filters: { categoryId?: number; search?: string }, cursor?: number) =>
  api<Page<BaseProduct>>(`/products?${toQuery({ limit: 50, cursor, ...filters })}`);

/** POST /products/:id/variants. Exige `Idempotency-Key`; reintenta con la MISMA clave ante fallos de red. */
export const createVariant = (productId: number, input: NewVariantInput, idempotencyKey: string) =>
  api<NewVariantResult>(`/products/${productId}/variants`, { method: 'POST', body: input, idempotencyKey });

/** PUT /variants/:id/barcode. Con `null` se quita el código. Error `409 barcode_in_use` si lo usa otra variante. */
export const setVariantBarcode = (variantId: number, barcode: string | null) =>
  api<{ id: number; barcode: string | null }>(`/variants/${variantId}/barcode`, { method: 'PUT', body: { barcode } });

/** POST /variants/:id/barcodes: agrega un código ADICIONAL (el mismo producto con otro empaque o color). `409 barcode_in_use` si lo usa otra variante. */
export const addVariantBarcode = (variantId: number, barcode: string) =>
  api<{ id: number; barcode: string | null; barcodes: string[] }>(`/variants/${variantId}/barcodes`, { method: 'POST', body: { barcode } });

/** DELETE /variants/:id/barcodes: quita un código adicional. */
export const removeVariantBarcode = (variantId: number, barcode: string) =>
  api<{ id: number; barcode: string | null; barcodes: string[] }>(`/variants/${variantId}/barcodes`, { method: 'DELETE', body: { barcode } });

type UploadTicket = { uploadUrl: string; method: string; headers: Record<string, string>; key: string; publicUrl: string; expiresInSeconds: number };

export type LocalPhoto = { uri: string; mimeType?: string | null; fileName?: string | null; fileSize?: number | null };

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const TYPE_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/**
 * Sube una foto a R2 (POST /uploads y luego PUT a la URL firmada con EXACTAMENTE el Content-Type indicado)
 * y devuelve la `publicUrl` para mandarla como `imageUrl` al crear la variante.
 */
export async function uploadPhoto(photo: LocalPhoto): Promise<string> {
  // Se sube el archivo con la subida nativa de expo-file-system (cuerpo binario crudo). `fetch` con un Blob
  // desde un URI local es poco fiable en Android y puede enviar el cuerpo vacío.
  const file = new File(photo.uri);
  const size = photo.fileSize || file.size;
  if (!size) throw new ApiError(0, 'invalid_image', 'No se pudo leer la foto. Vuelve a elegirla.');
  const extension = (photo.fileName ?? photo.uri).split('.').pop()?.toLowerCase() ?? '';
  const contentType = (photo.mimeType ?? '').toLowerCase().replace('image/jpg', 'image/jpeg') || TYPE_BY_EXTENSION[extension] || '';
  if (!ALLOWED_IMAGE_TYPES.includes(contentType)) throw new ApiError(0, 'invalid_image', 'Formato no permitido. Usa JPG, PNG, WebP o HEIC.');
  if (size > MAX_IMAGE_BYTES) throw new ApiError(0, 'invalid_image', 'La foto pesa más de 10 MB.');

  const ticket = await api<UploadTicket>('/uploads', {
    method: 'POST',
    body: { fileName: photo.fileName ?? `foto.${extension || 'jpg'}`, contentType, size },
  });

  // 1) PUT directo a R2 con EXACTAMENTE el Content-Type firmado. En una app nativa no hay CORS.
  let result: Awaited<ReturnType<File['upload']>>;
  try {
    result = await file.upload(ticket.uploadUrl, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { ...ticket.headers, 'Content-Type': contentType },
    });
  } catch (e) {
    if (__DEV__) console.warn('[upload] PUT a R2 sin respuesta', e);
    throw new ApiError(0, 'upload_failed', `No se pudo enviar la foto al almacenamiento${e instanceof Error ? ` (${e.message})` : ''}.`);
  }
  if (result.status < 200 || result.status >= 300) {
    const r2Code = /<Code>([^<]+)<\/Code>/.exec(result.body)?.[1];
    if (__DEV__) console.warn('[upload] R2 rechazó el PUT', result.status, result.body.slice(0, 300));
    throw new ApiError(result.status, 'upload_failed', `No se pudo subir la foto (R2 respondió ${result.status}${r2Code ? ` · ${r2Code}` : ''}).`);
  }

  // 2) Comprobar que la dirección pública sirve la imagen; si no, la variante quedaría con una foto rota.
  try {
    const check = await fetch(ticket.publicUrl, { headers: { Range: 'bytes=0-0' } });
    if (!check.ok) {
      if (__DEV__) console.warn('[upload] la URL pública no sirve la imagen', check.status, ticket.publicUrl);
      throw new ApiError(check.status, 'image_unreachable', `La foto se subió, pero su dirección pública no responde (HTTP ${check.status}). Revisa que el bucket de R2 tenga acceso público (R2_PUBLIC_URL).`);
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (__DEV__) console.warn('[upload] no se pudo abrir la URL pública', ticket.publicUrl, e);
    throw new ApiError(0, 'image_unreachable', 'La foto se subió, pero este teléfono no puede abrir su dirección pública. Revisa R2_PUBLIC_URL y el acceso público del bucket.');
  }
  return ticket.publicUrl;
}

/** PUT /variants/:id (`product.edit`). El stock no se edita aquí: cambia con movimientos de inventario. */
export const updateVariant = (variantId: number, input: UpdateVariantInput) =>
  api<NewVariantResult>(`/variants/${variantId}`, { method: 'PUT', body: input });
