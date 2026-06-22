import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/id";
import { mapWaiterCall } from "@/lib/db/mappers";
import type { WaiterCallRecord } from "@/types";

export function createWaiterCall(
  restaurantId: string,
  tableId: string,
  deviceId: string,
  reason = "assistance"
): WaiterCallRecord {
  const db = getDb();
  const id = newId("wc");
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO waiter_calls (id, restaurant_id, table_id, device_id, reason, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, restaurantId, tableId, deviceId, reason, now);

  return {
    id,
    restaurantId,
    tableId,
    status: "pending",
    createdAt: now,
  };
}

/** Evita chamadas duplicadas: retorna chamada pendente já existente da mesa, se houver. */
export function getPendingCallForTable(tableId: string): WaiterCallRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM waiter_calls WHERE table_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1"
    )
    .get(tableId);
  return row ? mapWaiterCall(row) : null;
}

export interface WaiterCallWithTable {
  id: string;
  tableId: string;
  tableLabel: string;
  reason: string;
  status: string;
  createdAt: string;
}

/** Todas as chamadas pendentes do restaurante, com o rótulo da mesa — para o app do Garçom. */
export function listPendingWaiterCalls(restaurantId: string): WaiterCallWithTable[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT wc.id, wc.table_id, rt.label AS table_label, wc.reason, wc.status, wc.created_at
    FROM waiter_calls wc
    JOIN restaurant_tables rt ON rt.id = wc.table_id
    WHERE wc.restaurant_id = ? AND wc.status = 'pending'
    ORDER BY wc.created_at ASC
  `).all(restaurantId) as {
    id: string; table_id: string; table_label: string; reason: string; status: string; created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    tableId: r.table_id,
    tableLabel: r.table_label,
    reason: r.reason,
    status: r.status,
    createdAt: r.created_at,
  }));
}

/** Marca a chamada como resolvida (garçom já atendeu a mesa). */
export function resolveWaiterCall(callId: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE waiter_calls SET status = 'resolved', resolved_at = ? WHERE id = ?"
  ).run(new Date().toISOString(), callId);
}
