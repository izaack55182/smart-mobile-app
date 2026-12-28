import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import * as Crypto from 'expo-crypto';
import { queryClient } from '@/lib/query-client';
import { ApiError } from '@/lib/api';
import { useScanGuard } from '@/hooks/use-scan-guard';
import { fetchVariantByCode } from '@/features/catalog/api/catalog';
import type { CatalogItem } from '@/features/catalog/types';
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


/** Suma una pieza. Si la línea ya se había registrado, empieza en 1 para no enviar dos veces las anteriores. */
const addPiece = (l: EntryLine): EntryLine => ({ ...l, quantity: l.status === 'ok' ? 1 : l.quantity + 1, status: 'idle', error: undefined, key: undefined });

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

  const scanGuard = useScanGuard();
  const busy = useRef(false);
  // Lista vigente para consultarla desde `addCode` sin recrearlo en cada cambio.
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  const resetKeys = (ls: EntryLine[]) => ls.map((l) => ({ ...l, key: undefined }));

  /** Suma una pieza de la variante; si no está en la lista, la agrega. */
  const addItem = useCallback((item: CatalogItem) => {
    Vibration.vibrate(40);
    setResult(null);
    setMessage(null);
    setUnknownCode(null);
    setLines((ls) =>
      ls.some((l) => l.variantId === item.id)
        ? ls.map((l) => (l.variantId === item.id ? addPiece(l) : l))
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
  }, []);

  const addCode = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      // Se registra la lectura aunque haya una consulta en curso: así el código que sigue enfrente no cuenta como nuevo al terminar.
      const fresh = scanGuard.accept(code);
      if (!fresh || busy.current) return;
      setResult(null);

      // ¿Ya está en la lista? Suma una pieza sin ir al servidor.
      const existing = linesRef.current.find((l) => l.barcode === code) ?? linesRef.current.find((l) => l.sku === code);
      if (existing) {
        Vibration.vibrate(40);
        setMessage(null);
        setLines((ls) => ls.map((l) => (l.variantId === existing.variantId ? addPiece(l) : l)));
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
        addItem(item);
      } catch (e) {
        setMessage({ kind: 'error', text: e instanceof ApiError ? e.message : 'No se pudo consultar el catálogo.' });
      } finally {
        busy.current = false;
        setLooking(false);
      }
    },
    [addItem, scanGuard],
  );

  /** Vuelve a procesar un código (p. ej. tras asignarlo a una variante), saltando la espera entre lecturas iguales. */
  const retryCode = (code: string) => {
    scanGuard.reset();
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

  return { lines, type, setType, notes, setNotes, notesRequired, looking, submitting, message, unknownCode, clearUnknown: () => setUnknownCode(null), retryCode, result, clearResult: () => setResult(null), addCode, addItem, change, remove, submit, canSubmit, pendingCount: pending.length };
}
