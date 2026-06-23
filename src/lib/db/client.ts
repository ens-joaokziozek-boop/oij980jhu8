import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Camada de acesso ao banco de dados.
 *
 * Em desenvolvimento/demonstração usamos o módulo nativo `node:sqlite`
 * (zero dependências externas, zero binários para baixar). Para produção
 * em escala (múltiplos processos, múltiplas réplicas de restaurantes),
 * recomenda-se migrar para PostgreSQL — ver README, seção "Indo para produção".
 *
 * Toda a aplicação acessa o banco SOMENTE através das funções em
 * `src/lib/db/repositories/*`. Nenhum SQL solto deve existir fora desta camada.
 *
 * O schema é embutido como constante para que o bundle de produção seja
 * autossuficiente (sem readFileSync de arquivo externo).
 */

// ---------------------------------------------------------------------------
// Schema embutido — atualizar aqui ao evoluir o schema do banco de dados.
// ---------------------------------------------------------------------------
const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS restaurants (
  id              TEXT PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  tagline         TEXT,
  logo_emoji      TEXT NOT NULL DEFAULT '🍽️',
  logo_icon       TEXT,
  primary_color   TEXT NOT NULL DEFAULT '#E8A33D',
  accent_color    TEXT NOT NULL DEFAULT '#1F4D4A',
  default_locale  TEXT NOT NULL DEFAULT 'pt-BR',
  service_fee_pct REAL NOT NULL DEFAULT 0,
  kitchen_pin     TEXT NOT NULL DEFAULT '1234',
  financial_pin   TEXT NOT NULL DEFAULT '1234',
  admin_pin       TEXT NOT NULL DEFAULT '1234',
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  qr_token      TEXT NOT NULL UNIQUE,
  capacity      INTEGER NOT NULL DEFAULT 4,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_tables_restaurant ON restaurant_tables(restaurant_id);

CREATE TABLE IF NOT EXISTS categories (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name_i18n     TEXT NOT NULL,
  icon          TEXT,
  position      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_categories_restaurant ON categories(restaurant_id, position);

CREATE TABLE IF NOT EXISTS menu_items (
  id                    TEXT PRIMARY KEY,
  restaurant_id         TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id           TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name_i18n             TEXT NOT NULL,
  description_i18n      TEXT NOT NULL,
  price_cents           INTEGER NOT NULL,
  image_url             TEXT,
  is_available          INTEGER NOT NULL DEFAULT 1,
  is_chef_recommendation INTEGER NOT NULL DEFAULT 0,
  prep_time_minutes     INTEGER NOT NULL DEFAULT 15,
  tags_json             TEXT NOT NULL DEFAULT '[]',
  position              INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_items_category ON menu_items(category_id, position);

CREATE TABLE IF NOT EXISTS item_option_groups (
  id            TEXT PRIMARY KEY,
  menu_item_id  TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name_i18n     TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('single', 'multiple')),
  is_required   INTEGER NOT NULL DEFAULT 0,
  min_select    INTEGER NOT NULL DEFAULT 0,
  max_select    INTEGER NOT NULL DEFAULT 1,
  position      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_option_groups_item ON item_option_groups(menu_item_id, position);

CREATE TABLE IF NOT EXISTS item_option_choices (
  id               TEXT PRIMARY KEY,
  option_group_id  TEXT NOT NULL REFERENCES item_option_groups(id) ON DELETE CASCADE,
  name_i18n        TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL DEFAULT 0,
  position         INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_option_choices_group ON item_option_choices(option_group_id, position);

CREATE TABLE IF NOT EXISTS item_recommendations (
  menu_item_id        TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  recommended_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_item_id, recommended_item_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      TEXT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  device_id     TEXT NOT NULL,
  ticket_number INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'received'
                CHECK (status IN ('received','preparing','ready','delivered','cancelled')),
  notes         TEXT,
  subtotal_cents INTEGER NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_device ON orders(device_id);

CREATE TABLE IF NOT EXISTS order_items (
  id            TEXT PRIMARY KEY,
  order_id      TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id  TEXT NOT NULL REFERENCES menu_items(id),
  name_snapshot TEXT NOT NULL,
  quantity      INTEGER NOT NULL DEFAULT 1,
  unit_price_cents INTEGER NOT NULL,
  notes         TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_item_choices (
  id              TEXT PRIMARY KEY,
  order_item_id   TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  name_snapshot   TEXT NOT NULL,
  price_delta_cents INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_order_item_choices_item ON order_item_choices(order_item_id);

CREATE TABLE IF NOT EXISTS waiter_calls (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      TEXT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  device_id     TEXT NOT NULL,
  reason        TEXT NOT NULL DEFAULT 'assistance',
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','acknowledged','resolved')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  resolved_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_waiter_calls_restaurant ON waiter_calls(restaurant_id, status);

CREATE TABLE IF NOT EXISTS bill_requests (
  id                  TEXT PRIMARY KEY,
  restaurant_id       TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id            TEXT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  device_id           TEXT NOT NULL,
  payment_preference  TEXT,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','closed')),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at           TEXT
);
CREATE INDEX IF NOT EXISTS idx_bill_requests_restaurant ON bill_requests(restaurant_id, status);

CREATE TABLE IF NOT EXISTS feedback (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      TEXT REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  order_id      TEXT REFERENCES orders(id) ON DELETE SET NULL,
  device_id     TEXT NOT NULL,
  rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_feedback_restaurant ON feedback(restaurant_id, created_at);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('kitchen','financial','waiter','admin')),
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions ON auth_sessions(restaurant_id, type);
`;

// ---------------------------------------------------------------------------
// RESOLUÇÃO DO CAMINHO DO BANCO
// ---------------------------------------------------------------------------
// Usa path.resolve() em vez de join(process.cwd(), ...) para garantir que
// um DATABASE_FILE com caminho absoluto (ex: /data/comanda.db no Railway)
// seja usado diretamente, sem ser prefixado com cwd().
//
// Precedência:
//   1. DATABASE_FILE absoluto  →  usado como está
//   2. DATABASE_FILE relativo  →  resolvido a partir de process.cwd()
//   3. (padrão)                →  <cwd>/data/comanda.db
const _rawDbFile = process.env.DATABASE_FILE;
const DB_PATH: string = _rawDbFile
  ? _rawDbFile.startsWith("/")
    ? _rawDbFile
    : join(/*turbopackIgnore: true*/ process.cwd(), _rawDbFile.replace(/^\.\//,  ""))
  : join(/*turbopackIgnore: true*/ process.cwd(), "data", "comanda.db");

let instance: DatabaseSync | null = null;

function ensureDirectory(p: string) {
  const dir = dirname(p);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * Retorna a instância singleton do banco de dados, criando o arquivo
 * e aplicando o schema na primeira execução.
 * Emite logs detalhados no console para diagnóstico em produção.
 */
export function getDb(): DatabaseSync {
  if (instance) return instance;

  // ── Diagnóstico de caminho ──────────────────────────────────────────────
  console.log("[comanda/db] ────────────────────────────────────────────");
  console.log("[comanda/db] NODE_ENV          :", process.env.NODE_ENV ?? "(não definido)");
  console.log("[comanda/db] process.cwd()     :", process.cwd());
  console.log("[comanda/db] DATABASE_FILE env :", process.env.DATABASE_FILE ?? "(não definido — usando padrão)");
  console.log("[comanda/db] DB_PATH resolvido :", DB_PATH);
  console.log("[comanda/db] Arquivo existe?   :", existsSync(DB_PATH) ? "SIM ✓" : "NÃO ✗");
  // ────────────────────────────────────────────────────────────────────────

  ensureDirectory(DB_PATH);
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA_SQL);

  // Rede de segurança para bancos criados por versões anteriores do app.
  const migrations = [
    "ALTER TABLE restaurants ADD COLUMN kitchen_pin TEXT NOT NULL DEFAULT '1234'",
    "ALTER TABLE restaurants ADD COLUMN financial_pin TEXT NOT NULL DEFAULT '1234'",
    "ALTER TABLE restaurants ADD COLUMN admin_pin TEXT NOT NULL DEFAULT '1234'",
    "ALTER TABLE restaurants ADD COLUMN logo_icon TEXT",
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch { /* coluna já existe */ }
  }

  // ── Diagnóstico de conteúdo ─────────────────────────────────────────────
  const countRow = db.prepare("SELECT COUNT(*) AS n FROM restaurants").get() as { n: number };
  console.log("[comanda/db] Restaurantes no banco:", countRow.n);
  if (countRow.n === 0) {
    console.warn("[comanda/db] ⚠  Banco vazio — execute: npm run db:seed");
  } else {
    const names = (db.prepare("SELECT name FROM restaurants").all() as { name: string }[])
      .map((r) => r.name).join(", ");
    console.log("[comanda/db] Restaurantes:", names);
  }
  console.log("[comanda/db] ────────────────────────────────────────────");
  // ────────────────────────────────────────────────────────────────────────

  instance = db;
  return instance;
}
/** Executa uma função dentro de uma transação SQLite. */
export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export { DB_PATH };
