import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Category, Product } from "@/types/product";

const DB_PATH = path.join(process.cwd(), "data", "ecity.db");
const SEED_PATH = path.join(process.cwd(), "data", "products.json");

let dbInstance: DatabaseSync | null = null;

interface ProductRow {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price_aed: number;
  original_price_aed: number | null;
  rating: number;
  in_stock: number;
  spec_ram: string;
  spec_storage: string;
  spec_display: string;
  spec_battery: string;
  image: string;
}

function rowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    priceAed: row.price_aed,
    rating: row.rating,
    inStock: Boolean(row.in_stock),
    specs: {
      ram: row.spec_ram,
      storage: row.spec_storage,
      display: row.spec_display,
      battery: row.spec_battery,
    },
    image: row.image,
  };
}

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      price_aed REAL NOT NULL,
      original_price_aed REAL,
      rating REAL NOT NULL,
      in_stock INTEGER NOT NULL DEFAULT 1,
      spec_ram TEXT NOT NULL,
      spec_storage TEXT NOT NULL,
      spec_display TEXT NOT NULL,
      spec_battery TEXT NOT NULL,
      image TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      emirate TEXT NOT NULL,
      street_address TEXT NOT NULL,
      building TEXT DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'COD',
      card_last4 TEXT,
      items_json TEXT NOT NULL,
      total_aed REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Backward-compatible migration for existing SQLite databases
  const orderCols = db
    .prepare("PRAGMA table_info(orders)")
    .all() as unknown as Array<{ name: string }>;
  const colNames = new Set(orderCols.map((c) => c.name));
  if (!colNames.has("payment_method")) {
    db.exec(
      "ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'COD';"
    );
  }
  if (!colNames.has("card_last4")) {
    db.exec("ALTER TABLE orders ADD COLUMN card_last4 TEXT;");
  }

  // Always sync image paths / seed rows from data/products.json if empty
  const countRow = db.prepare("SELECT COUNT(*) AS count FROM products").get() as {
    count: number;
  };
  if (countRow.count === 0 && fs.existsSync(SEED_PATH)) {
    const raw = JSON.parse(fs.readFileSync(SEED_PATH, "utf-8")) as Product[];
    const insert = db.prepare(`
      INSERT OR REPLACE INTO products (
        id, name, brand, category, price_aed, original_price_aed,
        rating, in_stock, spec_ram, spec_storage, spec_display, spec_battery, image
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of raw) {
      const originalPrice = Math.round(p.priceAed * 1.15);
      insert.run(
        p.id,
        p.name,
        p.brand,
        p.category,
        p.priceAed,
        originalPrice,
        p.rating,
        p.inStock ? 1 : 0,
        p.specs.ram,
        p.specs.storage,
        p.specs.display,
        p.specs.battery,
        p.image
      );
    }
  }

  dbInstance = db;
  return db;
}

export function dbGetAllProducts(): Product[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM products ORDER BY rowid ASC")
    .all() as unknown as ProductRow[];
  return rows.map(rowToProduct);
}

export function dbGetProductById(id: string): Product | undefined {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(id) as unknown as ProductRow | undefined;
  return row ? rowToProduct(row) : undefined;
}

export function dbSearchProducts(params: {
  query?: string;
  category?: Category | "All";
  maxPriceAed?: number;
}): Product[] {
  const db = getDb();
  const clauses: string[] = [];
  const values: (string | number)[] = [];

  if (params.category && params.category !== "All") {
    clauses.push("category = ?");
    values.push(params.category);
  }
  if (typeof params.maxPriceAed === "number") {
    clauses.push("price_aed <= ?");
    values.push(params.maxPriceAed);
  }
  if (params.query?.trim()) {
    const escaped = params.query
      .trim()
      .toLowerCase()
      .replace(/[\\%_]/g, "\\$&");
    const like = `%${escaped}%`;
    clauses.push(
      "(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(brand) LIKE ? ESCAPE '\\' OR LOWER(category) LIKE ? ESCAPE '\\' OR LOWER(spec_display) LIKE ? ESCAPE '\\')"
    );
    values.push(like, like, like, like);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM products ${where} ORDER BY rowid ASC`)
    .all(...values) as unknown as ProductRow[];
  return rows.map(rowToProduct);
}

export function dbCreateOrder(order: {
  id: string;
  fullName: string;
  mobile: string;
  emirate: string;
  streetAddress: string;
  building?: string;
  paymentMethod?: string;
  cardLast4?: string | null;
  items: Array<{ id: string; name: string; quantity: number; priceAed: number }>;
  totalAed: number;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO orders (
      id, full_name, mobile, emirate, street_address, building,
      payment_method, card_last4, items_json, total_aed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    order.id,
    order.fullName,
    order.mobile,
    order.emirate,
    order.streetAddress,
    order.building ?? "",
    order.paymentMethod ?? "COD",
    order.cardLast4 ?? null,
    JSON.stringify(order.items),
    order.totalAed
  );
}

export function dbReseedProductsFromJson(): number {
  const db = getDb();
  if (!fs.existsSync(SEED_PATH)) return 0;
  const raw = JSON.parse(fs.readFileSync(SEED_PATH, "utf-8")) as Product[];
  const upsert = db.prepare(`
    INSERT OR REPLACE INTO products (
      id, name, brand, category, price_aed, original_price_aed,
      rating, in_stock, spec_ram, spec_storage, spec_display, spec_battery, image, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);
  db.exec("BEGIN");
  try {
    for (const p of raw) {
      upsert.run(
        p.id,
        p.name,
        p.brand,
        p.category,
        p.priceAed,
        Math.round(p.priceAed * 1.15),
        p.rating,
        p.inStock ? 1 : 0,
        p.specs.ram,
        p.specs.storage,
        p.specs.display,
        p.specs.battery,
        p.image
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return raw.length;
}
