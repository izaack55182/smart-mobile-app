import { useCallback, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import * as Crypto from 'expo-crypto';
import { queryClient } from '@/lib/query-client';
import { ApiError } from '@/lib/api';
import { fetchVariantByCode } from '@/features/catalog/api/catalog';
import { refreshCatalog } from '@/features/catalog/sync/refresh-catalog';
import { createStockMovement } from '../api/stock-movements';
import { MANUAL_MOVEMENT_OPTIONS } from '../constants';
import type { ManualMovementType } from '../types';

export type EntryLine = {
  variantId: number;
  productName: string;
  variantName: string;
  sku: string | null;
  barcode: string | null;
  imageUrl: string | null;
  /** Stock actual según el catálogo al escanear. */
  stockQuantity: number;
  quantity: number;
  status: 'idle' | 'ok' | 'error';
  error?: string;
  /** Idempotency-Key de este intento; se conserva para reintentar tras un fallo de red. */
  key?: string;
};

const SAME_CODE_COOLDOWN_MS = 1200;

/**
 * Registro de inventario por escáner: acumula piezas por variante y envía UN movimiento
 * por variante, cada uno con su propia Idempotency-Key (flujo del contrato, §8).
 */
export function useStockEntry() {
  const [lines, setLines] = useState<EntryLine[]>([]);
  const [type, setTypeState] = useState<ManualMovementType>('purchase');
  const [notes, setNotesState] = useState('');
  const [looking, setLooking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  /** Último código escaneado que no está en el catálogo (para ofrecer asignarlo o crear la variante). */
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: number; failed: number } | null>(null);

  const last = useRef({ code: '', at: 0 });
  const busy = useRef(false);

  const resetKeys = (ls: EntryLine[]) => ls.map((l) => ({ ...l, key: undefined }));

  const addCode = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      const now = Date.now();
      if (!code || busy.current) return;
      if (last.current.code === code && now - last.current.at < SAME_CODE_COOLDOWN_MS) return;
      last.current = { code, at: now };
      setResult(null);

      // ¿Ya está en la lista? Suma una pieza sin ir al servidor.
      let found = false;
      setLines((ls) =>
        ls.map((l) => {
          if (l.barcode === code || l.sku === code) {
            found = true;
            return { ...l, quantity: l.quantity + 1, status: 'idle', error: undefined, key: undefined };
          }
          return l;
        }),
      );
      if (found) {
        Vibration.vibrate(40);
        setMessage(null);
        return;
      }

      busy.current = true;
      setLooking(true);
      try {
        const item = await fetchVariantByCode(code);
        if (!item) {
          Vibration.vibrate([0, 80, 60, 80]);
          setMessage(null);
          setUnknownCode(code);
          return;
        }
        Vibration.vibrate(40);
        setMessage(null);
        setUnknownCode(null);
        setLines((ls) =>
          ls.some((l) => l.variantId === item.id)
            ? ls.map((l) => (l.variantId === item.id ? { ...l, quantity: l.quantity + 1, status: 'idle', key: undefined } : l))
            : [
                ...ls,
                {
                  variantId: item.id,
                  productName: item.productName,
                  variantName: item.variantName,
                  sku: item.sku,
                  barcode: item.barcode,
                  imageUrl: item.imageUrl,
                  stockQuantity: item.stockQuantity,
                  quantity: 1,
                  status: 'idle',
                },
              ],
        );
      } catch (e) {
        setMessage({ kind: 'error', text: e instanceof ApiError ? e.message : 'No se pudo consultar el catálogo.' });
      } finally {
        busy.current = false;
        setLooking(false);
      }
    },
    [],
  );

  /** Vuelve a procesar un código (p. ej. tras asignarlo a una variante), saltando la espera entre lecturas iguales. */
  const retryCode = (code: string) => {
    last.current = { code: '', at: 0 };
    return addCode(code);
  };

  const change = (variantId: number, delta: number) =>
    setLines((ls) =>
      ls
        .map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(0, l.quantity + delta), status: 'idle' as const, error: undefined, key: undefined } : l))
        .filter((l) => l.quantity > 0),
    );
  const remove = (variantId: number) => setLines((ls) => ls.filter((l) => l.variantId !== variantId));

  const setType = (t: ManualMovementType) => {
    setTypeState(t);
    setLines(resetKeys);
  };
  const setNotes = (n: string) => {
    setNotesState(n);
    setLines(resetKeys);
  };

  const notesRequired = MANUAL_MOVEMENT_OPTIONS.find((o) => o.value === type)?.notesRequired ?? false;
  const pending = lines.filter((l) => l.status !== 'ok');
  const canSubmit = pending.length > 0 && !submitting && (!notesRequired || notes.trim().length > 0);

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setMessage(null);
    const snapshot = pending.map((l) => ({ ...l, key: l.key ?? Crypto.randomUUID() }));
    setLines((ls) => ls.map((l) => snapshot.find((s) => s.variantId === l.variantId) ?? l));

    let okCount = 0;
    for (const line of snapshot) {
      try {
        await createStockMovement(
          { variantId: line.variantId, type, quantity: line.quantity, notes: notes.trim() || undefined },
          line.key!,
        );
        okCount++;
        setLines((ls) => ls.map((l) => (l.variantId === line.variantId ? { ...l, status: 'ok', error: undefined } : l)));
      } catch (e) {
        const network = e instanceof ApiError && e.code === 'network_error';
        setLines((ls) =>
          ls.map((l) =>
            l.variantId === line.variantId
              ? {
                  ...l,
                  status: 'error',
                  error: e instanceof ApiError ? e.message : 'Error inesperado.',
                  // Fallo de red: se reintenta con la misma clave. Rechazo de negocio: clave nueva.
                  key: network ? line.key : undefined,
                }
              : l,
          ),
        );
      }
    }

    if (okCount > 0) {
      void queryClient.invalidateQueries({ queryKey: ['inventory'] });
      // El stock cambió en el servidor: se baja a la copia local.
      void refreshCatalog();
    }
    setResult({ ok: okCount, failed: snapshot.length - okCount });
    if (okCount === snapshot.length) {
      setLines([]);
      setNotesState('');
    }
    setSubmitting(false);
  };

  return { lines, type, setType, notes, setNotes, notesRequired, looking, submitting, message, unknownCode, clearUnknown: () => setUnknownCode(null), retryCode, result, clearResult: () => setResult(null), addCode, change, remove, submit, canSubmit, pendingCount: pending.length };
}
