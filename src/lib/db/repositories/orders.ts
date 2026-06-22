import { getDb, withTransaction } from "@/lib/db/client";
import { newId } from "@/lib/id";
import { ValidationError } from "@/lib/errors";
import type { OrderRecord, OrderItemRecord, OrderStatus } from "@/types";

export interface CreateOrderChoiceInput {
  groupId: string;
  choiceId: string;
}

export interface CreateOrderItemInput {
  menuItemId: string;
  quantity: number;
  notes?: string;
  selectedChoices: CreateOrderChoiceInput[];
}

export interface CreateOrderInput {
  restaurantId: string;
  tableId: string;
  deviceId: string;
  notes?: string;
  items: CreateOrderItemInput[];
}

/**
 * Cria um pedido validando, no servidor, que: o item existe, pertence ao
 * restaurante, está disponível, e que cada opção selecionada de fato
 * pertence ao item e respeita as regras (obrigatório, min/max) do grupo.
 * Preços nunca são confiados ao cliente — são recalculados aqui a partir
 * do banco de dados.
 */
export function createOrder(input: CreateOrderInput): OrderRecord {
  if (input.items.length === 0) {
    throw new ValidationError("O pedido precisa ter pelo menos um item.");
  }

  return withTransaction((db) => {
    const itemRowGet = db.prepare(
      "SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ? AND is_available = 1"
    );
    const groupsGet = db.prepare(
      "SELECT * FROM item_option_groups WHERE menu_item_id = ?"
    );
    const choiceGet = db.prepare(
      "SELECT * FROM item_option_choices WHERE id = ? AND option_group_id = ?"
    );

    let subtotalCents = 0;
    const preparedItems: {
      menuItemId: string;
      nameSnapshot: string;
      quantity: number;
      unitPriceCents: number;
      notes: string | null;
      choices: { nameSnapshot: string; priceDeltaCents: number }[];
    }[] = [];

    for (const item of input.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) {
        throw new ValidationError("Quantidade inválida para um dos itens.");
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const itemRow = itemRowGet.get(item.menuItemId, input.restaurantId) as any;
      if (!itemRow) {
        throw new ValidationError("Um dos itens do pedido não está mais disponível.");
      }

      const name = JSON.parse(itemRow.name_i18n)["pt-BR"] ?? itemRow.id;
      let unitPriceCents = itemRow.price_cents as number;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const groupRows = groupsGet.all(itemRow.id) as any[];
      const choiceRecords: { nameSnapshot: string; priceDeltaCents: number }[] = [];

      for (const group of groupRows) {
        const selectedForGroup = item.selectedChoices.filter(
          (c) => c.groupId === group.id
        );

        if (group.is_required && selectedForGroup.length < group.min_select) {
          throw new ValidationError(
            `Selecione as opções obrigatórias de "${JSON.parse(group.name_i18n)["pt-BR"]}".`
          );
        }
        if (selectedForGroup.length > group.max_select) {
          throw new ValidationError(
            `Número de opções selecionadas excede o permitido em "${JSON.parse(group.name_i18n)["pt-BR"]}".`
          );
        }

        for (const sel of selectedForGroup) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const choiceRow = choiceGet.get(sel.choiceId, group.id) as any;
          if (!choiceRow) {
            throw new ValidationError("Uma das opções selecionadas é inválida.");
          }
          const choiceName = JSON.parse(choiceRow.name_i18n)["pt-BR"] ?? choiceRow.id;
          unitPriceCents += choiceRow.price_delta_cents as number;
          choiceRecords.push({
            nameSnapshot: choiceName,
            priceDeltaCents: choiceRow.price_delta_cents,
          });
        }
      }

      subtotalCents += unitPriceCents * item.quantity;
      preparedItems.push({
        menuItemId: itemRow.id,
        nameSnapshot: name,
        quantity: item.quantity,
        unitPriceCents,
        notes: item.notes?.trim() || null,
        choices: choiceRecords,
      });
    }

    // Número de comanda do dia, por restaurante.
    const todayPrefix = new Date().toISOString().slice(0, 10);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countRow = db
      .prepare(
        `SELECT COUNT(*) as total FROM orders
         WHERE restaurant_id = ? AND substr(created_at, 1, 10) = ?`
      )
      .get(input.restaurantId, todayPrefix) as any;
    const ticketNumber = (countRow?.total ?? 0) + 1;

    const orderId = newId("order");
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO orders (id, restaurant_id, table_id, device_id, ticket_number, status, notes, subtotal_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'received', ?, ?, ?, ?)`
    ).run(
      orderId,
      input.restaurantId,
      input.tableId,
      input.deviceId,
      ticketNumber,
      input.notes?.trim() || null,
      subtotalCents,
      now,
      now
    );

    const itemRecords: OrderItemRecord[] = [];

    for (const prepared of preparedItems) {
      const orderItemId = newId("oi");
      db.prepare(
        `INSERT INTO order_items (id, order_id, menu_item_id, name_snapshot, quantity, unit_price_cents, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        orderItemId,
        orderId,
        prepared.menuItemId,
        prepared.nameSnapshot,
        prepared.quantity,
        prepared.unitPriceCents,
        prepared.notes,
        now
      );

      const choiceRecords = prepared.choices.map((c) => {
        const choiceId = newId("oic");
        db.prepare(
          `INSERT INTO order_item_choices (id, order_item_id, name_snapshot, price_delta_cents)
           VALUES (?, ?, ?, ?)`
        ).run(choiceId, orderItemId, c.nameSnapshot, c.priceDeltaCents);
        return { id: choiceId, nameSnapshot: c.nameSnapshot, priceDeltaCents: c.priceDeltaCents };
      });

      itemRecords.push({
        id: orderItemId,
        menuItemId: prepared.menuItemId,
        nameSnapshot: prepared.nameSnapshot,
        quantity: prepared.quantity,
        unitPriceCents: prepared.unitPriceCents,
        notes: prepared.notes,
        choices: choiceRecords,
      });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tableRow = db.prepare("SELECT label FROM restaurant_tables WHERE id = ?").get(input.tableId) as any;

    return {
      id: orderId,
      restaurantId: input.restaurantId,
      tableId: input.tableId,
      tableLabel: tableRow?.label ?? "",
      deviceId: input.deviceId,
      ticketNumber,
      status: "received",
      notes: input.notes?.trim() || null,
      subtotalCents,
      createdAt: now,
      updatedAt: now,
      items: itemRecords,
    };
  });
}

