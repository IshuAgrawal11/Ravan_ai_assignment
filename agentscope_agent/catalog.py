# -*- coding: utf-8 -*-
"""Product catalog adapter backed by SQLite (data/ecity.db), seeded from data/products.json."""
import json
import sqlite3
from pathlib import Path
from typing import Any
from .config import PRODUCTS_PATH, PROJECT_ROOT

DB_PATH: Path = PROJECT_ROOT / "data" / "ecity.db"

VALID_CATEGORIES = (
    "All",
    "Smartphones",
    "Laptops",
    "Smart TVs",
    "Audio",
    "Smartwatches",
    "Tablets",
)

UAE_EMIRATES = (
    "Dubai",
    "Abu Dhabi",
    "Sharjah",
    "Ajman",
    "Umm Al Quwain",
    "Ras Al Khaimah",
    "Fujairah",
)


def _get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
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
        )
        """
    )
    count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    if count == 0 and PRODUCTS_PATH.exists():
        raw = json.loads(PRODUCTS_PATH.read_text(encoding="utf-8"))
        for p in raw:
            specs = p.get("specs") or {}
            conn.execute(
                """
                INSERT OR REPLACE INTO products (
                    id, name, brand, category, price_aed, original_price_aed,
                    rating, in_stock, spec_ram, spec_storage, spec_display, spec_battery, image
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    p["id"],
                    p["name"],
                    p["brand"],
                    p["category"],
                    float(p["priceAed"]),
                    round(float(p["priceAed"]) * 1.15),
                    float(p["rating"]),
                    1 if p.get("inStock") else 0,
                    str(specs.get("ram", "N/A")),
                    str(specs.get("storage", "N/A")),
                    str(specs.get("display", "N/A")),
                    str(specs.get("battery", "N/A")),
                    str(p.get("image", "")),
                ),
            )
        conn.commit()
    return conn


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "brand": row["brand"],
        "category": row["category"],
        "priceAed": int(row["price_aed"])
        if float(row["price_aed"]).is_integer()
        else float(row["price_aed"]),
        "rating": float(row["rating"]),
        "inStock": bool(row["in_stock"]),
        "specs": {
            "ram": row["spec_ram"],
            "storage": row["spec_storage"],
            "display": row["spec_display"],
            "battery": row["spec_battery"],
        },
        "image": row["image"],
    }


def load_products() -> list[dict[str, Any]]:
    """Load the catalog from SQLite so Next.js and AgentScope share one source of truth."""
    with _get_conn() as conn:
        rows = conn.execute("SELECT * FROM products ORDER BY rowid ASC").fetchall()
    return [_row_to_dict(r) for r in rows]


def get_product_by_id(product_id: str) -> dict[str, Any] | None:
    """Return a single product matching product_id from SQLite, or None."""
    target = product_id.strip().lower()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM products WHERE LOWER(id) = ?", (target,)
        ).fetchone()
    return _row_to_dict(row) if row else None


def search_catalog(
    query: str | None = None,
    category: str | None = None,
    max_price_aed: float | None = None,
) -> list[dict[str, Any]]:
    """Filter catalog products from SQLite using the same logic as storeAdapter.ts."""
    products = load_products()
    q = (query or "").strip().lower()
    cat = (category or "").strip()

    results: list[dict[str, Any]] = []
    for p in products:
        if cat and cat != "All" and str(p.get("category", "")).lower() != cat.lower():
            continue
        if max_price_aed is not None and float(p.get("priceAed", 0)) > max_price_aed:
            continue
        if q:
            haystack = " ".join(
                [
                    str(p.get("name", "")),
                    str(p.get("brand", "")),
                    str(p.get("category", "")),
                    " ".join(str(v) for v in (p.get("specs") or {}).values()),
                ]
            ).lower()
            if q not in haystack and not all(tok in haystack for tok in q.split()):
                continue
        results.append(p)
    return results


def format_catalog_brief() -> str:
    """Compact catalog listing embedded into the agent system prompt."""
    lines = []
    for p in load_products():
        stock = "in stock" if p.get("inStock") else "out of stock"
        lines.append(
            f"- {p['id']}: {p['name']} ({p['brand']}, {p['category']}) — "
            f"AED {p['priceAed']}, rating {p['rating']}, {stock}"
        )
    return "\n".join(lines)
