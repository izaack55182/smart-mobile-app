import * as Crypto from 'expo-crypto';
import { ApiError } from '@/lib/api';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Ejecuta una operación con `Idempotency-Key`. La clave se genera al invocarla (al tocar el botón) y,
 * si falla la red y no se sabe si llegó, se reintenta con la MISMA clave (contrato §1.5).
 */
export async function withIdempotency<T>(run: (key: string) => Promise<T>, attempts = 3): Promise<T> {
  const key = Crypto.randomUUID();
  for (let i = 1; ; i++) {
    try {
      return await run(key);
    } catch (e) {
      const network = e instanceof ApiError && e.code === 'network_error';
      if (!network || i >= attempts) throw e;
      await sleep(1000 * i);
    }
  }
}