function loadOrderItems(orderId: string): OrderItemRecord[] {
  const db = getDb();
  const itemRows = db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC")
    .all(orderId);

  return itemRows.map((row) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = row as any;
    const choiceRows = db
      .prepare("SELECT * FROM order_item_choices WHERE order_item_id = ?")
      .all(r.id);
    return {
      id: r.id,
      menuItemId: r.menu_item_id,
      nameSnapshot: r.name_snapshot,
      quantity: r.quantity,
      unitPriceCents: r.unit_price_cents,
      notes: r.notes ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      choices: choiceRows.map((c) => {
        const cc = c as any;
        return {
          id: cc.id,
          nameSnapshot: cc.name_snapshot,
          priceDeltaCents: cc.price_delta_cents,
        };
      }),
    };
  });
}

function rowToOrderRecord(row: Record<string, unknown>): OrderRecord {
  const db = getDb();
  const tableId = row.table_id as string;
  const tableRow = db
    .prepare("SELECT label FROM restaurant_tables WHERE id = ?")
    .get(tableId) as { label: string } | undefined;

  return {
    id: row.id as string,
    restaurantId: row.restaurant_id as string,
    tableId,
    tableLabel: tableRow?.label ?? "",
    deviceId: row.device_id as string,
    ticketNumber: row.ticket_number as number,
    status: row.status as OrderStatus,
    notes: (row.notes as string | null) ?? null,
    subtotalCents: row.subtotal_cents as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    items: loadOrderItems(row.id as string),
  };
}

export function getOrderById(orderId: string): OrderRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  return row ? rowToOrderRecord(row as Record<string, unknown>) : null;
}

/** Histórico de pedidos de um dispositivo (cliente) em um restaurante. */
export function listOrdersByDevice(
  restaurantId: string,
  deviceId: string,
  limit = 30
): OrderRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM orders WHERE restaurant_id = ? AND device_id = ?
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(restaurantId, deviceId, limit);
  return rows.map((r) => rowToOrderRecord(r as Record<string, unknown>));
}

/** Pedidos ativos (não entregues/cancelados) da mesa atual — para acompanhar status. */
export function listActiveOrdersForTable(
  restaurantId: string,
  tableId: string,
  deviceId: string
): OrderRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM orders
       WHERE restaurant_id = ? AND table_id = ? AND device_id = ?
       AND status NOT IN ('delivered', 'cancelled')
       ORDER BY created_at ASC`
    )
    .all(restaurantId, tableId, deviceId);
  return rows.map((r) => rowToOrderRecord(r as Record<string, unknown>));
}

/**
 * Atualiza o status do pedido. Função já preparada para ser usada pelo
 * futuro painel da Cozinha; não é exposta por nenhuma rota pública do
 * módulo Cliente.
 */
export function updateOrderStatus(orderId: string, status: OrderStatus): void {
  const db = getDb();
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(
    status,
    new Date().toISOString(),
    orderId
  );
}

export interface KitchenOrder {
  id: string;
  ticketNumber: number;
  tableLabel: string;
  status: string;
  notes: string | null;
  createdAt: string;
  items: { name: string; quantity: number; notes: string | null; choices: string[] }[];
}

/** Pedidos ativos para o painel da cozinha, ordenados por tempo de chegada. */
export function listKitchenOrders(restaurantId: string): KitchenOrder[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT o.id, o.ticket_number, o.status, o.notes, o.created_at,
           rt.label AS table_label
    FROM orders o
    JOIN restaurant_tables rt ON rt.id = o.table_id
    WHERE o.restaurant_id = ?
      AND o.status IN ('received','preparing','ready')
    ORDER BY o.created_at ASC
  `).all(restaurantId) as {
    id: string; ticket_number: number; status: string;
    notes: string | null; created_at: string; table_label: string;
  }[];

  return rows.map((r) => {
    const itemRows = db.prepare(`
      SELECT oi.name_snapshot, oi.quantity, oi.notes, oi.id
      FROM order_items oi WHERE oi.order_id = ? ORDER BY oi.created_at ASC
    `).all(r.id) as { name_snapshot: string; quantity: number; notes: string | null; id: string }[];

    const items = itemRows.map((item) => {
      const choiceRows = db.prepare(
        "SELECT name_snapshot FROM order_item_choices WHERE order_item_id = ? ORDER BY rowid ASC"
      ).all(item.id) as { name_snapshot: string }[];
      return {
        name: item.name_snapshot,
        quantity: item.quantity,
        notes: item.notes,
        choices: choiceRows.map((c) => c.name_snapshot),
      };
    });

    return {
      id: r.id,
      ticketNumber: r.ticket_number,
      tableLabel: r.table_label,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
      items,
    };
  });
}
