import { getDb } from "@/lib/db/client";

export interface FinancialSummary {
  totalRevenueCents: number;
  totalOrders: number;
  averageTicketCents: number;
  totalServiceFeeCents: number;
  serviceFeePct: number;
  paymentBreakdown: { method: string; count: number; totalCents: number }[];
  hourlyRevenue: { hour: string; totalCents: number }[];
}

export interface FinancialOrder {
  id: string;
  ticketNumber: number;
  tableLabel: string;
  status: string;
  subtotalCents: number;
  serviceFeeCents: number;
  totalCents: number;
  paymentPreference: string | null;
  itemCount: number;
  createdAt: string;
}

export function getFinancialSummary(
  restaurantId: string,
  dateFrom: string,
  dateTo: string
): FinancialSummary {
  const db = getDb();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const restaurant = db.prepare("SELECT service_fee_pct FROM restaurants WHERE id = ?").get(restaurantId) as any;
  const serviceFeePct: number = restaurant?.service_fee_pct ?? 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const summaryRow = db.prepare(`
    SELECT
      COALESCE(SUM(subtotal_cents), 0) AS total_revenue,
      COUNT(*) AS total_orders
    FROM orders
    WHERE restaurant_id = ?
      AND status NOT IN ('cancelled')
      AND substr(created_at, 1, 10) >= ?
      AND substr(created_at, 1, 10) <= ?
  `).get(restaurantId, dateFrom, dateTo) as any;

  const totalRevenueCents: number = summaryRow?.total_revenue ?? 0;
  const totalOrders: number = summaryRow?.total_orders ?? 0;
  const averageTicketCents = totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;
  const totalServiceFeeCents = Math.round(totalRevenueCents * (serviceFeePct / 100));

  // Breakdown por preferência de pagamento (via bill_requests)
  const paymentRows = db.prepare(`
    SELECT
      COALESCE(br.payment_preference, 'indefinido') AS method,
      COUNT(DISTINCT o.id) AS cnt,
      COALESCE(SUM(o.subtotal_cents), 0) AS total
    FROM orders o
    LEFT JOIN bill_requests br ON br.table_id = o.table_id
      AND substr(br.created_at, 1, 10) = substr(o.created_at, 1, 10)
    WHERE o.restaurant_id = ?
      AND o.status NOT IN ('cancelled')
      AND substr(o.created_at, 1, 10) >= ?
      AND substr(o.created_at, 1, 10) <= ?
    GROUP BY method
    ORDER BY total DESC
  `).all(restaurantId, dateFrom, dateTo) as { method: string; cnt: number; total: number }[];

  const paymentBreakdown = paymentRows.map((r) => ({
    method: r.method,
    count: r.cnt,
    totalCents: r.total,
  }));

  // Receita por hora do dia
  const hourlyRows = db.prepare(`
    SELECT
      substr(created_at, 12, 2) AS hour,
      SUM(subtotal_cents) AS total
    FROM orders
    WHERE restaurant_id = ?
      AND status NOT IN ('cancelled')
      AND substr(created_at, 1, 10) >= ?
      AND substr(created_at, 1, 10) <= ?
    GROUP BY hour
    ORDER BY hour ASC
  `).all(restaurantId, dateFrom, dateTo) as { hour: string; total: number }[];

  const hourlyRevenue = hourlyRows.map((r) => ({
    hour: `${r.hour}h`,
    totalCents: r.total,
  }));

  return {
    totalRevenueCents,
    totalOrders,
    averageTicketCents,
    totalServiceFeeCents,
    serviceFeePct,
    paymentBreakdown,
    hourlyRevenue,
  };
}

export function listOrdersForFinancial(
  restaurantId: string,
  dateFrom: string,
  dateTo: string,
  limit = 100
): FinancialOrder[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      o.id,
      o.ticket_number,
      rt.label AS table_label,
      o.status,
      o.subtotal_cents,
      o.created_at,
      (SELECT br.payment_preference FROM bill_requests br
        WHERE br.table_id = o.table_id AND br.status = 'pending'
        ORDER BY br.created_at DESC LIMIT 1) AS payment_preference,
      (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
    FROM orders o
    JOIN restaurant_tables rt ON rt.id = o.table_id
    WHERE o.restaurant_id = ?
      AND substr(o.created_at, 1, 10) >= ?
      AND substr(o.created_at, 1, 10) <= ?
    ORDER BY o.created_at DESC
    LIMIT ?
  `).all(restaurantId, dateFrom, dateTo, limit) as {
    id: string;
    ticket_number: number;
    table_label: string;
    status: string;
    subtotal_cents: number;
    created_at: string;
    payment_preference: string | null;
    item_count: number;
  }[];

  const serviceFeePct = (db.prepare("SELECT service_fee_pct FROM restaurants WHERE id = ?")
    .get(restaurantId) as { service_fee_pct: number } | undefined)?.service_fee_pct ?? 0;

  return rows.map((r) => {
    const serviceFeeCents = Math.round(r.subtotal_cents * (serviceFeePct / 100));
    return {
      id: r.id,
      ticketNumber: r.ticket_number,
      tableLabel: r.table_label,
      status: r.status,
      subtotalCents: r.subtotal_cents,
      serviceFeeCents,
      totalCents: r.subtotal_cents + serviceFeeCents,
      paymentPreference: r.payment_preference,
      itemCount: r.item_count,
      createdAt: r.created_at,
    };
  });
}
