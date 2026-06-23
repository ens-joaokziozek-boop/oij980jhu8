import { getDb } from "@/lib/db/client";
import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";
import type { I18nText } from "@/types";

export interface AdminCategory {
  id: string;
  name: string;
  position: number;
  itemCount: number;
}

export interface AdminProduct {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isChefRecommendation: boolean;
  prepTimeMinutes: number;
  tags: string[];
  position: number;
}

function toI18n(text: string): string {
  // O proprietário cadastra em pt-BR; o mesmo texto preenche os três
  // idiomas como ponto de partida (tradução manual fica para uma fase futura).
  const value: I18nText = { "pt-BR": text, en: text, es: text };
  return JSON.stringify(value);
}

function fromI18n(json: string): string {
  try {
    const parsed = JSON.parse(json) as I18nText;
    return parsed["pt-BR"] ?? Object.values(parsed)[0] ?? "";
  } catch {
    return json;
  }
}

// ---------------------------------------------------------------------------
// CATEGORIAS
// ---------------------------------------------------------------------------

export function listAdminCategories(restaurantId: string): AdminCategory[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT c.id, c.name_i18n, c.position,
           (SELECT COUNT(*) FROM menu_items mi WHERE mi.category_id = c.id) AS item_count
    FROM categories c
    WHERE c.restaurant_id = ?
    ORDER BY c.position ASC
  `).all(restaurantId) as { id: string; name_i18n: string; position: number; item_count: number }[];

  return rows.map((r) => ({
    id: r.id,
    name: fromI18n(r.name_i18n),
    position: r.position,
    itemCount: r.item_count,
  }));
}

export function createCategory(restaurantId: string, name: string): AdminCategory {
  const db = getDb();
  const maxPos = db.prepare(
    "SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE restaurant_id = ?"
  ).get(restaurantId) as { maxPos: number };

  const id = `cat_${randomUUID()}`;
  const position = maxPos.maxPos + 1;
  db.prepare(
    "INSERT INTO categories (id, restaurant_id, name_i18n, position, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, restaurantId, toI18n(name), position, new Date().toISOString());

  return { id, name, position, itemCount: 0 };
}

export function renameCategory(categoryId: string, name: string): void {
  const db = getDb();
  db.prepare("UPDATE categories SET name_i18n = ? WHERE id = ?").run(toI18n(name), categoryId);
}

export function deleteCategory(categoryId: string): void {
  const db = getDb();
  const count = db.prepare("SELECT COUNT(*) AS n FROM menu_items WHERE category_id = ?")
    .get(categoryId) as { n: number };

  if (count.n > 0) {
    throw new AppError(
      "Mova ou exclua os produtos desta categoria antes de removê-la.",
      409,
      "CATEGORY_NOT_EMPTY"
    );
  }
  db.prepare("DELETE FROM categories WHERE id = ?").run(categoryId);
}

/** Troca a posição de duas categorias adjacentes (reordenação por seta ↑/↓). */
export function swapCategoryPosition(restaurantId: string, categoryId: string, direction: "up" | "down"): void {
  const db = getDb();
  const categories = db.prepare(
    "SELECT id, position FROM categories WHERE restaurant_id = ? ORDER BY position ASC"
  ).all(restaurantId) as { id: string; position: number }[];

  const index = categories.findIndex((c) => c.id === categoryId);
  if (index === -1) return;

  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= categories.length) return;

  const a = categories[index]!;
  const b = categories[swapIndex]!;

  db.prepare("UPDATE categories SET position = ? WHERE id = ?").run(b.position, a.id);
  db.prepare("UPDATE categories SET position = ? WHERE id = ?").run(a.position, b.id);
}

// ---------------------------------------------------------------------------
// PRODUTOS
// ---------------------------------------------------------------------------

export function listAdminProducts(
  restaurantId: string,
  filters: { search?: string; categoryId?: string }
): AdminProduct[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT mi.id, mi.category_id, c.name_i18n AS category_name_i18n,
           mi.name_i18n, mi.description_i18n, mi.price_cents, mi.image_url,
           mi.is_available, mi.is_chef_recommendation, mi.prep_time_minutes,
           mi.tags_json, mi.position
    FROM menu_items mi
    JOIN categories c ON c.id = mi.category_id
    WHERE mi.restaurant_id = ?
    ORDER BY c.position ASC, mi.position ASC
  `).all(restaurantId) as {
    id: string; category_id: string; category_name_i18n: string;
    name_i18n: string; description_i18n: string; price_cents: number;
    image_url: string | null; is_available: number; is_chef_recommendation: number;
    prep_time_minutes: number; tags_json: string; position: number;
  }[];

  let products: AdminProduct[] = rows.map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    categoryName: fromI18n(r.category_name_i18n),
    name: fromI18n(r.name_i18n),
    description: fromI18n(r.description_i18n),
    priceCents: r.price_cents,
    imageUrl: r.image_url,
    isAvailable: Boolean(r.is_available),
    isChefRecommendation: Boolean(r.is_chef_recommendation),
    prepTimeMinutes: r.prep_time_minutes,
    tags: JSON.parse(r.tags_json || "[]"),
    position: r.position,
  }));

  if (filters.categoryId) {
    products = products.filter((p) => p.categoryId === filters.categoryId);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    products = products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }

  return products;
}

