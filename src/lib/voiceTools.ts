import { z } from "zod";
import {
  CATEGORIES,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  UAE_EMIRATES,
  deliveryInfoSchema,
  type CardDraft,
  type Product,
} from "@/types/product";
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

const setPaymentMethodSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
});

const PLACEHOLDER_NAMES = new Set([
  "john doe",
  "jane doe",
  "card holder",
  "cardholder",
  "name on card",
  "your name",
  "test user",
  "test",
  "example",
  "demo",
  "n/a",
  "na",
  "none",
]);

function isPlaceholderCardName(name: string): boolean {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  return normalized.length < 2 || PLACEHOLDER_NAMES.has(normalized);
}

function isPlaceholderCardNumber(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return true;
  // Reject all-same digits (e.g. 0000..., 1111..., 4444...)
  if (/^(\d)\1+$/.test(digits)) return true;
  // Reject obvious dummy/sequential prefixes
  if (
    digits.startsWith("0000") ||
    digits.startsWith("12345678") ||
    digits.startsWith("12341234") ||
    digits === "1234567890123456"
  ) {
    return true;
  }
  return false;
}

function isPlaceholderCvv(cvv: string): boolean {
  if (!/^\d{3,4}$/.test(cvv)) return true;
  return cvv === "000" || cvv === "0000" || cvv === "123" || cvv === "1234";
}

function isValidExpiryNotPast(expiry: string): boolean {
  const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry.trim());
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

const updateCardDraftSchema = z.object({
  nameOnCard: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .refine(
      (val) => !isPlaceholderCardName(val),
      "Provide the real name on the card, not a placeholder."
    )
    .optional(),
  cardNumber: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/[\s-]/g, "");
        return !isPlaceholderCardNumber(digits);
      },
      "Provide a valid 13 to 19 digit card number (no placeholder values)."
    )
    .optional(),
  expiry: z
    .string()
    .trim()
    .refine(isValidExpiryNotPast, "Use a valid, non-expired MM/YY date")
    .optional(),
  cvv: z
    .string()
    .trim()
    .refine(
      (val) => !isPlaceholderCvv(val),
      "Provide a valid 3 or 4 digit CVV (no placeholder values)."
    )
    .optional(),
});

const placeOrderSchema = z.object({
  confirmed: z.boolean().optional(),
});

export interface VoiceToolResult {
  ok: boolean;
  message: string;
  requiresConfirmation?: boolean;
  orderId?: string;
  totalAed?: number;
  data?: Record<string, unknown>;
}

const DELIVERY_REQUIRED_FIELDS = [
  "fullName",
  "mobile",
  "emirate",
  "streetAddress",
  "building",
] as const;

export function getMissingDeliveryFields(): string[] {
  const { deliveryInfo } = useStore.getState();
  const parsed = deliveryInfoSchema.safeParse(deliveryInfo);
  if (parsed.success) return [];
  const missing = new Set<string>();
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (
      typeof field === "string" &&
      (DELIVERY_REQUIRED_FIELDS as readonly string[]).includes(field)
    ) {
      missing.add(field);
    }
  }
  return Array.from(missing);
}

export function getCardFieldsStatus(cardDraft: CardDraft) {
  const stripped = cardDraft.cardNumber.replace(/[\s-]/g, "");
  const cardFieldsFilled = {
    hasNameOnCard: !isPlaceholderCardName(cardDraft.nameOnCard),
    hasCardNumber: !isPlaceholderCardNumber(stripped),
    hasExpiry: isValidExpiryNotPast(cardDraft.expiry),
    hasCvv: !isPlaceholderCvv(cardDraft.cvv.trim()),
  };
  const missingCardFields: string[] = [];
  if (!cardFieldsFilled.hasNameOnCard) missingCardFields.push("nameOnCard");
  if (!cardFieldsFilled.hasCardNumber) missingCardFields.push("cardNumber");
  if (!cardFieldsFilled.hasExpiry) missingCardFields.push("expiry");
  if (!cardFieldsFilled.hasCvv) missingCardFields.push("cvv");

  return { cardFieldsFilled, missingCardFields };
}

export function getCardLast4(cardDraft: CardDraft): string | undefined {
  const digitsOnly = cardDraft.cardNumber.replace(/\D/g, "");
  return digitsOnly.length >= 4 ? digitsOnly.slice(-4) : undefined;
}

