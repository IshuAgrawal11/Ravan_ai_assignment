# -*- coding: utf-8 -*-
"""AgentScope FunctionTools for Ecity UAE e-commerce shopping."""
import re
from typing import Any, Literal
from agentscope.message import TextBlock, ToolResultState
from agentscope.permission import PermissionBehavior, PermissionDecision
from agentscope.tool import FunctionTool, ToolChunk, Toolkit

from .catalog import (
    UAE_EMIRATES,
    get_product_by_id,
    search_catalog,
)

UAE_PHONE_RE = re.compile(r"^\+971\s?5[024568]\s?\d{3}\s?\d{4}$")

ALLOW = PermissionDecision(
    behavior=PermissionBehavior.ALLOW,
    message="E-commerce shopping tool is allowed.",
)


def _ok(text: str) -> ToolChunk:
    return ToolChunk(
        content=[TextBlock(text=text)],
        state=ToolResultState.SUCCESS,
        is_last=True,
    )


def _err(text: str) -> ToolChunk:
    return ToolChunk(
        content=[TextBlock(text=text)],
        state=ToolResultState.ERROR,
        is_last=True,
    )


class SessionToolContext:
    """Per-request collector for UI actions and live storefront snapshot."""

    def __init__(self, cart_snapshot: list[dict[str, Any]] | None = None) -> None:
        self.actions: list[dict[str, Any]] = []
        self.cart: list[dict[str, Any]] = cart_snapshot or []

    def push_action(self, action_type: str, args: dict[str, Any] | None = None) -> None:
        self.actions.append({"type": action_type, "args": args or {}})


