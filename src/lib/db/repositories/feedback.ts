import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/id";
import type { FeedbackRecord } from "@/types";

export function createFeedback(
  restaurantId: string,
  deviceId: string,
  rating: number,
  comment?: string,
  tableId?: string,
  orderId?: string
): FeedbackRecord {
  const db = getDb();
  const id = newId("fb");
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO feedback (id, restaurant_id, table_id, order_id, device_id, rating, comment, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, restaurantId, tableId ?? null, orderId ?? null, deviceId, rating, comment?.trim() || null, now);

  return {
    id,
    restaurantId,
    rating,
    comment: comment?.trim() || null,
    createdAt: now,
  };
}
