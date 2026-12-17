import { getDb } from '@/db/database';
import type { OutboxSale, OutboxStatus, SyncSalePayload } from '../types';

type Row = {
  client_event_id: string;
  occurred_at: string;
  payload: string;
  summary: string;
  total_cents: number;
  change_cents: number;
  status: OutboxStatus;
  attempts: number;
  error_code: string | null;
  error_message: string | null;
  server_sale_id: number | null;
  folio: string | null;
  created_at: number;
};

const toSale = (r: Row): OutboxSale => ({
  clientEventId: r.client_event_id,
  occurredAt: r.occurred_at,
  payload: JSON.parse(r.payload),
  summary: JSON.parse(r.summary),
  totalCents: r.total_cents,
  changeCents: r.change_cents,
  status: r.status,
  attempts: r.attempts,
  errorCode: r.error_code,
  errorMessage: r.error_message,
  serverSaleId: r.server_sale_id,
  folio: r.folio,
  createdAt: r.created_at,
});

export type NewOutboxSale = {
  clientEventId: string;
  occurredAt: string;
  payload: SyncSalePayload;
  summary: OutboxSale['summary'];
  totalCents: number;
  changeCents: number;
};

/**
 * Guarda la venta en el teléfono y descuenta el stock local (la copia del catálogo), para que
 * el siguiente cliente vea existencias coherentes aunque no haya red. El servidor es la verdad:
 * la siguiente sincronización del catálogo corrige cualquier diferencia.
 */
export async function enqueueSale(sale: NewOutboxSale) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO sale_outbox (client_event_id, occurred_at, payload, summary, total_cents, change_cents, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      sale.clientEventId,
      sale.occurredAt,
      JSON.stringify(sale.payload),
      JSON.stringify(sale.summary),
      sale.totalCents,
      sale.changeCents,
      Date.now(),
    );
    for (const item of sale.payload.items) {
      await db.runAsync('UPDATE catalog_items SET stock_quantity = stock_quantity - ? WHERE id = ?', item.quantity, item.productVariantId);
    }
  });
}

/** Ventas que requieren atención: pendientes de enviar y rechazadas. */
export async function listOutbox(): Promise<OutboxSale[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>("SELECT * FROM sale_outbox WHERE status <> 'synced' ORDER BY created_at DESC");
  return rows.map(toSale);
}

export async function getOutboxSale(clientEventId: string): Promise<OutboxSale | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>('SELECT * FROM sale_outbox WHERE client_event_id = ?', clientEventId);
  return row ? toSale(row) : null;
}

/** Las más antiguas primero, hasta `limit` (el servidor acepta 20 eventos por petición). */
export async function takePending(limit = 20): Promise<OutboxSale[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>("SELECT * FROM sale_outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?", limit);
  return rows.map(toSale);
}

export async function markSynced(clientEventId: string, serverSaleId: number | null, folio: string | null) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE sale_outbox SET status = 'synced', server_sale_id = ?, folio = ?, error_code = NULL, error_message = NULL WHERE client_event_id = ?",
    serverSaleId,
    folio,
    clientEventId,
  );
}

export async function markRejected(clientEventId: string, code: string, message: string) {
  const db = await getDb();
  await db.runAsync("UPDATE sale_outbox SET status = 'rejected', error_code = ?, error_message = ? WHERE client_event_id = ?", code, message, clientEventId);
}

export async function bumpAttempts(ids: string[]) {
  if (!ids.length) return;
  const db = await getDb();
  await db.runAsync(`UPDATE sale_outbox SET attempts = attempts + 1 WHERE client_event_id IN (${ids.map(() => '?').join(',')})`, ...ids);
}

/** Descarta una venta rechazada (el usuario ya la revisó). */
export async function discardRejected(clientEventId: string) {
  const db = await getDb();
  await db.runAsync("DELETE FROM sale_outbox WHERE client_event_id = ? AND status = 'rejected'", clientEventId);
}

/** Las ya enviadas se conservan un día (para mostrar el folio) y luego se borran. */
export async function purgeSynced() {
  const db = await getDb();
  await db.runAsync("DELETE FROM sale_outbox WHERE status = 'synced' AND created_at < ?", Date.now() - 24 * 60 * 60 * 1000);
}
