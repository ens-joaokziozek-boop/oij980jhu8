import { getDb } from "@/lib/db/client";
import { randomUUID } from "node:crypto";

export type SessionType = "kitchen" | "financial" | "waiter" | "admin";

const PIN_COLUMN: Record<SessionType, string> = {
  kitchen: "kitchen_pin",
  waiter: "kitchen_pin", // equipe de salão usa o mesmo PIN operacional da cozinha
  financial: "financial_pin",
  admin: "admin_pin",
};

export function verifyPin(restaurantId: string, pin: string, type: SessionType): boolean {
  const db = getDb();
  const col = PIN_COLUMN[type];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = db.prepare(`SELECT ${col} AS pin FROM restaurants WHERE id = ?`).get(restaurantId) as any;
  return row?.pin === pin;
}

export function createSession(restaurantId: string, type: SessionType): string {
  const db = getDb();
  const id = randomUUID();
  const now = new Date();
  const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000); // 8 horas
  db.prepare(
    "INSERT INTO auth_sessions (id, restaurant_id, type, created_at, expires_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, restaurantId, type, now.toISOString(), expires.toISOString());
  return id;
}

export function validateSession(sessionId: string, restaurantId: string, type: SessionType): boolean {
  const db = getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = db.prepare(
    "SELECT expires_at FROM auth_sessions WHERE id = ? AND restaurant_id = ? AND type = ?"
  ).get(sessionId, restaurantId, type) as any;
  if (!row) return false;
  return new Date(row.expires_at) > new Date();
}

export function deleteSession(sessionId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM auth_sessions WHERE id = ?").run(sessionId);
}
