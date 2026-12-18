# -*- coding: utf-8 -*-
"""Product catalog adapter backed by data/products.json."""
import json
from typing import Any
from .config import PRODUCTS_PATH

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


def load_products() -> list[dict[str, Any]]:
    """Load the catalog from disk so edits stay in sync with Next.js."""
    with PRODUCTS_PATH.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    return data if isinstance(data, list) else []


def get_product_by_id(product_id: str) -> dict[str, Any] | None:
    """Return a single product matching product_id, or None."""
    target = product_id.strip().lower()
    for product in load_products():
        if str(product.get("id", "")).lower() == target:
            return product
    return None


def search_catalog(
    query: str | None = None,
    category: str | None = None,
    max_price_aed: float | None = None,
) -> list[dict[str, Any]]:
    """Filter catalog products using the same logic as storeAdapter.ts."""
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
