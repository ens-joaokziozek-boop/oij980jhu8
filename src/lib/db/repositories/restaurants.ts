import { getDb } from "@/lib/db/client";
import { mapRestaurant, mapTable } from "@/lib/db/mappers";
import type { Restaurant, RestaurantTableInfo } from "@/types";

export function getRestaurantBySlug(slug: string): Restaurant | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM restaurants WHERE slug = ? AND is_active = 1")
    .get(slug);
  return row ? mapRestaurant(row) : null;
}

export function getTableByToken(
  restaurantId: string,
  qrToken: string
): RestaurantTableInfo | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM restaurant_tables WHERE restaurant_id = ? AND qr_token = ? AND is_active = 1"
    )
    .get(restaurantId, qrToken);
  return row ? mapTable(row) : null;
}

export function getTableById(tableId: string): RestaurantTableInfo | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM restaurant_tables WHERE id = ?")
    .get(tableId);
  return row ? mapTable(row) : null;
}

/** Usado pela página inicial de demonstração do produto (lista os tenants ativos). */
export function listActiveRestaurants(): Restaurant[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM restaurants WHERE is_active = 1 ORDER BY name ASC").all();
  return rows.map((r) => mapRestaurant(r as never));
}

/** Usado pela página inicial de demonstração do produto (lista as mesas de um restaurante). */
export function listTablesForRestaurant(restaurantId: string): RestaurantTableInfo[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM restaurant_tables WHERE restaurant_id = ? AND is_active = 1 ORDER BY label ASC")
    .all(restaurantId);
  return rows.map((r) => mapTable(r as never));
}