export function getCrossSellSuggestions(product: Product): Product[] {
  const inCartIds = new Set(useStore.getState().cart.map((c) => c.product.id));
  const preferredIdsByCategory: Record<Product["category"], string[]> = {
    Laptops: ["sony-wh-1000xm5", "airpods-pro-2-usbc", "ipad-pro-13-m4"],
    Smartphones: ["airpods-pro-2-usbc", "apple-watch-ultra-2", "sony-wh-1000xm5"],
    "Smart TVs": ["sony-wh-1000xm5", "bose-qc-ultra-earbuds", "airpods-pro-2-usbc"],
    Audio: ["apple-watch-ultra-2", "ipad-pro-13-m4", "macbook-pro-14-m4"],
    Smartwatches: ["airpods-pro-2-usbc", "iphone-16-pro-256", "sony-wh-1000xm5"],
    Tablets: ["airpods-pro-2-usbc", "sony-wh-1000xm5", "apple-watch-ultra-2"],
  };

  const candidates = preferredIdsByCategory[product.category] ?? [];
  const results: Product[] = [];
  for (const id of candidates) {
    if (inCartIds.has(id) || id === product.id) continue;
    const found = storeAdapter.getProductById(id);
    if (found && found.inStock) results.push(found);
    if (results.length >= 2) break;
  }

  // Fallback to any other in-stock item from a different category
  if (results.length < 2) {
    for (const p of storeAdapter.getAllProducts()) {
      if (
        p.inStock &&
        p.id !== product.id &&
        !inCartIds.has(p.id) &&
        p.category !== product.category &&
        !results.some((r) => r.id === p.id)
      ) {
        results.push(p);
        if (results.length >= 2) break;
      }
    }
  }
  return results;
}

/**
 * Shared order submission helper used by both `/payment` manual button
 * and Nova's `place_order` tool. NEVER sends raw card number or CVV.
 */
export async function submitOrderFromStore(): Promise<VoiceToolResult> {
  const store = useStore.getState();
  if (store.cart.length === 0) {
    return {
      ok: false,
      message: "Your cart is empty. Please add an item before placing an order.",
    };
  }

  const parsedDelivery = deliveryInfoSchema.safeParse(store.deliveryInfo);
  if (!parsedDelivery.success) {
    const missing = getMissingDeliveryFields();
    return {
      ok: false,
      message: `Missing or invalid delivery fields: ${missing.join(", ")}.`,
    };
  }

  const paymentMethod = store.paymentMethod;
  let cardLast4: string | undefined;
  if (paymentMethod === "CARD") {
    const { missingCardFields } = getCardFieldsStatus(store.cardDraft);
    if (missingCardFields.length > 0) {
      return {
        ok: false,
        message: `Missing or invalid card fields: ${missingCardFields.join(", ")}.`,
      };
    }
    cardLast4 = getCardLast4(store.cardDraft);
  }

  const subtotal = store.cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deliveryInfo: { ...parsedDelivery.data, paymentMethod },
        paymentMethod,
        ...(cardLast4 ? { cardLast4 } : {}),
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

    const finalTotal = body.totalAed ?? subtotal;
    store.setLastOrder(body.orderId, finalTotal);
    store.clearCart();
    store.resetCardDraft();

    return {
      ok: true,
      orderId: body.orderId,
      totalAed: finalTotal,
      message: `Thank you for shopping with Ecity! Your order ID is ${body.orderId}.`,
    };
  } catch {
    return {
      ok: false,
      message: "Unable to place your order right now. Please try again.",
    };
  }
}

