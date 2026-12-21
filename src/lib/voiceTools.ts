import { z } from "zod";
import { CATEGORIES, UAE_EMIRATES, deliveryInfoSchema } from "@/types/product";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";

const searchProductsSchema = z.object({
  query: z.string().trim().max(100).optional(),
  category: z.enum([...CATEGORIES, "All"]).optional(),
  maxPriceAed: z.number().positive().max(100_000).optional(),
});

const compareProductsSchema = z.object({
  productIds: z
    .array(z.string().trim().min(1))
    .min(2, "Select at least 2 products to compare")
    .max(3, "You can compare up to 3 products"),
});

const addToCartSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive().max(20).default(1),
});

const removeFromCartSchema = z.object({
  productId: z.string().trim().min(1),
  confirmed: z.boolean().optional(),
});

const updateDeliveryInfoSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+971\s?5[024568]\s?\d{3}\s?\d{4}$/)
    .optional(),
  emirate: z.enum(UAE_EMIRATES).optional(),
  address: z.string().trim().min(5).max(200).optional(),
  building: z.string().trim().min(1).max(100).optional(),
});

const placeOrderSchema = z.object({
  confirmed: z.boolean().optional(),
});

export interface VoiceToolResult {
  ok: boolean;
  message: string;
  requiresConfirmation?: boolean;
}

export const voiceTools = {
  search_products(rawArgs: unknown): VoiceToolResult {
    const parsed = searchProductsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Invalid search parameters." };
    }

    const { query, category, maxPriceAed } = parsed.data;
    const store = useStore.getState();

    if (category) store.setSelectedCategory(category);
    if (typeof query === "string") store.setSearchQuery(query);

    const results = storeAdapter.searchProducts({
      query,
      category,
      maxPriceAed,
    });

    if (typeof document !== "undefined") {
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
    }

    return {
      ok: true,
      message: `Found ${results.length} matching product${results.length === 1 ? "" : "s"}.`,
    };
  },

  compare_products(rawArgs: unknown): VoiceToolResult {
    const parsed = compareProductsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Please provide 2 to 3 valid product IDs." };
    }

    const validIds = parsed.data.productIds.filter((id) =>
      Boolean(storeAdapter.getProductById(id))
    );

    if (validIds.length < 2) {
      return { ok: false, message: "At least 2 valid catalog products are required." };
    }

    const store = useStore.getState();
    store.setComparisonIds(validIds);
    store.setCompareOpen(true);

    return {
      ok: true,
      message: `Opened side-by-side comparison for ${validIds.length} products.`,
    };
  },

  add_to_cart(rawArgs: unknown): VoiceToolResult {
    const parsed = addToCartSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Invalid product ID or quantity." };
    }

    const product = storeAdapter.getProductById(parsed.data.productId);
    if (!product) {
      return { ok: false, message: "Product not found in catalog." };
    }
    if (!product.inStock) {
      return { ok: false, message: `${product.name} is currently out of stock.` };
    }

    const store = useStore.getState();
    store.addToCart(product, parsed.data.quantity);
    store.setCartOpen(true);

    return {
      ok: true,
      message: `Added ${parsed.data.quantity} × ${product.name} to your cart.`,
    };
  },

  remove_from_cart(rawArgs: unknown): VoiceToolResult {
    const parsed = removeFromCartSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Invalid product ID." };
    }

    const product = storeAdapter.getProductById(parsed.data.productId);
    if (!product) {
      return { ok: false, message: "Product not found in catalog." };
    }

    if (!parsed.data.confirmed) {
      return {
        ok: false,
        requiresConfirmation: true,
        message: `Please confirm: would you like me to remove ${product.name} from your cart?`,
      };
    }

    useStore.getState().removeFromCart(product.id);
    return {
      ok: true,
      message: `Removed ${product.name} from your cart.`,
    };
  },

  update_delivery_info(
    rawArgs: unknown,
    navigate?: (path: string) => void
  ): VoiceToolResult {
    const parsed = updateDeliveryInfoSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please provide valid UAE delivery details (e.g., +971 50 123 4567).",
      };
    }

    const { fullName, phone, emirate, address, building } = parsed.data;
    useStore.getState().setDeliveryInfo({
      ...(fullName ? { fullName } : {}),
      ...(phone ? { mobile: phone } : {}),
      ...(emirate ? { emirate } : {}),
      ...(address ? { streetAddress: address } : {}),
      ...(building ? { building } : {}),
    });

    if (navigate) {
      navigate("/checkout");
    }

    return {
      ok: true,
      message: "Updated your delivery details and opened checkout.",
    };
  },

  async place_order(rawArgs: unknown): Promise<VoiceToolResult> {
    const parsed = placeOrderSchema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, message: "Invalid order confirmation payload." };
    }

    const store = useStore.getState();
    if (store.cart.length === 0) {
      return {
        ok: false,
        message: "Your cart is empty. Please add an item before placing an order.",
      };
    }

    const deliveryCheck = deliveryInfoSchema.safeParse(store.deliveryInfo);
    if (!deliveryCheck.success) {
      const missingFields = deliveryCheck.error.issues
        .map((i) => i.path[0])
        .filter((f): f is string => typeof f === "string");
      const uniqueMissing = Array.from(new Set(missingFields)).join(", ");
      return {
        ok: false,
        message: `Please provide valid delivery details before placing the order. Missing or invalid: ${uniqueMissing}.`,
      };
    }

    const subtotal = store.cart.reduce(
      (sum, item) => sum + item.product.priceAed * item.quantity,
      0
    );

    if (!parsed.data.confirmed) {
      return {
        ok: false,
        requiresConfirmation: true,
        message: `Please confirm: place order for ${store.cart.length} item(s) totaling AED ${subtotal} delivered to ${deliveryCheck.data.emirate}?`,
      };
    }

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryInfo: deliveryCheck.data,
          items: store.cart.map(({ product, quantity }) => ({
            productId: product.id,
            quantity,
          })),
        }),
      });

      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        orderId?: string;
        totalAed?: number;
        error?: string;
      } | null;

      if (!res.ok || !body?.ok || !body.orderId) {
        return {
          ok: false,
          message: body?.error || "Unable to place your order right now.",
        };
      }

      store.clearCart();
      return {
        ok: true,
        message: `Order ${body.orderId} confirmed! Total: AED ${body.totalAed ?? subtotal}.`,
      };
    } catch {
      return {
        ok: false,
        message: "Unable to place your order right now. Please try again.",
      };
    }
  },
};
