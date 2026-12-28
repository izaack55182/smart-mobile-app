import { useCallback, useMemo, useRef } from 'react';

/**
 * La cámara repite el mismo código varias veces por segundo mientras el producto sigue enfrente.
 * Un código cuenta como una sola lectura hasta que deja de verse este tiempo; así, dejar el producto
 * quieto 4 segundos suma una pieza, no una cada segundo. Para sumar otra, se aparta y se vuelve a mostrar.
 */
export const SCAN_RELEASE_MS = 1000;

export function useScanGuard() {
  const last = useRef({ code: '', seen: 0 });

  /** true si es una lectura nueva; false si es el mismo código que sigue enfrente de la cámara. */
  const accept = useCallback((code: string) => {
    const now = Date.now();
    const repeated = last.current.code === code && now - last.current.seen < SCAN_RELEASE_MS;
    // Se marca como visto en cada lectura, también en las repetidas: así la espera cuenta desde la última vez que se vio.
    last.current = { code, seen: now };
    return !repeated;
  }, []);

  const reset = useCallback(() => {
    last.current = { code: '', seen: 0 };
  }, []);

  return useMemo(() => ({ accept, reset }), [accept, reset]);
}