export function buildCompactUiStateSnapshot(currentPath: string) {
  const state = useStore.getState();
  const totalAed = state.cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );
  const missingDeliveryFields = getMissingDeliveryFields();
  const { cardFieldsFilled, missingCardFields } = getCardFieldsStatus(
    state.cardDraft
  );
  const readyToConfirm =
    state.cart.length > 0 &&
    missingDeliveryFields.length === 0 &&
    state.paymentMethodSelected &&
    (state.paymentMethod !== "CARD" || missingCardFields.length === 0);

  return {
    currentPath,
    cartCount: state.cart.reduce((sum, i) => sum + i.quantity, 0),
    cartItems: state.cart.map((i) => ({
      id: i.product.id,
      name: i.product.name,
      quantity: i.quantity,
      priceAed: i.product.priceAed,
    })),
    totalAed,
    deliveryInfo: {
      fullName: state.deliveryInfo.fullName,
      mobile: state.deliveryInfo.mobile,
      emirate: state.deliveryInfo.emirate,
      streetAddress: state.deliveryInfo.streetAddress,
      building: state.deliveryInfo.building,
    },
    missingDeliveryFields,
    paymentMethod: state.paymentMethodSelected ? state.paymentMethod : null,
    paymentMethodSelected: state.paymentMethodSelected,
    cardFieldsFilled,
    missingCardFields:
      state.paymentMethodSelected && state.paymentMethod === "CARD"
        ? missingCardFields
        : [],
    readyToConfirm,
  };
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

    const summary = results
      .slice(0, 5)
      .map(
        (p) =>
          `${p.name} (id=${p.id}, AED ${p.priceAed}, ${p.inStock ? "in stock" : "out of stock"})`
      )
      .join("; ");

    return {
      ok: true,
      message:
        results.length === 0
          ? "No products matched those filters."
          : `Found ${results.length} matching product(s): ${summary}`,
    };
  },

  compare_products(rawArgs: unknown): VoiceToolResult {
    const parsed = compareProductsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Please provide 2 to 3 valid product IDs." };
    }

    const validProducts = parsed.data.productIds
      .map((id) => storeAdapter.getProductById(id))
      .filter((p): p is Product => Boolean(p));

    if (validProducts.length < 2) {
      return { ok: false, message: "At least 2 valid catalog products are required." };
    }

    const store = useStore.getState();
    store.setComparisonIds(validProducts.map((p) => p.id));
    store.setCompareOpen(true);

    const summary = validProducts
      .map(
        (p) =>
          `${p.name}: AED ${p.priceAed}, ${p.specs.ram}, ${p.specs.storage}, ${p.specs.display}, ${p.specs.battery}`
      )
      .join(" vs ");

    return {
      ok: true,
      message: `Opened side-by-side comparison: ${summary}`,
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

    // Stay on current page — NEVER navigate to /checkout here!
    const suggestions = getCrossSellSuggestions(product);
    const suggestionText =
      suggestions.length > 0
        ? ` MANDATORY CROSS-SELL FIRST (do NOT call go_to_checkout or ask about checkout yet): recommend ${suggestions
            .map((s) => `${s.name} (AED ${s.priceAed})`)
            .join(" or ")} in the shopper's current language (English or Hindi/Hinglish), THEN ask "Would you like to add anything else, or shall we head to checkout?"`
        : ` Ask: "Would you like to add anything else, or shall we head to checkout?" (in the shopper's current language).`;

    return {
      ok: true,
      message: `Added ${parsed.data.quantity} × ${product.name} to the cart and opened the cart drawer. STAY on the current page.${suggestionText}`,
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
        message: `CONFIRMATION_REQUIRED: Please confirm removing ${product.name} from your cart.`,
      };
    }

    useStore.getState().removeFromCart(product.id);
    return {
      ok: true,
      message: `Removed ${product.name} from your cart.`,
    };
  },

  get_checkout_status(currentPath?: string): VoiceToolResult {
    const snapshot = buildCompactUiStateSnapshot(
      currentPath ??
        (typeof window !== "undefined" ? window.location.pathname : "/")
    );
    return {
      ok: true,
      message: JSON.stringify(snapshot),
      data: snapshot,
    };
  },

  update_delivery_info(rawArgs: unknown): VoiceToolResult {
    const parsed = updateDeliveryInfoSchema.safeParse(rawArgs);
    if (!parsed.success) {
      const missing = getMissingDeliveryFields();
      return {
        ok: false,
        message: `Invalid UAE delivery field format. Use +971 5X XXX XXXX for phone. Missing/invalid fields: ${missing.join(", ")}.`,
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

    const missingDeliveryFields = getMissingDeliveryFields();
    if (missingDeliveryFields.length > 0) {
      return {
        ok: true,
        message: `Saved delivery details. Still missing mandatory fields: ${missingDeliveryFields.join(", ")}. Ask specifically for these before proceeding to payment.`,
        data: { missingDeliveryFields },
      };
    }

    return {
      ok: true,
      message:
        "All 5 mandatory delivery fields are valid and saved. You may now call go_to_payment.",
      data: { missingDeliveryFields: [] },
    };
  },

  go_to_payment(navigate?: (path: string) => void): VoiceToolResult {
    const missing = getMissingDeliveryFields();
    if (missing.length > 0) {
      return {
        ok: false,
        message: `Cannot go to payment yet. Missing or invalid mandatory delivery fields: ${missing.join(", ")}. Contact number (+971) and full address are required.`,
        data: { missingDeliveryFields: missing },
      };
    }

    if (navigate) {
      navigate("/payment");
    }

    return {
      ok: true,
      message:
        "Opened the payment page. Payment method is NOT selected yet — do NOT assume Cash on Delivery. Explicitly ask the shopper which payment method they want: Credit/Debit Card, Cash on Delivery, Apple Pay, or Tabby/Tamara.",
    };
  },

  set_payment_method(rawArgs: unknown): VoiceToolResult {
    const parsed = setPaymentMethodSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Invalid payment method. Choose COD, CARD, APPLE_PAY, or TABBY.",
      };
    }

    useStore.getState().setPaymentMethod(parsed.data.method);
    const label = PAYMENT_METHOD_LABELS[parsed.data.method];

    if (parsed.data.method === "CARD") {
      const { missingCardFields } = getCardFieldsStatus(
        useStore.getState().cardDraft
      );
      if (missingCardFields.length > 0) {
        return {
          ok: true,
          message: `Selected ${label}. Ask for missing card fields: ${missingCardFields.join(", ")} (or let them type directly into the masked form).`,
          data: { missingCardFields },
        };
      }
    }

    return {
      ok: true,
      message: `Selected ${label}. All required payment details are ready — read the order summary and call place_order(confirmed=false) to confirm.`,
    };
  },

  update_card_draft(rawArgs: unknown): VoiceToolResult {
    const parsed = updateCardDraftSchema.safeParse(rawArgs);
    if (!parsed.success) {
      const { cardFieldsFilled, missingCardFields } = getCardFieldsStatus(
        useStore.getState().cardDraft
      );
      return {
        ok: false,
        message: `Rejected invalid or placeholder card details. Ask the shopper for real values only. Still missing: ${missingCardFields.join(", ")}.`,
        data: { cardFieldsFilled, missingCardFields },
      };
    }

    const { nameOnCard, cardNumber, expiry, cvv } = parsed.data;
    const partial: Partial<CardDraft> = {};
    if (nameOnCard !== undefined) partial.nameOnCard = nameOnCard;
    if (cardNumber !== undefined) partial.cardNumber = cardNumber.replace(/[\s-]/g, "");
    if (expiry !== undefined) partial.expiry = expiry;
    if (cvv !== undefined) partial.cvv = cvv;

    if (Object.keys(partial).length === 0) {
      const { cardFieldsFilled, missingCardFields } = getCardFieldsStatus(
        useStore.getState().cardDraft
      );
      return {
        ok: false,
        message: `No card fields provided. Ask the shopper for missing fields: ${missingCardFields.join(", ")}.`,
        data: { cardFieldsFilled, missingCardFields },
      };
    }

    const store = useStore.getState();
    store.setPaymentMethod("CARD");
    store.setCardDraft(partial);

    // SECURITY: NEVER echo raw card digits or CVV back to the LLM — booleans only!
    const { cardFieldsFilled, missingCardFields } = getCardFieldsStatus(
      useStore.getState().cardDraft
    );
    return {
      ok: true,
      message:
        missingCardFields.length === 0
          ? "All card fields are filled securely in the browser. Read the order summary and ask for verbal confirmation before calling place_order(confirmed=true)."
          : `Card draft updated securely. Ask the shopper ONLY for still-missing fields: ${missingCardFields.join(", ")}.`,
      data: { cardFieldsFilled, missingCardFields },
    };
  },

  async place_order(
    rawArgs: unknown,
    navigate?: (path: string) => void
  ): Promise<VoiceToolResult> {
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

    const missingDelivery = getMissingDeliveryFields();
    if (missingDelivery.length > 0) {
      return {
        ok: false,
        message: `Cannot place order yet. Missing delivery fields: ${missingDelivery.join(", ")}.`,
      };
    }

    if (!store.paymentMethodSelected) {
      return {
        ok: false,
        message:
          "PAYMENT_METHOD_REQUIRED: Payment method has not been chosen yet. Ask the shopper explicitly: Credit/Debit Card, Cash on Delivery, Apple Pay, or Tabby/Tamara. Do NOT assume Cash on Delivery.",
      };
    }

    if (store.paymentMethod === "CARD") {
      const { missingCardFields } = getCardFieldsStatus(store.cardDraft);
      if (missingCardFields.length > 0) {
        return {
          ok: false,
          message: `Cannot place order yet. Missing card fields: ${missingCardFields.join(", ")}.`,
        };
      }
    }

    const subtotal = store.cart.reduce(
      (sum, item) => sum + item.product.priceAed * item.quantity,
      0
    );
    const itemCount = store.cart.reduce((sum, i) => sum + i.quantity, 0);
    const methodLabel = PAYMENT_METHOD_LABELS[store.paymentMethod];

    if (!parsed.data.confirmed) {
      return {
        ok: false,
        requiresConfirmation: true,
        message: `CONFIRMATION_REQUIRED: Summary — ${itemCount} item(s), AED ${subtotal}, delivered to ${store.deliveryInfo.emirate}, paying via ${methodLabel}. Ask: "Would you like me to confirm and place your order now?"`,
      };
    }

    const result = await submitOrderFromStore();
    if (result.ok && navigate) {
      navigate("/payment");
    }
    return result;
  },
};
