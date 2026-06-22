-- ============================================================================
-- COMANDA — Schema do banco de dados (SQLite / dev)
-- ----------------------------------------------------------------------------
-- ⚠️  Este arquivo é a fonte de referência usada por `scripts/seed.mjs`.
--     O servidor Next.js usa uma cópia embutida em src/lib/db/client.ts
--     (necessário porque o bundle de produção não pode ler arquivos externos
--     em runtime). Ao alterar este arquivo, replique a mudança em client.ts.
-- ----------------------------------------------------------------------------
-- Multi-tenant: toda tabela operacional carrega restaurant_id.
-- TODA query da aplicação DEVE filtrar por restaurant_id — ver src/lib/db/*.
-- Os campos de status/timestamps já existem pensando nos módulos de
-- Cozinha, Garçom e Admin (próximas etapas do produto), para não exigir
-- migração de schema quando esses módulos forem construídos.
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- RESTAURANTES (tenants)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS restaurants (
  id              TEXT PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  tagline         TEXT,
  logo_emoji      TEXT NOT NULL DEFAULT '🍽️',
  logo_icon       TEXT,                  -- chave da biblioteca de ícones de marca (ver src/components/brand/restaurant-icons.tsx)
  primary_color   TEXT NOT NULL DEFAULT '#E8A33D',
  accent_color    TEXT NOT NULL DEFAULT '#1F4D4A',
  default_locale  TEXT NOT NULL DEFAULT 'pt-BR',
  service_fee_pct REAL NOT NULL DEFAULT 0,
  kitchen_pin     TEXT NOT NULL DEFAULT '1234',   -- PIN compartilhado por Cozinha e Garçom
  financial_pin   TEXT NOT NULL DEFAULT '1234',   -- PIN próprio do painel Financeiro
  admin_pin       TEXT NOT NULL DEFAULT '1234',   -- PIN próprio da Gestão de Produtos (proprietário)
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ---------------------------------------------------------------------------
-- MESAS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS restaurant_tables (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,          -- ex.: "Mesa 7"
  qr_token      TEXT NOT NULL UNIQUE,   -- token usado na URL do QR Code
  capacity      INTEGER NOT NULL DEFAULT 4,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_tables_restaurant ON restaurant_tables(restaurant_id);

-- ---------------------------------------------------------------------------
-- CATEGORIAS DO CARDÁPIO
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name_i18n     TEXT NOT NULL,   -- JSON: { "pt-BR": "...", "en": "...", "es": "..." }
  icon          TEXT,            -- nome do ícone lucide-react
  position      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_categories_restaurant ON categories(restaurant_id, position);

-- ---------------------------------------------------------------------------
-- ITENS DO CARDÁPIO
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_items (
  id                    TEXT PRIMARY KEY,
  restaurant_id         TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id           TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name_i18n             TEXT NOT NULL,  -- JSON multi-idioma
  description_i18n      TEXT NOT NULL, -- JSON multi-idioma
  price_cents           INTEGER NOT NULL,
  image_url             TEXT,
  is_available          INTEGER NOT NULL DEFAULT 1,
  is_chef_recommendation INTEGER NOT NULL DEFAULT 0,
  prep_time_minutes     INTEGER NOT NULL DEFAULT 15,
  tags_json             TEXT NOT NULL DEFAULT '[]', -- ex.: ["vegetariano","picante"]
  position              INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_items_category ON menu_items(category_id, position);

-- Grupos de opções (ex.: "Tamanho", "Adicionais", "Remover ingredientes")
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

-- Recomendações ("combina bem com")
CREATE TABLE IF NOT EXISTS item_recommendations (
  menu_item_id        TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  recommended_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_item_id, recommended_item_id)
);

-- ---------------------------------------------------------------------------
-- PEDIDOS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      TEXT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  device_id     TEXT NOT NULL,
  ticket_number INTEGER NOT NULL,       -- número de comanda do dia, por restaurante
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
  name_snapshot TEXT NOT NULL,    -- nome do item no momento do pedido (histórico imutável)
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

-- ---------------------------------------------------------------------------
-- CHAMADAS DE GARÇOM
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- SOLICITAÇÕES DE CONTA
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bill_requests (
  id                  TEXT PRIMARY KEY,
  restaurant_id       TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id            TEXT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  device_id           TEXT NOT NULL,
  payment_preference  TEXT, -- ex.: "cartao", "pix", "dinheiro"
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','closed')),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at           TEXT
);
CREATE INDEX IF NOT EXISTS idx_bill_requests_restaurant ON bill_requests(restaurant_id, status);

-- ---------------------------------------------------------------------------
-- AVALIAÇÕES / OUVIDORIA (módulo completo de relacionamento entra na próxima etapa,
-- esta tabela já recebe a avaliação coletada ao final da experiência do cliente)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- SESSÕES DE AUTENTICAÇÃO DA EQUIPE (Cozinha, Garçom, Financeiro)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auth_sessions (
  id            TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('kitchen','financial','waiter','admin')),
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions ON auth_sessions(restaurant_id, type);
