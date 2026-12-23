import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// Standalone CLI script: seeds data/ecity.db from data/products.json
const DB_PATH = path.join(process.cwd(), "data", "ecity.db");
const SEED_PATH = path.join(process.cwd(), "data", "products.json");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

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
    items_json TEXT NOT NULL,
    total_aed REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const raw = JSON.parse(fs.readFileSync(SEED_PATH, "utf-8"));
const upsert = db.prepare(`
  INSERT OR REPLACE INTO products (
    id, name, brand, category, price_aed, original_price_aed,
    rating, in_stock, spec_ram, spec_storage, spec_display, spec_battery, image, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
`);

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

console.log(`Seeded ${raw.length} products into ${DB_PATH}`);