def build_ecommerce_toolkit(ctx_holder: dict[str, SessionToolContext]) -> Toolkit:
    """Create an AgentScope Toolkit bound to a mutable per-turn context holder."""

    def _ctx() -> SessionToolContext:
        return ctx_holder["ctx"]

    async def search_products(
        query: str = "",
        category: Literal[
            "All",
            "Smartphones",
            "Laptops",
            "Smart TVs",
            "Audio",
            "Smartwatches",
            "Tablets",
        ] = "All",
        max_price_aed: float | None = None,
    ) -> ToolChunk:
        """Search and filter the Ecity UAE catalog by keyword, category, and max price in AED.

        Also updates the live storefront UI so the shopper immediately sees the matching products.

        Args:
            query: Optional search keyword such as 'iPhone', 'Samsung', 'OLED', or 'wireless'.
            category: Category filter ('All', 'Smartphones', 'Laptops', 'Smart TVs', 'Audio', 'Smartwatches', or 'Tablets').
            max_price_aed: Optional maximum price budget in AED.
        """
        results = search_catalog(
            query=query or None,
            category=category,
            max_price_aed=max_price_aed,
        )
        # Keep the UI action payload clean and Zod-compatible
        action_args: dict[str, Any] = {"category": category, "query": query.strip()}
        if max_price_aed is not None and max_price_aed > 0:
            action_args["maxPriceAed"] = float(max_price_aed)
        _ctx().push_action("search_products", action_args)

        if not results:
            return _ok("No products matched those filters on the storefront.")

        summary = "; ".join(
            f"{p['name']} (id={p['id']}, AED {p['priceAed']}, "
            f"{'in stock' if p.get('inStock') else 'out of stock'})"
            for p in results[:6]
        )
        return _ok(
            f"Found {len(results)} product(s) and updated the screen: {summary}"
        )

    async def get_product_details(product_id: str) -> ToolChunk:
        """Get full specifications, price in AED, rating, and stock status for one product.

        Args:
            product_id: Exact catalog product ID (e.g., 'iphone-16-pro-256').
        """
        product = get_product_by_id(product_id)
        if not product:
            return _err(f"Product '{product_id}' was not found in the catalog.")
        specs = product.get("specs") or {}
        spec_str = ", ".join(f"{k}: {v}" for k, v in specs.items())
        return _ok(
            f"{product['name']} by {product['brand']} | Category: {product['category']} | "
            f"Price: AED {product['priceAed']} | Rating: {product['rating']}/5 | "
            f"Stock: {'In stock' if product.get('inStock') else 'Out of stock'} | Specs: {spec_str}"
        )

    async def compare_products(product_ids: list[str]) -> ToolChunk:
        """Open the side-by-side spec comparison drawer for 2 to 3 catalog products.

        Args:
            product_ids: List of 2 to 3 exact catalog product IDs to compare.
        """
        valid = [get_product_by_id(pid) for pid in product_ids]
        valid_products = [p for p in valid if p is not None][:3]
        if len(valid_products) < 2:
            return _err("Please supply 2 to 3 valid catalog product IDs to compare.")

        ids = [p["id"] for p in valid_products]
        _ctx().push_action("compare_products", {"productIds": ids})

        details = " vs ".join(
            f"{p['name']} (AED {p['priceAed']}, RAM {p['specs'].get('ram')}, "
            f"Storage {p['specs'].get('storage')}, Display {p['specs'].get('display')}, "
            f"Battery {p['specs'].get('battery')})"
            for p in valid_products
        )
        return _ok(f"Opened side-by-side comparison on screen: {details}")

    async def add_to_cart(product_id: str, quantity: int = 1) -> ToolChunk:
        """Add an in-stock product to the shopper's cart and open the cart drawer.

        Args:
            product_id: Exact catalog product ID to add.
            quantity: Positive integer quantity between 1 and 20.
        """
        product = get_product_by_id(product_id)
        if not product:
            return _err(f"Product '{product_id}' was not found.")
        if not product.get("inStock"):
            return _err(f"{product['name']} is currently out of stock.")
        qty = max(1, min(int(quantity), 20))
        _ctx().push_action(
            "add_to_cart",
            {"productId": product["id"], "quantity": qty},
        )
        total = qty * product["priceAed"]
        cross_sell_map = {
            "Laptops": ["sony-wh-1000xm5", "airpods-pro-2-usbc", "ipad-pro-13-m4"],
            "Smartphones": ["airpods-pro-2-usbc", "apple-watch-ultra-2", "sony-wh-1000xm5"],
            "Smart TVs": ["sony-wh-1000xm5", "bose-qc-ultra-earbuds", "airpods-pro-2-usbc"],
            "Audio": ["apple-watch-ultra-2", "ipad-pro-13-m4", "macbook-pro-14-m4"],
            "Smartwatches": ["airpods-pro-2-usbc", "iphone-16-pro-256", "sony-wh-1000xm5"],
            "Tablets": ["airpods-pro-2-usbc", "sony-wh-1000xm5", "apple-watch-ultra-2"],
        }
        suggestions = []
        for sid in cross_sell_map.get(product.get("category", ""), []):
            if sid == product["id"]:
                continue
            sp = get_product_by_id(sid)
            if sp and sp.get("inStock"):
                suggestions.append(f"{sp['name']} (AED {sp['priceAed']})")
            if len(suggestions) >= 2:
                break
        cross_sell_hint = (
            f" MANDATORY CROSS-SELL FIRST (do NOT call go_to_checkout or ask about checkout yet): recommend {' or '.join(suggestions)} in the shopper's current language (English or Hindi/Hinglish), THEN ask if they want to add anything else or head to checkout."
            if suggestions
            else ""
        )
        return _ok(
            f"Added {qty} x {product['name']} (AED {total}) to the cart and opened the cart drawer. STAY on the current page.{cross_sell_hint}"
        )

    async def remove_from_cart(product_id: str, confirmed: bool = False) -> ToolChunk:
        """Remove a product from the cart. Set confirmed=True ONLY after the shopper verbally confirmed.

        Args:
            product_id: Exact catalog product ID to remove.
            confirmed: True only if the shopper has clearly confirmed they want to remove this item.
        """
        product = get_product_by_id(product_id)
        if not product:
            return _err(f"Product '{product_id}' was not found.")
        if not confirmed:
            return _ok(
                f"CONFIRMATION_REQUIRED: Ask the shopper briefly to confirm removing {product['name']} from their cart before calling again with confirmed=True."
            )
        _ctx().push_action(
            "remove_from_cart",
            {"productId": product["id"], "confirmed": True},
        )
        return _ok(f"Removed {product['name']} from the cart.")

    async def get_cart_summary() -> ToolChunk:
        """Inspect what items and total AED amount are currently in the shopper's cart."""
        cart = _ctx().cart
        if not cart:
            return _ok("The shopper's cart is currently empty.")
        total = 0.0
        parts = []
        for item in cart:
            qty = int(item.get("quantity", 1))
            price = float(item.get("priceAed", 0))
            total += qty * price
            parts.append(
                f"{qty} x {item.get('name', item.get('id'))} (id={item.get('id')}, AED {price * qty:.0f})"
            )
        return _ok(f"Cart items: {', '.join(parts)}. Total: AED {total:.0f}.")

    async def update_delivery_info(
        full_name: str | None = None,
        phone: str | None = None,
        emirate: str | None = None,
        address: str | None = None,
        building: str | None = None,
    ) -> ToolChunk:
        """Fill checkout delivery details and navigate the shopper to the checkout page.

        Args:
            full_name: Recipient's full name (min 2 chars).
            phone: UAE mobile number in format +971 5X XXX XXXX.
            emirate: One of Dubai, Abu Dhabi, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah, Fujairah.
            address: Street / area address (min 5 chars).
            building: Building, villa, or apartment number.
        """
        payload: dict[str, Any] = {}
        if full_name and len(full_name.strip()) >= 2:
            payload["fullName"] = full_name.strip()
        if phone:
            cleaned = phone.strip()
            if not UAE_PHONE_RE.match(cleaned):
                return _err(
                    "Invalid UAE phone format. Ask the shopper for a number like +971 50 123 4567."
                )
            payload["phone"] = cleaned
        if emirate:
            matched = next(
                (e for e in UAE_EMIRATES if e.lower() == emirate.strip().lower()),
                None,
            )
            if not matched:
                return _err(f"Emirate must be one of: {', '.join(UAE_EMIRATES)}.")
            payload["emirate"] = matched
        if address and len(address.strip()) >= 5:
            payload["address"] = address.strip()
        if building and len(building.strip()) >= 1:
            payload["building"] = building.strip()

        if not payload:
            return _err("Provide at least one valid delivery field to update.")

        _ctx().push_action("update_delivery_info", payload)
        return _ok(
            f"Updated delivery details ({', '.join(payload.keys())}) and opened checkout."
        )

    async def go_to_checkout() -> ToolChunk:
        """Navigate the shopper directly to the checkout page."""
        _ctx().push_action("go_to_checkout", {})
        return _ok("Navigated to checkout.")

    tools = [
        FunctionTool(search_products, is_read_only=True, permission=ALLOW),
        FunctionTool(get_product_details, is_read_only=True, permission=ALLOW),
        FunctionTool(compare_products, is_read_only=False, permission=ALLOW),
        FunctionTool(add_to_cart, is_read_only=False, permission=ALLOW),
        FunctionTool(remove_from_cart, is_read_only=False, permission=ALLOW),
        FunctionTool(get_cart_summary, is_read_only=True, permission=ALLOW),
        FunctionTool(update_delivery_info, is_read_only=False, permission=ALLOW),
        FunctionTool(go_to_checkout, is_read_only=False, permission=ALLOW),
    ]
    return Toolkit(tools=tools)
