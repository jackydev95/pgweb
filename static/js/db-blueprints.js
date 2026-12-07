(function (global) {
  "use strict";

  var DB_BLUEPRINTS = [
    {
      id: "game_rpg",
      name: "Game Backend (RPG / Gacha / Matchmaking)",
      shortName: "Game Server DB",
      category: "Game",
      defaultDbName: "game_server_db",
      badge: "6 Tables · 6 FKs · JSONB",
      summary: "Kiến trúc chuẩn cho Game Online / Mobile RPG: người chơi, ví tiền tệ tách riêng tránh lock contention, kho vật phẩm JSONB, lịch sử trận đấu & bảng xếp hạng.",
      bestPractices: [
        "Tách bảng wallets riêng với players để tránh row-lock contention khi cập nhật gold/gems liên tục.",
        "Lưu stats động của item bằng JSONB kèm GIN index giúp thêm thuộc tính mới không cần ALTER TABLE.",
        "Ràng buộc CHECK (gold >= 0 AND gems >= 0) bảo vệ chống âm tiền ở tầng database.",
        "Composite index (level DESC, xp DESC) tối ưu truy vấn Leaderboard tức thì."
      ],
      tables: [
        {
          schema: "public",
          name: "players",
          estimated_rows: 120000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "username", type: "varchar(32)", pk: false, nullable: false },
            { name: "email", type: "text", pk: false, nullable: false },
            { name: "level", type: "integer", pk: false, nullable: false, default: "1" },
            { name: "xp", type: "bigint", pk: false, nullable: false, default: "0" },
            { name: "vip_tier", type: "smallint", pk: false, nullable: false, default: "0" },
            { name: "region", type: "varchar(8)", pk: false, nullable: false, default: "'APAC'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "players_pkey", definition: "CREATE UNIQUE INDEX players_pkey ON public.players USING btree (id)" },
            { name: "idx_players_leaderboard", definition: "CREATE INDEX idx_players_leaderboard ON public.players USING btree (level DESC, xp DESC)" }
          ]
        },
        {
          schema: "public",
          name: "wallets",
          estimated_rows: 120000,
          columns: [
            { name: "player_id", type: "bigint", pk: true, nullable: false },
            { name: "gold", type: "bigint", pk: false, nullable: false, default: "1000" },
            { name: "gems", type: "integer", pk: false, nullable: false, default: "50" },
            { name: "energy", type: "smallint", pk: false, nullable: false, default: "100" },
            { name: "updated_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "wallets_pkey", definition: "CREATE UNIQUE INDEX wallets_pkey ON public.wallets USING btree (player_id)" }
          ]
        },
        {
          schema: "public",
          name: "items",
          estimated_rows: 850,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "code", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "rarity", type: "varchar(16)", pk: false, nullable: false, default: "'common'" },
            { name: "item_type", type: "varchar(32)", pk: false, nullable: false },
            { name: "base_stats", type: "jsonb", pk: false, nullable: false, default: "'{}'::jsonb" },
            { name: "tradeable", type: "boolean", pk: false, nullable: false, default: "true" }
          ],
          indexes: [
            { name: "items_pkey", definition: "CREATE UNIQUE INDEX items_pkey ON public.items USING btree (id)" },
            { name: "idx_items_base_stats_gin", definition: "CREATE INDEX idx_items_base_stats_gin ON public.items USING gin (base_stats)" }
          ]
        },
        {
          schema: "public",
          name: "player_inventory",
          estimated_rows: 950000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "player_id", type: "bigint", pk: false, nullable: false },
            { name: "item_id", type: "bigint", pk: false, nullable: false },
            { name: "quantity", type: "integer", pk: false, nullable: false, default: "1" },
            { name: "enhance_level", type: "smallint", pk: false, nullable: false, default: "0" },
            { name: "acquired_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_inventory_player_item", definition: "CREATE INDEX idx_inventory_player_item ON public.player_inventory USING btree (player_id, item_id)" }
          ]
        },
        {
          schema: "public",
          name: "matches",
          estimated_rows: 340000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "mode", type: "varchar(32)", pk: false, nullable: false },
            { name: "map_name", type: "varchar(64)", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'finished'" },
            { name: "started_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" },
            { name: "ended_at", type: "timestamptz", pk: false, nullable: true }
          ],
          indexes: [
            { name: "idx_matches_started_at", definition: "CREATE INDEX idx_matches_started_at ON public.matches USING btree (started_at DESC)" }
          ]
        },
        {
          schema: "public",
          name: "match_participants",
          estimated_rows: 1360000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "match_id", type: "bigint", pk: false, nullable: false },
            { name: "player_id", type: "bigint", pk: false, nullable: false },
            { name: "score", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "kills", type: "smallint", pk: false, nullable: false, default: "0" },
            { name: "deaths", type: "smallint", pk: false, nullable: false, default: "0" },
            { name: "rank_delta", type: "smallint", pk: false, nullable: false, default: "0" },
            { name: "result", type: "varchar(16)", pk: false, nullable: false, default: "'win'" }
          ],
          indexes: [
            { name: "idx_match_participants_player", definition: "CREATE INDEX idx_match_participants_player ON public.match_participants USING btree (player_id, match_id)" }
          ]
        }
      ],
      foreignKeys: [
        { constraint: "wallets_player_id_fkey", source_schema: "public", source_table: "wallets", source_column: "player_id", target_schema: "public", target_table: "players", target_column: "id" },
        { constraint: "player_inventory_player_id_fkey", source_schema: "public", source_table: "player_inventory", source_column: "player_id", target_schema: "public", target_table: "players", target_column: "id" },
        { constraint: "player_inventory_item_id_fkey", source_schema: "public", source_table: "player_inventory", source_column: "item_id", target_schema: "public", target_table: "items", target_column: "id" },
        { constraint: "match_participants_match_id_fkey", source_schema: "public", source_table: "match_participants", source_column: "match_id", target_schema: "public", target_table: "matches", target_column: "id" },
        { constraint: "match_participants_player_id_fkey", source_schema: "public", source_table: "match_participants", source_column: "player_id", target_schema: "public", target_table: "players", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Game Backend (RPG / Gacha / Matchmaking)",
        "CREATE TABLE IF NOT EXISTS players (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  username VARCHAR(32) NOT NULL UNIQUE,",
        "  email TEXT NOT NULL UNIQUE,",
        "  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),",
        "  xp BIGINT NOT NULL DEFAULT 0 CHECK (xp >= 0),",
        "  vip_tier SMALLINT NOT NULL DEFAULT 0,",
        "  region VARCHAR(8) NOT NULL DEFAULT 'APAC',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS wallets (",
        "  player_id BIGINT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,",
        "  gold BIGINT NOT NULL DEFAULT 1000 CHECK (gold >= 0),",
        "  gems INTEGER NOT NULL DEFAULT 50 CHECK (gems >= 0),",
        "  energy SMALLINT NOT NULL DEFAULT 100 CHECK (energy >= 0),",
        "  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS items (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  code VARCHAR(64) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  rarity VARCHAR(16) NOT NULL DEFAULT 'common' CHECK (rarity IN ('common','rare','epic','legendary')),",
        "  item_type VARCHAR(32) NOT NULL,",
        "  base_stats JSONB NOT NULL DEFAULT '{}'::jsonb,",
        "  tradeable BOOLEAN NOT NULL DEFAULT TRUE",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS player_inventory (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,",
        "  item_id BIGINT NOT NULL REFERENCES items(id),",
        "  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),",
        "  enhance_level SMALLINT NOT NULL DEFAULT 0 CHECK (enhance_level >= 0),",
        "  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS matches (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  mode VARCHAR(32) NOT NULL,",
        "  map_name VARCHAR(64) NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'finished',",
        "  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
        "  ended_at TIMESTAMPTZ",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS match_participants (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  match_id BIGINT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,",
        "  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,",
        "  score INTEGER NOT NULL DEFAULT 0,",
        "  kills SMALLINT NOT NULL DEFAULT 0,",
        "  deaths SMALLINT NOT NULL DEFAULT 0,",
        "  rank_delta SMALLINT NOT NULL DEFAULT 0,",
        "  result VARCHAR(16) NOT NULL DEFAULT 'win' CHECK (result IN ('win','loss','draw')),",
        "  UNIQUE (match_id, player_id)",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_players_leaderboard ON players (level DESC, xp DESC);",
        "CREATE INDEX IF NOT EXISTS idx_items_base_stats_gin ON items USING GIN (base_stats);",
        "CREATE INDEX IF NOT EXISTS idx_inventory_player_item ON player_inventory (player_id, item_id);",
        "CREATE INDEX IF NOT EXISTS idx_matches_started_at ON matches (started_at DESC);",
        "CREATE INDEX IF NOT EXISTS idx_match_participants_player ON match_participants (player_id, match_id);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO players (username, email, level, xp, vip_tier, region) VALUES",
        "  ('dragon_slayer', 'dragon@game.local', 42, 185400, 3, 'VN'),",
        "  ('shadow_mage', 'mage@game.local', 38, 142900, 2, 'SG'),",
        "  ('iron_knight', 'knight@game.local', 27, 88200, 1, 'JP')",
        "ON CONFLICT (username) DO NOTHING;",
        "",
        "INSERT INTO wallets (player_id, gold, gems, energy)",
        "SELECT id, 25000, 420, 100 FROM players",
        "ON CONFLICT (player_id) DO NOTHING;",
        "",
        "INSERT INTO items (code, name, rarity, item_type, base_stats) VALUES",
        "  ('SWORD_EXCALIBUR', 'Excalibur Blade', 'legendary', 'weapon', '{\"atk\": 240, \"crit\": 18}'::jsonb),",
        "  ('ARMOR_AEGIS', 'Aegis Plate', 'epic', 'armor', '{\"def\": 180, \"hp\": 650}'::jsonb),",
        "  ('POTION_HP_L', 'Large Health Potion', 'common', 'consumable', '{\"heal\": 500}'::jsonb)",
        "ON CONFLICT (code) DO NOTHING;",
        "",
        "INSERT INTO player_inventory (player_id, item_id, quantity, enhance_level)",
        "SELECT p.id, i.id, 1, 7 FROM players p JOIN items i ON i.code = 'SWORD_EXCALIBUR' WHERE p.username = 'dragon_slayer'",
        "AND NOT EXISTS (SELECT 1 FROM player_inventory WHERE player_id = p.id AND item_id = i.id);",
        "",
        "INSERT INTO matches (mode, map_name, status, ended_at)",
        "SELECT 'ranked_5v5', 'Crystal Arena', 'finished', NOW()",
        "WHERE NOT EXISTS (SELECT 1 FROM matches WHERE mode = 'ranked_5v5' AND map_name = 'Crystal Arena');",
        "",
        "INSERT INTO match_participants (match_id, player_id, score, kills, deaths, rank_delta, result)",
        "SELECT m.id, p.id, 3250, 12, 3, 24, 'win'",
        "FROM (SELECT id FROM matches ORDER BY id DESC LIMIT 1) m",
        "JOIN players p ON p.username = 'dragon_slayer'",
        "ON CONFLICT (match_id, player_id) DO NOTHING;"
      ].join("\n")
    },
    {
      id: "web_ecommerce",
      name: "Web E-Commerce (Storefront, Orders & Payments)",
      shortName: "Web E-Commerce",
      category: "Web",
      defaultDbName: "ecommerce_db",
      badge: "6 Tables · 6 FKs · CHECK",
      summary: "Thiết kế chuẩn sàn thương mại điện tử: danh mục đa cấp (self-FK), sản phẩm, đơn hàng, chi tiết đơn hàng snapshot giá, và lịch sử thanh toán tách biệt.",
      bestPractices: [
        "Lưu snapshot unit_price trong order_items để thay đổi giá sản phẩm sau này không làm sai lịch sử hóa đơn.",
        "Dùng NUMERIC(12,2) thay vì FLOAT/DOUBLE cho toàn bộ cột tiền tệ.",
        "Bảng categories hỗ trợ danh mục lồng nhau nhiều cấp bằng self-reference parent_id.",
        "Tách payments khỏi orders giúp hỗ trợ retry thanh toán, partial refund và nhiều cổng thanh toán."
      ],
      tables: [
        {
          schema: "public",
          name: "users",
          estimated_rows: 48000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "email", type: "text", pk: false, nullable: false },
            { name: "full_name", type: "text", pk: false, nullable: false },
            { name: "phone", type: "varchar(24)", pk: false, nullable: true },
            { name: "role", type: "varchar(20)", pk: false, nullable: false, default: "'customer'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "users_pkey", definition: "CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id)" }
          ]
        },
        {
          schema: "public",
          name: "categories",
          estimated_rows: 120,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "parent_id", type: "bigint", pk: false, nullable: true },
            { name: "slug", type: "varchar(80)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false }
          ],
          indexes: [
            { name: "idx_categories_parent", definition: "CREATE INDEX idx_categories_parent ON public.categories USING btree (parent_id)" }
          ]
        },
        {
          schema: "public",
          name: "products",
          estimated_rows: 8400,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "category_id", type: "bigint", pk: false, nullable: false },
            { name: "sku", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "price", type: "numeric(12,2)", pk: false, nullable: false },
            { name: "stock", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "is_active", type: "boolean", pk: false, nullable: false, default: "true" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_products_category_active", definition: "CREATE INDEX idx_products_category_active ON public.products USING btree (category_id, is_active)" }
          ]
        },
        {
          schema: "public",
          name: "orders",
          estimated_rows: 156000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "user_id", type: "bigint", pk: false, nullable: false },
            { name: "status", type: "varchar(24)", pk: false, nullable: false, default: "'pending'" },
            { name: "subtotal", type: "numeric(12,2)", pk: false, nullable: false, default: "0" },
            { name: "total_amount", type: "numeric(12,2)", pk: false, nullable: false, default: "0" },
            { name: "shipping_address", type: "jsonb", pk: false, nullable: false, default: "'{}'::jsonb" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_orders_user_created", definition: "CREATE INDEX idx_orders_user_created ON public.orders USING btree (user_id, created_at DESC)" }
          ]
        },
        {
          schema: "public",
          name: "order_items",
          estimated_rows: 412000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "order_id", type: "bigint", pk: false, nullable: false },
            { name: "product_id", type: "bigint", pk: false, nullable: false },
            { name: "quantity", type: "integer", pk: false, nullable: false, default: "1" },
            { name: "unit_price", type: "numeric(12,2)", pk: false, nullable: false }
          ],
          indexes: [
            { name: "idx_order_items_order_id", definition: "CREATE INDEX idx_order_items_order_id ON public.order_items USING btree (order_id)" }
          ]
        },
        {
          schema: "public",
          name: "payments",
          estimated_rows: 162000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "order_id", type: "bigint", pk: false, nullable: false },
            { name: "provider", type: "varchar(32)", pk: false, nullable: false },
            { name: "status", type: "varchar(24)", pk: false, nullable: false, default: "'pending'" },
            { name: "amount", type: "numeric(12,2)", pk: false, nullable: false },
            { name: "paid_at", type: "timestamptz", pk: false, nullable: true }
          ],
          indexes: [
            { name: "idx_payments_order_status", definition: "CREATE INDEX idx_payments_order_status ON public.payments USING btree (order_id, status)" }
          ]
        }
      ],
      foreignKeys: [
        { constraint: "categories_parent_id_fkey", source_schema: "public", source_table: "categories", source_column: "parent_id", target_schema: "public", target_table: "categories", target_column: "id" },
        { constraint: "products_category_id_fkey", source_schema: "public", source_table: "products", source_column: "category_id", target_schema: "public", target_table: "categories", target_column: "id" },
        { constraint: "orders_user_id_fkey", source_schema: "public", source_table: "orders", source_column: "user_id", target_schema: "public", target_table: "users", target_column: "id" },
        { constraint: "order_items_order_id_fkey", source_schema: "public", source_table: "order_items", source_column: "order_id", target_schema: "public", target_table: "orders", target_column: "id" },
        { constraint: "order_items_product_id_fkey", source_schema: "public", source_table: "order_items", source_column: "product_id", target_schema: "public", target_table: "products", target_column: "id" },
        { constraint: "payments_order_id_fkey", source_schema: "public", source_table: "payments", source_column: "order_id", target_schema: "public", target_table: "orders", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Web E-Commerce (Storefront, Orders & Payments)",
        "CREATE TABLE IF NOT EXISTS users (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  email TEXT NOT NULL UNIQUE,",
        "  full_name TEXT NOT NULL,",
        "  phone VARCHAR(24),",
        "  role VARCHAR(20) NOT NULL DEFAULT 'customer',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS categories (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  parent_id BIGINT REFERENCES categories(id) ON DELETE SET NULL,",
        "  slug VARCHAR(80) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS products (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  category_id BIGINT NOT NULL REFERENCES categories(id),",
        "  sku VARCHAR(64) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),",
        "  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),",
        "  is_active BOOLEAN NOT NULL DEFAULT TRUE,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS orders (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  user_id BIGINT NOT NULL REFERENCES users(id),",
        "  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','shipped','completed','cancelled')),",
        "  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,",
        "  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,",
        "  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS order_items (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,",
        "  product_id BIGINT NOT NULL REFERENCES products(id),",
        "  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),",
        "  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS payments (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,",
        "  provider VARCHAR(32) NOT NULL,",
        "  status VARCHAR(24) NOT NULL DEFAULT 'pending',",
        "  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),",
        "  paid_at TIMESTAMPTZ",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories (parent_id);",
        "CREATE INDEX IF NOT EXISTS idx_products_category_active ON products (category_id, is_active);",
        "CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC);",
        "CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);",
        "CREATE INDEX IF NOT EXISTS idx_payments_order_status ON payments (order_id, status);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO users (email, full_name, phone, role) VALUES",
        "  ('an.nguyen@shop.local', 'Nguyễn Văn An', '0901234567', 'customer'),",
        "  ('linh.tran@shop.local', 'Trần Mỹ Linh', '0907654321', 'customer')",
        "ON CONFLICT (email) DO NOTHING;",
        "",
        "INSERT INTO categories (slug, name) VALUES",
        "  ('electronics', 'Điện tử & Công nghệ'),",
        "  ('accessories', 'Phụ kiện')",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO products (category_id, sku, name, price, stock)",
        "SELECT c.id, 'LAP-PRO-14', 'StudioBook Pro 14', 1899.00, 25 FROM categories c WHERE c.slug = 'electronics'",
        "ON CONFLICT (sku) DO NOTHING;",
        "",
        "INSERT INTO products (category_id, sku, name, price, stock)",
        "SELECT c.id, 'KEY-MECH-75', 'Cobalt Mechanical Keyboard', 149.00, 80 FROM categories c WHERE c.slug = 'accessories'",
        "ON CONFLICT (sku) DO NOTHING;",
        "",
        "INSERT INTO orders (user_id, status, subtotal, total_amount, shipping_address)",
        "SELECT u.id, 'paid', 2048.00, 2048.00, '{\"city\":\"Ho Chi Minh\",\"district\":\"District 1\"}'::jsonb",
        "FROM users u WHERE u.email = 'an.nguyen@shop.local'",
        "AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id = u.id);",
        "",
        "INSERT INTO order_items (order_id, product_id, quantity, unit_price)",
        "SELECT o.id, p.id, 1, p.price FROM (SELECT id FROM orders ORDER BY id ASC LIMIT 1) o",
        "JOIN products p ON p.sku IN ('LAP-PRO-14', 'KEY-MECH-75')",
        "WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = o.id AND product_id = p.id);",
        "",
        "INSERT INTO payments (order_id, provider, status, amount, paid_at)",
        "SELECT o.id, 'stripe', 'succeeded', o.total_amount, NOW() FROM (SELECT id, total_amount FROM orders ORDER BY id ASC LIMIT 1) o",
        "WHERE NOT EXISTS (SELECT 1 FROM payments WHERE order_id = o.id);"
      ].join("\n")
    },
    {
      id: "web_saas",
      name: "Web SaaS Multi-Tenant (Orgs, RBAC & Billing)",
      shortName: "Web SaaS B2B",
      category: "SaaS",
      defaultDbName: "saas_platform_db",
      badge: "6 Tables · 6 FKs · Multi-Tenant",
      summary: "Chuẩn kiến trúc Web App SaaS B2B: tổ chức (tenant), thành viên phân quyền RBAC, gói cước Subscription và nhật ký Audit Log chuẩn Enterprise.",
      bestPractices: [
        "Mọi dữ liệu theo tenant đều gắn organization_id và đánh composite index (organization_id, created_at DESC).",
        "Dùng bảng memberships trung gian với UNIQUE (organization_id, user_id) cho phép 1 user thuộc nhiều Workspace.",
        "Bảng audit_logs lưu payload JSONB theo dạng append-only phục vụ bảo mật & truy vết.",
        "Chuẩn bị sẵn cấu trúc tương thích PostgreSQL Row-Level Security (RLS) theo organization_id."
      ],
      tables: [
        {
          schema: "public",
          name: "organizations",
          estimated_rows: 2400,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "slug", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'active'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "organizations_pkey", definition: "CREATE UNIQUE INDEX organizations_pkey ON public.organizations USING btree (id)" }
          ]
        },
        {
          schema: "public",
          name: "users",
          estimated_rows: 19500,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "email", type: "text", pk: false, nullable: false },
            { name: "full_name", type: "text", pk: false, nullable: false },
            { name: "last_login_at", type: "timestamptz", pk: false, nullable: true },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "memberships",
          estimated_rows: 24800,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "organization_id", type: "bigint", pk: false, nullable: false },
            { name: "user_id", type: "bigint", pk: false, nullable: false },
            { name: "role", type: "varchar(20)", pk: false, nullable: false, default: "'member'" },
            { name: "joined_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_memberships_org_user", definition: "CREATE UNIQUE INDEX idx_memberships_org_user ON public.memberships USING btree (organization_id, user_id)" }
          ]
        },
        {
          schema: "public",
          name: "plans",
          estimated_rows: 5,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "code", type: "varchar(32)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "monthly_price", type: "numeric(10,2)", pk: false, nullable: false },
            { name: "seat_limit", type: "integer", pk: false, nullable: false, default: "5" },
            { name: "features", type: "jsonb", pk: false, nullable: false, default: "'{}'::jsonb" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "subscriptions",
          estimated_rows: 2400,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "organization_id", type: "bigint", pk: false, nullable: false },
            { name: "plan_id", type: "bigint", pk: false, nullable: false },
            { name: "status", type: "varchar(24)", pk: false, nullable: false, default: "'active'" },
            { name: "current_period_end", type: "timestamptz", pk: false, nullable: false }
          ],
          indexes: [
            { name: "idx_subscriptions_org", definition: "CREATE INDEX idx_subscriptions_org ON public.subscriptions USING btree (organization_id, status)" }
          ]
        },
        {
          schema: "public",
          name: "audit_logs",
          estimated_rows: 890000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "organization_id", type: "bigint", pk: false, nullable: false },
            { name: "actor_user_id", type: "bigint", pk: false, nullable: true },
            { name: "action", type: "varchar(80)", pk: false, nullable: false },
            { name: "payload", type: "jsonb", pk: false, nullable: false, default: "'{}'::jsonb" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_audit_logs_org_time", definition: "CREATE INDEX idx_audit_logs_org_time ON public.audit_logs USING btree (organization_id, created_at DESC)" }
          ]
        }
      ],
      foreignKeys: [
        { constraint: "memberships_org_id_fkey", source_schema: "public", source_table: "memberships", source_column: "organization_id", target_schema: "public", target_table: "organizations", target_column: "id" },
        { constraint: "memberships_user_id_fkey", source_schema: "public", source_table: "memberships", source_column: "user_id", target_schema: "public", target_table: "users", target_column: "id" },
        { constraint: "subscriptions_org_id_fkey", source_schema: "public", source_table: "subscriptions", source_column: "organization_id", target_schema: "public", target_table: "organizations", target_column: "id" },
        { constraint: "subscriptions_plan_id_fkey", source_schema: "public", source_table: "subscriptions", source_column: "plan_id", target_schema: "public", target_table: "plans", target_column: "id" },
        { constraint: "audit_logs_org_id_fkey", source_schema: "public", source_table: "audit_logs", source_column: "organization_id", target_schema: "public", target_table: "organizations", target_column: "id" },
        { constraint: "audit_logs_actor_user_id_fkey", source_schema: "public", source_table: "audit_logs", source_column: "actor_user_id", target_schema: "public", target_table: "users", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Web SaaS Multi-Tenant (Organizations, RBAC & Billing)",
        "CREATE TABLE IF NOT EXISTS organizations (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  slug VARCHAR(64) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'active',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS users (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  email TEXT NOT NULL UNIQUE,",
        "  full_name TEXT NOT NULL,",
        "  last_login_at TIMESTAMPTZ,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS memberships (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  organization_id BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,",
        "  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
        "  role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','member','viewer')),",
        "  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
        "  UNIQUE (organization_id, user_id)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS plans (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  code VARCHAR(32) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  monthly_price NUMERIC(10, 2) NOT NULL CHECK (monthly_price >= 0),",
        "  seat_limit INTEGER NOT NULL DEFAULT 5,",
        "  features JSONB NOT NULL DEFAULT '{}'::jsonb",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS subscriptions (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  organization_id BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,",
        "  plan_id BIGINT NOT NULL REFERENCES plans(id),",
        "  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('trialing','active','past_due','canceled')),",
        "  current_period_end TIMESTAMPTZ NOT NULL",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS audit_logs (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  organization_id BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,",
        "  actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,",
        "  action VARCHAR(80) NOT NULL,",
        "  payload JSONB NOT NULL DEFAULT '{}'::jsonb,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_subscriptions_org ON subscriptions (organization_id, status);",
        "CREATE INDEX IF NOT EXISTS idx_audit_logs_org_time ON audit_logs (organization_id, created_at DESC);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO organizations (slug, name) VALUES",
        "  ('acme-studio', 'Acme Engineering Studio'),",
        "  ('cobalt-labs', 'Cobalt AI Labs')",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO users (email, full_name) VALUES",
        "  ('founder@acme.local', 'Minh Hoàng'),",
        "  ('dev@acme.local', 'Thu Hà')",
        "ON CONFLICT (email) DO NOTHING;",
        "",
        "INSERT INTO plans (code, name, monthly_price, seat_limit, features) VALUES",
        "  ('starter', 'Starter', 0.00, 3, '{\"sso\":false,\"audit_days\":7}'::jsonb),",
        "  ('pro', 'Pro Team', 49.00, 25, '{\"sso\":true,\"audit_days\":90}'::jsonb)",
        "ON CONFLICT (code) DO NOTHING;",
        "",
        "INSERT INTO memberships (organization_id, user_id, role)",
        "SELECT o.id, u.id, 'owner' FROM organizations o JOIN users u ON u.email = 'founder@acme.local' WHERE o.slug = 'acme-studio'",
        "ON CONFLICT (organization_id, user_id) DO NOTHING;",
        "",
        "INSERT INTO memberships (organization_id, user_id, role)",
        "SELECT o.id, u.id, 'admin' FROM organizations o JOIN users u ON u.email = 'dev@acme.local' WHERE o.slug = 'acme-studio'",
        "ON CONFLICT (organization_id, user_id) DO NOTHING;",
        "",
        "INSERT INTO subscriptions (organization_id, plan_id, status, current_period_end)",
        "SELECT o.id, p.id, 'active', NOW() + INTERVAL '30 days' FROM organizations o JOIN plans p ON p.code = 'pro' WHERE o.slug = 'acme-studio'",
        "AND NOT EXISTS (SELECT 1 FROM subscriptions WHERE organization_id = o.id);",
        "",
        "INSERT INTO audit_logs (organization_id, actor_user_id, action, payload)",
        "SELECT o.id, u.id, 'plan.upgraded', '{\"plan\":\"pro\",\"seats\":25}'::jsonb FROM organizations o JOIN users u ON u.email = 'founder@acme.local' WHERE o.slug = 'acme-studio'",
        "AND NOT EXISTS (SELECT 1 FROM audit_logs WHERE organization_id = o.id AND action = 'plan.upgraded');"
      ].join("\n")
    },
    {
      id: "web_cms",
      name: "Web CMS / Blog & Community Platform",
      shortName: "Web CMS / Blog",
      category: "Web",
      defaultDbName: "cms_blog_db",
      badge: "6 Tables · 6 FKs · SEO Ready",
      summary: "Mẫu cơ sở dữ liệu cho trang tin tức, blog công nghệ hoặc cộng đồng: tác giả, bài viết chuẩn SEO slug, tag nhiều-nhiều, bình luận đa cấp và quản lý media.",
      bestPractices: [
        "Partial index trên published_at WHERE status = 'published' giúp trang chủ load bài mới cực nhanh.",
        "Bảng nối post_tags dùng composite PRIMARY KEY (post_id, tag_id) tránh trùng tag trên cùng bài viết.",
        "Bảng comments hỗ trợ reply lồng nhau qua self-FK parent_id."
      ],
      tables: [
        {
          schema: "public",
          name: "authors",
          estimated_rows: 180,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "handle", type: "varchar(40)", pk: false, nullable: false },
            { name: "display_name", type: "text", pk: false, nullable: false },
            { name: "bio", type: "text", pk: false, nullable: true },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "posts",
          estimated_rows: 6500,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "author_id", type: "bigint", pk: false, nullable: false },
            { name: "slug", type: "varchar(140)", pk: false, nullable: false },
            { name: "title", type: "text", pk: false, nullable: false },
            { name: "content_md", type: "text", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'draft'" },
            { name: "published_at", type: "timestamptz", pk: false, nullable: true }
          ],
          indexes: [
            { name: "idx_posts_published", definition: "CREATE INDEX idx_posts_published ON public.posts USING btree (published_at DESC) WHERE (status = 'published')" }
          ]
        },
        {
          schema: "public",
          name: "tags",
          estimated_rows: 220,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "slug", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "varchar(64)", pk: false, nullable: false }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "post_tags",
          estimated_rows: 19200,
          columns: [
            { name: "post_id", type: "bigint", pk: true, nullable: false },
            { name: "tag_id", type: "bigint", pk: true, nullable: false }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "comments",
          estimated_rows: 42000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "post_id", type: "bigint", pk: false, nullable: false },
            { name: "author_id", type: "bigint", pk: false, nullable: false },
            { name: "parent_id", type: "bigint", pk: false, nullable: true },
            { name: "body", type: "text", pk: false, nullable: false },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_comments_post_created", definition: "CREATE INDEX idx_comments_post_created ON public.comments USING btree (post_id, created_at ASC)" }
          ]
        },
        {
          schema: "public",
          name: "media_assets",
          estimated_rows: 14500,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "uploader_id", type: "bigint", pk: false, nullable: false },
            { name: "url", type: "text", pk: false, nullable: false },
            { name: "mime_type", type: "varchar(64)", pk: false, nullable: false },
            { name: "size_bytes", type: "bigint", pk: false, nullable: false }
          ],
          indexes: []
        }
      ],
      foreignKeys: [
        { constraint: "posts_author_id_fkey", source_schema: "public", source_table: "posts", source_column: "author_id", target_schema: "public", target_table: "authors", target_column: "id" },
        { constraint: "post_tags_post_id_fkey", source_schema: "public", source_table: "post_tags", source_column: "post_id", target_schema: "public", target_table: "posts", target_column: "id" },
        { constraint: "post_tags_tag_id_fkey", source_schema: "public", source_table: "post_tags", source_column: "tag_id", target_schema: "public", target_table: "tags", target_column: "id" },
        { constraint: "comments_post_id_fkey", source_schema: "public", source_table: "comments", source_column: "post_id", target_schema: "public", target_table: "posts", target_column: "id" },
        { constraint: "comments_author_id_fkey", source_schema: "public", source_table: "comments", source_column: "author_id", target_schema: "public", target_table: "authors", target_column: "id" },
        { constraint: "media_assets_uploader_id_fkey", source_schema: "public", source_table: "media_assets", source_column: "uploader_id", target_schema: "public", target_table: "authors", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Web CMS / Blog & Community Platform",
        "CREATE TABLE IF NOT EXISTS authors (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  handle VARCHAR(40) NOT NULL UNIQUE,",
        "  display_name TEXT NOT NULL,",
        "  bio TEXT,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS posts (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  author_id BIGINT NOT NULL REFERENCES authors(id),",
        "  slug VARCHAR(140) NOT NULL UNIQUE,",
        "  title TEXT NOT NULL,",
        "  content_md TEXT NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),",
        "  published_at TIMESTAMPTZ",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS tags (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  slug VARCHAR(64) NOT NULL UNIQUE,",
        "  name VARCHAR(64) NOT NULL",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS post_tags (",
        "  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,",
        "  tag_id BIGINT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,",
        "  PRIMARY KEY (post_id, tag_id)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS comments (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,",
        "  author_id BIGINT NOT NULL REFERENCES authors(id),",
        "  parent_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,",
        "  body TEXT NOT NULL,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS media_assets (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  uploader_id BIGINT NOT NULL REFERENCES authors(id),",
        "  url TEXT NOT NULL,",
        "  mime_type VARCHAR(64) NOT NULL,",
        "  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0)",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_posts_published ON posts (published_at DESC) WHERE status = 'published';",
        "CREATE INDEX IF NOT EXISTS idx_comments_post_created ON comments (post_id, created_at ASC);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO authors (handle, display_name, bio) VALUES",
        "  ('postgres_guru', 'Lê Quốc Bảo', 'Database Architect & Performance Engineer')",
        "ON CONFLICT (handle) DO NOTHING;",
        "",
        "INSERT INTO tags (slug, name) VALUES ('postgresql', 'PostgreSQL'), ('architecture', 'Architecture')",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO posts (author_id, slug, title, content_md, status, published_at)",
        "SELECT a.id, 'thiet-ke-schema-postgresql-chuan', 'Thiết kế Schema PostgreSQL chuẩn Production', '# Giới thiệu\nBài viết hướng dẫn chuẩn hóa schema và index.', 'published', NOW()",
        "FROM authors a WHERE a.handle = 'postgres_guru'",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO post_tags (post_id, tag_id)",
        "SELECT p.id, t.id FROM posts p CROSS JOIN tags t WHERE p.slug = 'thiet-ke-schema-postgresql-chuan'",
        "ON CONFLICT (post_id, tag_id) DO NOTHING;",
        "",
        "INSERT INTO comments (post_id, author_id, body)",
        "SELECT p.id, a.id, 'Bài viết rất chi tiết và dễ áp dụng cho production!' FROM posts p JOIN authors a ON a.handle = 'postgres_guru' WHERE p.slug = 'thiet-ke-schema-postgresql-chuan'",
        "AND NOT EXISTS (SELECT 1 FROM comments WHERE post_id = p.id);",
        "",
        "INSERT INTO media_assets (uploader_id, url, mime_type, size_bytes)",
        "SELECT a.id, 'https://cdn.blog.local/covers/pg-architecture.png', 'image/png', 248320 FROM authors a WHERE a.handle = 'postgres_guru'",
        "AND NOT EXISTS (SELECT 1 FROM media_assets WHERE uploader_id = a.id);"
      ].join("\n")
    },
    {
      id: "fintech_ledger",
      name: "Fintech / Digital Wallet & Double-Entry Ledger",
      shortName: "Fintech Ledger",
      category: "Fintech",
      defaultDbName: "fintech_ledger_db",
      badge: "5 Tables · 4 FKs · ACID Safe",
      summary: "Thiết kế ví điện tử / ngân hàng số theo chuẩn kế toán kép (Double-Entry): đảm bảo toàn vẹn dòng tiền, chống giao dịch trùng lặp bằng idempotency_key.",
      bestPractices: [
        "Mọi biến động số dư đều ghi nhận bất biến trong ledger_entries (DEBIT/CREDIT) — không bao giờ UPDATE/DELETE bút toán cũ.",
        "Bắt buộc idempotency_key UNIQUE trên transactions để chống trừ tiền 2 lần khi mạng retry.",
        "Dùng NUMERIC(18,4) giữ chính xác tuyệt đối đến 4 chữ số thập phân cho đa tiền tệ."
      ],
      tables: [
        {
          schema: "public",
          name: "customers",
          estimated_rows: 65000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "email", type: "text", pk: false, nullable: false },
            { name: "full_name", type: "text", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'active'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "accounts",
          estimated_rows: 92000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "customer_id", type: "bigint", pk: false, nullable: false },
            { name: "currency", type: "char(3)", pk: false, nullable: false, default: "'VND'" },
            { name: "balance", type: "numeric(18,4)", pk: false, nullable: false, default: "0" },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'open'" }
          ],
          indexes: [
            { name: "idx_accounts_customer_currency", definition: "CREATE UNIQUE INDEX idx_accounts_customer_currency ON public.accounts USING btree (customer_id, currency)" }
          ]
        },
        {
          schema: "public",
          name: "transactions",
          estimated_rows: 1200000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "idempotency_key", type: "varchar(128)", pk: false, nullable: false },
            { name: "tx_type", type: "varchar(24)", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'posted'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "ledger_entries",
          estimated_rows: 2400000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "transaction_id", type: "bigint", pk: false, nullable: false },
            { name: "account_id", type: "bigint", pk: false, nullable: false },
            { name: "direction", type: "varchar(6)", pk: false, nullable: false },
            { name: "amount", type: "numeric(18,4)", pk: false, nullable: false },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_ledger_account_time", definition: "CREATE INDEX idx_ledger_account_time ON public.ledger_entries USING btree (account_id, created_at DESC)" }
          ]
        },
        {
          schema: "public",
          name: "kyc_verifications",
          estimated_rows: 65000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "customer_id", type: "bigint", pk: false, nullable: false },
            { name: "tier", type: "smallint", pk: false, nullable: false, default: "1" },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'pending'" },
            { name: "verified_at", type: "timestamptz", pk: false, nullable: true }
          ],
          indexes: []
        }
      ],
      foreignKeys: [
        { constraint: "accounts_customer_id_fkey", source_schema: "public", source_table: "accounts", source_column: "customer_id", target_schema: "public", target_table: "customers", target_column: "id" },
        { constraint: "ledger_entries_tx_id_fkey", source_schema: "public", source_table: "ledger_entries", source_column: "transaction_id", target_schema: "public", target_table: "transactions", target_column: "id" },
        { constraint: "ledger_entries_account_id_fkey", source_schema: "public", source_table: "ledger_entries", source_column: "account_id", target_schema: "public", target_table: "accounts", target_column: "id" },
        { constraint: "kyc_customer_id_fkey", source_schema: "public", source_table: "kyc_verifications", source_column: "customer_id", target_schema: "public", target_table: "customers", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Fintech / Digital Wallet & Double-Entry Ledger",
        "CREATE TABLE IF NOT EXISTS customers (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  email TEXT NOT NULL UNIQUE,",
        "  full_name TEXT NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'active',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS accounts (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  customer_id BIGINT NOT NULL REFERENCES customers(id),",
        "  currency CHAR(3) NOT NULL DEFAULT 'VND',",
        "  balance NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (balance >= 0),",
        "  status VARCHAR(20) NOT NULL DEFAULT 'open',",
        "  UNIQUE (customer_id, currency)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS transactions (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  idempotency_key VARCHAR(128) NOT NULL UNIQUE,",
        "  tx_type VARCHAR(24) NOT NULL CHECK (tx_type IN ('deposit','transfer','withdraw','fee')),",
        "  status VARCHAR(20) NOT NULL DEFAULT 'posted',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS ledger_entries (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  transaction_id BIGINT NOT NULL REFERENCES transactions(id),",
        "  account_id BIGINT NOT NULL REFERENCES accounts(id),",
        "  direction VARCHAR(6) NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),",
        "  amount NUMERIC(18, 4) NOT NULL CHECK (amount > 0),",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS kyc_verifications (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,",
        "  tier SMALLINT NOT NULL DEFAULT 1,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'pending',",
        "  verified_at TIMESTAMPTZ",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_ledger_account_time ON ledger_entries (account_id, created_at DESC);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO customers (email, full_name) VALUES",
        "  ('alice@bank.local', 'Alice Tran'),",
        "  ('bob@bank.local', 'Bob Nguyen')",
        "ON CONFLICT (email) DO NOTHING;",
        "",
        "INSERT INTO accounts (customer_id, currency, balance)",
        "SELECT id, 'USD', 5000.0000 FROM customers",
        "ON CONFLICT (customer_id, currency) DO NOTHING;",
        "",
        "INSERT INTO transactions (idempotency_key, tx_type, status) VALUES ('tx-seed-0001', 'transfer', 'posted')",
        "ON CONFLICT (idempotency_key) DO NOTHING;",
        "",
        "INSERT INTO ledger_entries (transaction_id, account_id, direction, amount)",
        "SELECT t.id, a.id, 'DEBIT', 250.0000 FROM transactions t JOIN accounts a ON a.currency = 'USD' JOIN customers c ON c.id = a.customer_id",
        "WHERE t.idempotency_key = 'tx-seed-0001' AND c.email = 'alice@bank.local'",
        "AND NOT EXISTS (SELECT 1 FROM ledger_entries WHERE transaction_id = t.id AND direction = 'DEBIT');",
        "",
        "INSERT INTO ledger_entries (transaction_id, account_id, direction, amount)",
        "SELECT t.id, a.id, 'CREDIT', 250.0000 FROM transactions t JOIN accounts a ON a.currency = 'USD' JOIN customers c ON c.id = a.customer_id",
        "WHERE t.idempotency_key = 'tx-seed-0001' AND c.email = 'bob@bank.local'",
        "AND NOT EXISTS (SELECT 1 FROM ledger_entries WHERE transaction_id = t.id AND direction = 'CREDIT');",
        "",
        "INSERT INTO kyc_verifications (customer_id, tier, status, verified_at)",
        "SELECT id, 2, 'verified', NOW() FROM customers",
        "WHERE NOT EXISTS (SELECT 1 FROM kyc_verifications WHERE customer_id = customers.id);"
      ].join("\n")
    },
    {
      id: "booking_hotel",
      name: "Booking / Hotel & Reservation System",
      shortName: "Booking / Travel",
      category: "Booking",
      defaultDbName: "booking_system_db",
      badge: "5 Tables · 5 FKs · Date Range",
      summary: "Hệ thống đặt phòng khách sạn / homestay: quản lý cơ sở lưu trú, loại phòng, đặt phòng có kiểm tra khoảng ngày check-in/check-out và đánh giá 1-1.",
      bestPractices: [
        "Ràng buộc CHECK (check_out > check_in) ngăn lỗi nhập ngày không hợp lệ ngay tại DB.",
        "Index (room_id, check_in, check_out) tối ưu kiểm tra phòng trống theo khoảng ngày.",
        "UNIQUE (booking_id) trên reviews đảm bảo mỗi đơn đặt phòng chỉ được đánh giá 1 lần."
      ],
      tables: [
        {
          schema: "public",
          name: "guests",
          estimated_rows: 31000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "email", type: "text", pk: false, nullable: false },
            { name: "full_name", type: "text", pk: false, nullable: false },
            { name: "phone", type: "varchar(24)", pk: false, nullable: true }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "properties",
          estimated_rows: 640,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "city", type: "varchar(80)", pk: false, nullable: false },
            { name: "star_rating", type: "numeric(2,1)", pk: false, nullable: false, default: "4.5" }
          ],
          indexes: [
            { name: "idx_properties_city", definition: "CREATE INDEX idx_properties_city ON public.properties USING btree (city)" }
          ]
        },
        {
          schema: "public",
          name: "rooms",
          estimated_rows: 9200,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "property_id", type: "bigint", pk: false, nullable: false },
            { name: "room_code", type: "varchar(32)", pk: false, nullable: false },
            { name: "room_type", type: "varchar(40)", pk: false, nullable: false },
            { name: "nightly_rate", type: "numeric(10,2)", pk: false, nullable: false }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "bookings",
          estimated_rows: 118000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "guest_id", type: "bigint", pk: false, nullable: false },
            { name: "room_id", type: "bigint", pk: false, nullable: false },
            { name: "check_in", type: "date", pk: false, nullable: false },
            { name: "check_out", type: "date", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'confirmed'" },
            { name: "total_price", type: "numeric(12,2)", pk: false, nullable: false }
          ],
          indexes: [
            { name: "idx_bookings_room_dates", definition: "CREATE INDEX idx_bookings_room_dates ON public.bookings USING btree (room_id, check_in, check_out)" }
          ]
        },
        {
          schema: "public",
          name: "reviews",
          estimated_rows: 46000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "booking_id", type: "bigint", pk: false, nullable: false },
            { name: "guest_id", type: "bigint", pk: false, nullable: false },
            { name: "rating", type: "smallint", pk: false, nullable: false },
            { name: "comment", type: "text", pk: false, nullable: true },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        }
      ],
      foreignKeys: [
        { constraint: "rooms_property_id_fkey", source_schema: "public", source_table: "rooms", source_column: "property_id", target_schema: "public", target_table: "properties", target_column: "id" },
        { constraint: "bookings_guest_id_fkey", source_schema: "public", source_table: "bookings", source_column: "guest_id", target_schema: "public", target_table: "guests", target_column: "id" },
        { constraint: "bookings_room_id_fkey", source_schema: "public", source_table: "bookings", source_column: "room_id", target_schema: "public", target_table: "rooms", target_column: "id" },
        { constraint: "reviews_booking_id_fkey", source_schema: "public", source_table: "reviews", source_column: "booking_id", target_schema: "public", target_table: "bookings", target_column: "id" },
        { constraint: "reviews_guest_id_fkey", source_schema: "public", source_table: "reviews", source_column: "guest_id", target_schema: "public", target_table: "guests", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Booking / Hotel & Reservation System",
        "CREATE TABLE IF NOT EXISTS guests (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  email TEXT NOT NULL UNIQUE,",
        "  full_name TEXT NOT NULL,",
        "  phone VARCHAR(24)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS properties (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  name TEXT NOT NULL,",
        "  city VARCHAR(80) NOT NULL,",
        "  star_rating NUMERIC(2, 1) NOT NULL DEFAULT 4.5 CHECK (star_rating BETWEEN 1 AND 5)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS rooms (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,",
        "  room_code VARCHAR(32) NOT NULL,",
        "  room_type VARCHAR(40) NOT NULL,",
        "  nightly_rate NUMERIC(10, 2) NOT NULL CHECK (nightly_rate >= 0),",
        "  UNIQUE (property_id, room_code)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS bookings (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  guest_id BIGINT NOT NULL REFERENCES guests(id),",
        "  room_id BIGINT NOT NULL REFERENCES rooms(id),",
        "  check_in DATE NOT NULL,",
        "  check_out DATE NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'confirmed',",
        "  total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),",
        "  CHECK (check_out > check_in)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS reviews (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,",
        "  guest_id BIGINT NOT NULL REFERENCES guests(id),",
        "  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),",
        "  comment TEXT,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_properties_city ON properties (city);",
        "CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings (room_id, check_in, check_out);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO guests (email, full_name, phone) VALUES ('duy.pham@travel.local', 'Phạm Khánh Duy', '0912345678')",
        "ON CONFLICT (email) DO NOTHING;",
        "",
        "INSERT INTO properties (name, city, star_rating)",
        "SELECT 'Cobalt Bay Resort', 'Da Nang', 4.9 WHERE NOT EXISTS (SELECT 1 FROM properties WHERE name = 'Cobalt Bay Resort');",
        "",
        "INSERT INTO rooms (property_id, room_code, room_type, nightly_rate)",
        "SELECT id, 'OCEAN-501', 'Ocean View Suite', 220.00 FROM properties WHERE name = 'Cobalt Bay Resort'",
        "ON CONFLICT (property_id, room_code) DO NOTHING;",
        "",
        "INSERT INTO bookings (guest_id, room_id, check_in, check_out, status, total_price)",
        "SELECT g.id, r.id, CURRENT_DATE + 3, CURRENT_DATE + 6, 'confirmed', 660.00",
        "FROM guests g JOIN rooms r ON r.room_code = 'OCEAN-501' WHERE g.email = 'duy.pham@travel.local'",
        "AND NOT EXISTS (SELECT 1 FROM bookings WHERE guest_id = g.id AND room_id = r.id);",
        "",
        "INSERT INTO reviews (booking_id, guest_id, rating, comment)",
        "SELECT b.id, b.guest_id, 5, 'Phòng rất đẹp, view biển tuyệt vời và check-in nhanh!'",
        "FROM bookings b ORDER BY b.id ASC LIMIT 1",
        "ON CONFLICT (booking_id) DO NOTHING;"
      ].join("\n")
    },
    {
      id: "chat_realtime",
      name: "Realtime Chat & Team Messaging (Slack / Discord)",
      shortName: "Realtime Chat DB",
      category: "Realtime",
      defaultDbName: "chat_realtime_db",
      badge: "5 Tables · 6 FKs · Composite PK",
      summary: "Cơ sở dữ liệu chuẩn cho ứng dụng Chat nhóm & Direct Message: người dùng, kênh chat, thành viên kênh có trạng thái đã đọc, tin nhắn phân theo kênh và reaction emoji.",
      bestPractices: [
        "Index (channel_id, created_at DESC) giúp tải lịch sử tin nhắn mới nhất theo cursor cực nhanh.",
        "Bảng channel_members lưu last_read_message_id để tính số tin nhắn chưa đọc mà không cần bảng phụ.",
        "UNIQUE (message_id, user_id, emoji) trên message_reactions ngăn 1 user thả trùng 1 emoji."
      ],
      tables: [
        {
          schema: "public",
          name: "users",
          estimated_rows: 42000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "username", type: "varchar(40)", pk: false, nullable: false },
            { name: "display_name", type: "text", pk: false, nullable: false },
            { name: "status", type: "varchar(16)", pk: false, nullable: false, default: "'online'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "channels",
          estimated_rows: 3400,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "slug", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "channel_type", type: "varchar(16)", pk: false, nullable: false, default: "'public'" },
            { name: "created_by", type: "bigint", pk: false, nullable: false }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "channel_members",
          estimated_rows: 98000,
          columns: [
            { name: "channel_id", type: "bigint", pk: true, nullable: false },
            { name: "user_id", type: "bigint", pk: true, nullable: false },
            { name: "role", type: "varchar(16)", pk: false, nullable: false, default: "'member'" },
            { name: "joined_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "messages",
          estimated_rows: 2800000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "channel_id", type: "bigint", pk: false, nullable: false },
            { name: "sender_id", type: "bigint", pk: false, nullable: false },
            { name: "body", type: "text", pk: false, nullable: false },
            { name: "attachments", type: "jsonb", pk: false, nullable: false, default: "'[]'::jsonb" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_messages_channel_time", definition: "CREATE INDEX idx_messages_channel_time ON public.messages USING btree (channel_id, created_at DESC)" }
          ]
        },
        {
          schema: "public",
          name: "message_reactions",
          estimated_rows: 410000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "message_id", type: "bigint", pk: false, nullable: false },
            { name: "user_id", type: "bigint", pk: false, nullable: false },
            { name: "emoji", type: "varchar(16)", pk: false, nullable: false },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        }
      ],
      foreignKeys: [
        { constraint: "channels_created_by_fkey", source_schema: "public", source_table: "channels", source_column: "created_by", target_schema: "public", target_table: "users", target_column: "id" },
        { constraint: "channel_members_channel_id_fkey", source_schema: "public", source_table: "channel_members", source_column: "channel_id", target_schema: "public", target_table: "channels", target_column: "id" },
        { constraint: "channel_members_user_id_fkey", source_schema: "public", source_table: "channel_members", source_column: "user_id", target_schema: "public", target_table: "users", target_column: "id" },
        { constraint: "messages_channel_id_fkey", source_schema: "public", source_table: "messages", source_column: "channel_id", target_schema: "public", target_table: "channels", target_column: "id" },
        { constraint: "messages_sender_id_fkey", source_schema: "public", source_table: "messages", source_column: "sender_id", target_schema: "public", target_table: "users", target_column: "id" },
        { constraint: "message_reactions_message_id_fkey", source_schema: "public", source_table: "message_reactions", source_column: "message_id", target_schema: "public", target_table: "messages", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: Realtime Chat & Team Messaging",
        "CREATE TABLE IF NOT EXISTS users (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  username VARCHAR(40) NOT NULL UNIQUE,",
        "  display_name TEXT NOT NULL,",
        "  status VARCHAR(16) NOT NULL DEFAULT 'online',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS channels (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  slug VARCHAR(64) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  channel_type VARCHAR(16) NOT NULL DEFAULT 'public' CHECK (channel_type IN ('public','private','direct')),",
        "  created_by BIGINT NOT NULL REFERENCES users(id)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS channel_members (",
        "  channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,",
        "  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
        "  role VARCHAR(16) NOT NULL DEFAULT 'member',",
        "  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
        "  PRIMARY KEY (channel_id, user_id)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS messages (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,",
        "  sender_id BIGINT NOT NULL REFERENCES users(id),",
        "  body TEXT NOT NULL,",
        "  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS message_reactions (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,",
        "  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
        "  emoji VARCHAR(16) NOT NULL,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
        "  UNIQUE (message_id, user_id, emoji)",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_messages_channel_time ON messages (channel_id, created_at DESC);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO users (username, display_name, status) VALUES",
        "  ('nam_dev', 'Nguyễn Hoài Nam', 'online'),",
        "  ('mai_pm', 'Trần Ngọc Mai', 'online'),",
        "  ('khoa_ops', 'Lê Đăng Khoa', 'away')",
        "ON CONFLICT (username) DO NOTHING;",
        "",
        "INSERT INTO channels (slug, name, channel_type, created_by)",
        "SELECT 'engineering', 'Engineering Core', 'public', id FROM users WHERE username = 'nam_dev'",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO channel_members (channel_id, user_id, role)",
        "SELECT c.id, u.id, CASE WHEN u.username = 'nam_dev' THEN 'admin' ELSE 'member' END",
        "FROM channels c CROSS JOIN users u WHERE c.slug = 'engineering'",
        "ON CONFLICT (channel_id, user_id) DO NOTHING;",
        "",
        "INSERT INTO messages (channel_id, sender_id, body)",
        "SELECT c.id, u.id, 'Chào team! Bản PostgreSQL 18 schema đã deploy thành công.'",
        "FROM channels c JOIN users u ON u.username = 'nam_dev' WHERE c.slug = 'engineering'",
        "AND NOT EXISTS (SELECT 1 FROM messages WHERE channel_id = c.id);",
        "",
        "INSERT INTO message_reactions (message_id, user_id, emoji)",
        "SELECT m.id, u.id, '🚀' FROM (SELECT id FROM messages ORDER BY id ASC LIMIT 1) m",
        "JOIN users u ON u.username = 'mai_pm'",
        "ON CONFLICT (message_id, user_id, emoji) DO NOTHING;"
      ].join("\n")
    },
    {
      id: "ai_rag",
      name: "AI Assistant, Knowledge Base & Prompt Telemetry",
      shortName: "AI & RAG DB",
      category: "AI",
      defaultDbName: "ai_rag_db",
      badge: "5 Tables · 4 FKs · JSONB",
      summary: "Thiết kế cơ sở dữ liệu cho nền tảng AI Copilot / RAG: quản lý workspace tài liệu, chunks nội dung sẵn sàng nhúng embedding, phiên hội thoại và thống kê token/latency.",
      bestPractices: [
        "Lưu document_chunks tách biệt kèm chunk_index và metadata JSONB giúp truy xuất trích dẫn (citations) chính xác.",
        "Theo dõi model_name, input_tokens, output_tokens và latency_ms trên từng chat_messages để kiểm soát chi phí AI.",
        "Dễ dàng nâng cấp cột embedding sang kiểu VECTOR(1536) khi bật extension pgvector."
      ],
      tables: [
        {
          schema: "public",
          name: "workspaces",
          estimated_rows: 450,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "slug", type: "varchar(64)", pk: false, nullable: false },
            { name: "name", type: "text", pk: false, nullable: false },
            { name: "default_model", type: "varchar(64)", pk: false, nullable: false, default: "'gemini-2.5-flash'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "documents",
          estimated_rows: 18500,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "workspace_id", type: "bigint", pk: false, nullable: false },
            { name: "title", type: "text", pk: false, nullable: false },
            { name: "source_uri", type: "text", pk: false, nullable: false },
            { name: "status", type: "varchar(20)", pk: false, nullable: false, default: "'indexed'" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "document_chunks",
          estimated_rows: 320000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "document_id", type: "bigint", pk: false, nullable: false },
            { name: "chunk_index", type: "integer", pk: false, nullable: false },
            { name: "content", type: "text", pk: false, nullable: false },
            { name: "token_count", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "metadata", type: "jsonb", pk: false, nullable: false, default: "'{}'::jsonb" }
          ],
          indexes: [
            { name: "idx_chunks_doc_idx", definition: "CREATE UNIQUE INDEX idx_chunks_doc_idx ON public.document_chunks USING btree (document_id, chunk_index)" }
          ]
        },
        {
          schema: "public",
          name: "chat_sessions",
          estimated_rows: 54000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "workspace_id", type: "bigint", pk: false, nullable: false },
            { name: "title", type: "text", pk: false, nullable: false },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: []
        },
        {
          schema: "public",
          name: "chat_messages",
          estimated_rows: 480000,
          columns: [
            { name: "id", type: "bigserial", pk: true, nullable: false },
            { name: "session_id", type: "bigint", pk: false, nullable: false },
            { name: "role", type: "varchar(16)", pk: false, nullable: false },
            { name: "content", type: "text", pk: false, nullable: false },
            { name: "model_name", type: "varchar(64)", pk: false, nullable: true },
            { name: "input_tokens", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "output_tokens", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "latency_ms", type: "integer", pk: false, nullable: false, default: "0" },
            { name: "created_at", type: "timestamptz", pk: false, nullable: false, default: "NOW()" }
          ],
          indexes: [
            { name: "idx_chat_messages_session", definition: "CREATE INDEX idx_chat_messages_session ON public.chat_messages USING btree (session_id, created_at ASC)" }
          ]
        }
      ],
      foreignKeys: [
        { constraint: "documents_workspace_id_fkey", source_schema: "public", source_table: "documents", source_column: "workspace_id", target_schema: "public", target_table: "workspaces", target_column: "id" },
        { constraint: "document_chunks_doc_id_fkey", source_schema: "public", source_table: "document_chunks", source_column: "document_id", target_schema: "public", target_table: "documents", target_column: "id" },
        { constraint: "chat_sessions_workspace_id_fkey", source_schema: "public", source_table: "chat_sessions", source_column: "workspace_id", target_schema: "public", target_table: "workspaces", target_column: "id" },
        { constraint: "chat_messages_session_id_fkey", source_schema: "public", source_table: "chat_messages", source_column: "session_id", target_schema: "public", target_table: "chat_sessions", target_column: "id" }
      ],
      ddl: [
        "-- Blueprint: AI Assistant, Knowledge Base & Prompt Telemetry",
        "CREATE TABLE IF NOT EXISTS workspaces (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  slug VARCHAR(64) NOT NULL UNIQUE,",
        "  name TEXT NOT NULL,",
        "  default_model VARCHAR(64) NOT NULL DEFAULT 'gemini-2.5-flash',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS documents (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  workspace_id BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,",
        "  title TEXT NOT NULL,",
        "  source_uri TEXT NOT NULL,",
        "  status VARCHAR(20) NOT NULL DEFAULT 'indexed',",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS document_chunks (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,",
        "  chunk_index INTEGER NOT NULL,",
        "  content TEXT NOT NULL,",
        "  token_count INTEGER NOT NULL DEFAULT 0,",
        "  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,",
        "  UNIQUE (document_id, chunk_index)",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS chat_sessions (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  workspace_id BIGINT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,",
        "  title TEXT NOT NULL,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE TABLE IF NOT EXISTS chat_messages (",
        "  id BIGSERIAL PRIMARY KEY,",
        "  session_id BIGINT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,",
        "  role VARCHAR(16) NOT NULL CHECK (role IN ('system','user','assistant','tool')),",
        "  content TEXT NOT NULL,",
        "  model_name VARCHAR(64),",
        "  input_tokens INTEGER NOT NULL DEFAULT 0,",
        "  output_tokens INTEGER NOT NULL DEFAULT 0,",
        "  latency_ms INTEGER NOT NULL DEFAULT 0,",
        "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        ");",
        "",
        "CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages (session_id, created_at ASC);"
      ].join("\n"),
      seedSql: [
        "INSERT INTO workspaces (slug, name, default_model) VALUES",
        "  ('pg-copilot', 'Database AI Knowledge Base', 'gemini-2.5-flash')",
        "ON CONFLICT (slug) DO NOTHING;",
        "",
        "INSERT INTO documents (workspace_id, title, source_uri, status)",
        "SELECT id, 'PostgreSQL 18 Indexing Best Practices', 's3://docs/pg18-indexing.pdf', 'indexed' FROM workspaces WHERE slug = 'pg-copilot'",
        "AND NOT EXISTS (SELECT 1 FROM documents WHERE title = 'PostgreSQL 18 Indexing Best Practices');",
        "",
        "INSERT INTO document_chunks (document_id, chunk_index, content, token_count, metadata)",
        "SELECT id, 0, 'Use B-Tree composite indexes matching Equality-first then Range/Sort columns for optimal index scans.', 24, '{\"page\":1}'::jsonb",
        "FROM documents WHERE title = 'PostgreSQL 18 Indexing Best Practices'",
        "ON CONFLICT (document_id, chunk_index) DO NOTHING;",
        "",
        "INSERT INTO chat_sessions (workspace_id, title)",
        "SELECT id, 'Tối ưu câu truy vấn Leaderboard' FROM workspaces WHERE slug = 'pg-copilot'",
        "AND NOT EXISTS (SELECT 1 FROM chat_sessions WHERE title = 'Tối ưu câu truy vấn Leaderboard');",
        "",
        "INSERT INTO chat_messages (session_id, role, content, model_name, input_tokens, output_tokens, latency_ms)",
        "SELECT id, 'user', 'Làm sao tạo index tối ưu cho ORDER BY level DESC, xp DESC?', NULL, 18, 0, 0",
        "FROM chat_sessions WHERE title = 'Tối ưu câu truy vấn Leaderboard'",
        "AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE session_id = chat_sessions.id AND role = 'user');",
        "",
        "INSERT INTO chat_messages (session_id, role, content, model_name, input_tokens, output_tokens, latency_ms)",
        "SELECT id, 'assistant', 'Tạo composite index: CREATE INDEX idx_players_lb ON players (level DESC, xp DESC);', 'gemini-2.5-flash', 42, 31, 410",
        "FROM chat_sessions WHERE title = 'Tối ưu câu truy vấn Leaderboard'",
        "AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE session_id = chat_sessions.id AND role = 'assistant');"
      ].join("\n")
    }
  ];

  function listBlueprints(category) {
    if (!category || category === "All") return DB_BLUEPRINTS.slice();
    return DB_BLUEPRINTS.filter(function (bp) {
      return bp.category === category;
    });
  }

  function getBlueprintById(id) {
    for (var i = 0; i < DB_BLUEPRINTS.length; i++) {
      if (DB_BLUEPRINTS[i].id === id) return DB_BLUEPRINTS[i];
    }
    return null;
  }

  function getBlueprintSchema(id) {
    var bp = getBlueprintById(id);
    if (!bp) return null;
    return {
      blueprint: bp,
      tables: bp.tables,
      foreignKeys: bp.foreignKeys,
      getDisplayTableName: function (t) {
        return t.schema && t.schema !== "public" ? t.schema + "." + t.name : t.name;
      }
    };
  }

  function getBlueprintFullSql(id, includeSeed) {
    var bp = getBlueprintById(id);
    if (!bp) return "";
    if (includeSeed && bp.seedSql) {
      return bp.ddl + "\n\n-- Sample Seed Data\n" + bp.seedSql;
    }
    return bp.ddl;
  }

  global.DbBlueprints = {
    all: DB_BLUEPRINTS,
    list: listBlueprints,
    getById: getBlueprintById,
    getSchema: getBlueprintSchema,
    getFullSql: getBlueprintFullSql
  };
})(window);
