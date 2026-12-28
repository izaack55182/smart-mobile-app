import { API_URL as BASE_URL } from '@/config/env';
import { reportServerError } from '@/lib/sentry';

export type ApiUser = { id: number; name: string; username: string };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setToken = (t: string | null) => {
  token = t;
};
let onForbidden: (() => void) | null = null;
/** Se invoca cuando el servidor responde 403: los permisos del usuario pudieron cambiar. */
export const setForbiddenHandler = (fn: (() => void) | null) => {
  onForbidden = fn;
};
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; idempotencyKey?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Sin conexión con el servidor.');
  }

  // El limite de peticiones (429) responde texto plano, no JSON.
  if (res.status === 429) {
    throw new ApiError(429, 'rate_limited', 'Demasiados intentos. Espera un momento.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    const err = new ApiError(
      res.status,
      e?.code ?? 'unknown',
      e?.message ?? 'Error inesperado.',
      e?.details,
    );
    // Token vencido/revocado: cerrar sesion local (no aplica al login fallido).
    // Los 4xx son respuestas esperadas (validación, permisos); los 5xx son fallos del servidor y se reportan.
    if (err.status >= 500) reportServerError(err, { method: opts.method ?? 'GET', path, status: err.status, code: err.code });
    if (err.code === 'unauthorized') onUnauthorized?.();
    if (err.status === 403 && path !== '/me') onForbidden?.();
    throw err;
  }
  return data as T;
}