export interface ProductInput {
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isChefRecommendation: boolean;
  prepTimeMinutes: number;
  tags: string[];
}

export function createProduct(restaurantId: string, input: ProductInput): string {
  const db = getDb();
  const maxPos = db.prepare(
    "SELECT COALESCE(MAX(position), -1) AS maxPos FROM menu_items WHERE category_id = ?"
  ).get(input.categoryId) as { maxPos: number };

  const id = `item_${randomUUID()}`;
  db.prepare(`
    INSERT INTO menu_items (
      id, restaurant_id, category_id, name_i18n, description_i18n, price_cents,
      image_url, is_available, is_chef_recommendation, prep_time_minutes,
      tags_json, position, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    restaurantId,
    input.categoryId,
    toI18n(input.name),
    toI18n(input.description),
    input.priceCents,
    input.imageUrl,
    input.isAvailable ? 1 : 0,
    input.isChefRecommendation ? 1 : 0,
    input.prepTimeMinutes,
    JSON.stringify(input.tags),
    maxPos.maxPos + 1,
    new Date().toISOString()
  );

  return id;
}

export function updateProduct(productId: string, input: ProductInput): void {
  const db = getDb();
  db.prepare(`
    UPDATE menu_items SET
      category_id = ?, name_i18n = ?, description_i18n = ?, price_cents = ?,
      image_url = ?, is_available = ?, is_chef_recommendation = ?,
      prep_time_minutes = ?, tags_json = ?
    WHERE id = ?
  `).run(
    input.categoryId,
    toI18n(input.name),
    toI18n(input.description),
    input.priceCents,
    input.imageUrl,
    input.isAvailable ? 1 : 0,
    input.isChefRecommendation ? 1 : 0,
    input.prepTimeMinutes,
    JSON.stringify(input.tags),
    productId
  );
}

export function setProductAvailability(productId: string, isAvailable: boolean): void {
  const db = getDb();
  db.prepare("UPDATE menu_items SET is_available = ? WHERE id = ?").run(isAvailable ? 1 : 0, productId);
}

export function deleteProduct(productId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM menu_items WHERE id = ?").run(productId);
}

// ---------------------------------------------------------------------------
// RESTAURANTES — criação e listagem (para o hub de gestão)
// ---------------------------------------------------------------------------

export interface RestaurantInput {
  name: string;
  slug: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  logoIcon: string | null;
  serviceFeePct: number;
  kitchenPin: string;
  financialPin: string;
  adminPin: string;
}

export function createRestaurant(input: RestaurantInput): string {
  const db = getDb();

  // Valida unicidade do slug
  const existing = db.prepare("SELECT id FROM restaurants WHERE slug = ?").get(input.slug);
  if (existing) {
    throw new AppError(`O slug "${input.slug}" já está em uso.`, 409, "SLUG_TAKEN");
  }

  const restaurantId = `rest_${randomUUID()}`;
  db.prepare(`
    INSERT INTO restaurants (
      id, slug, name, tagline, logo_emoji, logo_icon,
      primary_color, accent_color, default_locale,
      service_fee_pct, kitchen_pin, financial_pin, admin_pin,
      is_active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pt-BR', ?, ?, ?, ?, 1, ?)
  `).run(
    restaurantId,
    input.slug,
    input.name,
    input.tagline,
    "🍽️",
    input.logoIcon,
    input.primaryColor,
    input.accentColor,
    input.serviceFeePct,
    input.kitchenPin,
    input.financialPin,
    input.adminPin,
    new Date().toISOString()
  );

  // Cria 4 mesas padrão automaticamente
  for (let i = 1; i <= 4; i++) {
    db.prepare(`
      INSERT INTO restaurant_tables (id, restaurant_id, label, qr_token, capacity, is_active, created_at)
      VALUES (?, ?, ?, ?, 4, 1, ?)
    `).run(`table_${randomUUID()}`, restaurantId, `Mesa ${i}`, randomUUID(), new Date().toISOString());
  }

  return restaurantId;
}
