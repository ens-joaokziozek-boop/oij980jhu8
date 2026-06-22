import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/id";
import { mapBillRequest } from "@/lib/db/mappers";
import type { BillRequestRecord } from "@/types";

export function createBillRequest(
  restaurantId: string,
  tableId: string,
  deviceId: string,
  paymentPreference?: string
): BillRequestRecord {
  const db = getDb();
  const id = newId("br");
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO bill_requests (id, restaurant_id, table_id, device_id, payment_preference, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, restaurantId, tableId, deviceId, paymentPreference ?? null, now);

  return {
    id,
    restaurantId,
    tableId,
    paymentPreference: paymentPreference ?? null,
    status: "pending",
    createdAt: now,
  };
}

export function getPendingBillRequestForTable(tableId: string): BillRequestRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM bill_requests WHERE table_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1"
    )
    .get(tableId);
  return row ? mapBillRequest(row) : null;
}

export interface BillRequestWithTable {
  id: string;
  tableId: string;
  tableLabel: string;
  paymentPreference: string | null;
  status: string;
  createdAt: string;
  totalCents: number;
}

/** Todas as solicitações de conta pendentes do restaurante — para o app do Garçom. */
export function listPendingBillRequests(restaurantId: string): BillRequestWithTable[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT br.id, br.table_id, rt.label AS table_label, br.payment_preference, br.status, br.created_at
    FROM bill_requests br
    JOIN restaurant_tables rt ON rt.id = br.table_id
    WHERE br.restaurant_id = ? AND br.status = 'pending'
    ORDER BY br.created_at ASC
  `).all(restaurantId) as {
    id: string; table_id: string; table_label: string;
    payment_preference: string | null; status: string; created_at: string;
  }[];

  return rows.map((r) => {
    // Soma os pedidos ativos da mesa (não cancelados) feitos hoje, como referência de valor a cobrar.
    const totalRow = db.prepare(`
      SELECT COALESCE(SUM(subtotal_cents), 0) AS total
      FROM orders
      WHERE table_id = ? AND status != 'cancelled'
        AND substr(created_at, 1, 10) = substr(?, 1, 10)
    `).get(r.table_id, r.created_at) as { total: number };

    return {
      id: r.id,
      tableId: r.table_id,
      tableLabel: r.table_label,
      paymentPreference: r.payment_preference,
      status: r.status,
      createdAt: r.created_at,
      totalCents: totalRow.total,
    };
  });
}

/** Fecha a solicitação de conta (garçom confirmou que a mesa foi paga/fechada). */
export function closeBillRequest(requestId: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE bill_requests SET status = 'closed', closed_at = ? WHERE id = ?"
  ).run(new Date().toISOString(), requestId);
}
