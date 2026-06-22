import { getDb } from "@/lib/db/client";
import {
  mapCategory,
  mapMenuItem,
  mapOptionChoice,
  mapOptionGroup,
} from "@/lib/db/mappers";
import type { MenuCategoryWithItems, MenuItem, OptionGroup } from "@/types";

function loadOptionGroupsForItem(menuItemId: string): OptionGroup[] {
  const db = getDb();
  const groupRows = db
    .prepare(
      "SELECT * FROM item_option_groups WHERE menu_item_id = ? ORDER BY position ASC"
    )
    .all(menuItemId);

  return groupRows.map((groupRow) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = groupRow as any;
    const choiceRows = db
      .prepare(
        "SELECT * FROM item_option_choices WHERE option_group_id = ? ORDER BY position ASC"
      )
      .all(g.id);
    const choices = choiceRows.map((c) => mapOptionChoice(c as never));
    return mapOptionGroup(g, choices);
  });
}

function loadRecommendationsForItem(menuItemId: string): string[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT recommended_item_id FROM item_recommendations WHERE menu_item_id = ?"
    )
    .all(menuItemId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((r) => (r as any).recommended_item_id as string);
}

/**
 * Retorna o cardápio completo de um restaurante, organizado por categoria,
 * já com grupos de opções e recomendações carregados.
 * `includeUnavailable` é usado pelo módulo Admin (futuro); o cliente
 * sempre recebe apenas itens disponíveis.
 */
export function getMenuForRestaurant(
  restaurantId: string,
  includeUnavailable = false
): MenuCategoryWithItems[] {
  const db = getDb();

  const categoryRows = db
    .prepare(
      "SELECT * FROM categories WHERE restaurant_id = ? ORDER BY position ASC"
    )
    .all(restaurantId);

  const itemQuery = includeUnavailable
    ? "SELECT * FROM menu_items WHERE category_id = ? ORDER BY position ASC"
    : "SELECT * FROM menu_items WHERE category_id = ? AND is_available = 1 ORDER BY position ASC";

  return categoryRows.map((categoryRow) => {
    const category = mapCategory(categoryRow as never);
    const itemRows = db.prepare(itemQuery).all(category.id);

    const items: MenuItem[] = itemRows.map((itemRow) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const i = itemRow as any;
      const optionGroups = loadOptionGroupsForItem(i.id);
      const recommendedItemIds = loadRecommendationsForItem(i.id);
      return mapMenuItem(i, optionGroups, recommendedItemIds);
    });

    return { ...category, items };
  });
}

export function getMenuItemById(menuItemId: string): MenuItem | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(menuItemId);
  if (!row) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const i = row as any;
  const optionGroups = loadOptionGroupsForItem(i.id);
  const recommendedItemIds = loadRecommendationsForItem(i.id);
  return mapMenuItem(i, optionGroups, recommendedItemIds);
}

/** Itens mais pedidos do restaurante (para recomendações sem histórico do cliente) */
export function getMostOrderedItemIds(restaurantId: string, limit = 6): string[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT oi.menu_item_id as id, COUNT(*) as total
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.restaurant_id = ?
       GROUP BY oi.menu_item_id
       ORDER BY total DESC
       LIMIT ?`
    )
    .all(restaurantId, limit);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((r) => (r as any).id as string);
}
