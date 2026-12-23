import { z } from "zod";
import {
  CATEGORIES,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  UAE_EMIRATES,
  deliveryInfoSchema,
  type CardDraft,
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
  if (/^(\d)\1+$/.test(digits)) return true;
  return (
    digits.startsWith("0000") ||
    digits.startsWith("12345678") ||
    digits.startsWith("12341234")
  );
}

function isPlaceholderCvv(cvv: string): boolean {
  if (!/^\d{3,4}$/.test(cvv)) return true;
  return cvv === "000" || cvv === "0000" || cvv === "123" || cvv === "1234";
}

function isValidExpiry(expiry: string): boolean {
  const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry.trim());
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  const now = new Date();
  return (
    year > now.getFullYear() ||
    (year === now.getFullYear() && month >= now.getMonth() + 1)
  );
}

const updateCardDraftSchema = z.object({
  nameOnCard: z
    .string()
    .trim()
    .refine((v) => !isPlaceholderCardName(v), "Invalid or placeholder name.")
    .optional(),
  cardNumber: z
    .string()
    .trim()
    .refine(
      (v) => !isPlaceholderCardNumber(v.replace(/[\s-]/g, "")),
      "Invalid or placeholder card number."
    )
    .optional(),
  expiry: z
    .string()
    .trim()
    .refine(isValidExpiry, "Use a valid, non-expired MM/YY date.")
    .optional(),
  cvv: z
    .string()
    .trim()
    .refine((v) => !isPlaceholderCvv(v), "Invalid or placeholder CVV.")
    .optional(),
});

export interface VoiceToolResult {
  ok: boolean;
  message: string;
  requiresConfirmation?: boolean;
  orderId?: string;
  totalAed?: number;
}

export function getCardFieldsStatus(cardDraft: CardDraft) {
  const stripped = cardDraft.cardNumber.replace(/[\s-]/g, "");
  const cardFieldsFilled = {
    hasNameOnCard: !isPlaceholderCardName(cardDraft.nameOnCard),
    hasCardNumber: !isPlaceholderCardNumber(stripped),
    hasExpiry: isValidExpiry(cardDraft.expiry),
    hasCvv: !isPlaceholderCvv(cardDraft.cvv.trim()),
  };
  const missingCardFields: string[] = [];
  if (!cardFieldsFilled.hasNameOnCard) missingCardFields.push("nameOnCard");
  if (!cardFieldsFilled.hasCardNumber) missingCardFields.push("cardNumber");
  if (!cardFieldsFilled.hasExpiry) missingCardFields.push("expiry");
  if (!cardFieldsFilled.hasCvv) missingCardFields.push("cvv");
  return { cardFieldsFilled, missingCardFields };
}

export function getMissingDeliveryFields(): string[] {
  const parsed = deliveryInfoSchema.safeParse(useStore.getState().deliveryInfo);
  if (parsed.success) return [];
  const missing = new Set<string>();
  for (const issue of parsed.error.issues) {
    if (typeof issue.path[0] === "string") missing.add(issue.path[0]);
  }
  return Array.from(missing);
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

  if (!store.paymentMethod) {
    return {
      ok: false,
      message:
        "Please choose a payment method first: Credit/Debit Card, Cash on Delivery, Apple Pay, or Tabby/Tamara.",
    };
  }

  if (store.paymentMethod === "CARD") {
    const { missingCardFields } = getCardFieldsStatus(store.cardDraft);
    if (missingCardFields.length > 0) {
      return {
        ok: false,
        message: `Missing or invalid card fields: ${missingCardFields.join(", ")}.`,
      };
    }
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
        deliveryInfo: parsedDelivery.data,
        paymentMethod: store.paymentMethod,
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

    store.setLastOrderId(body.orderId);
    store.clearCart();
    store.clearCardDraft();

    return {
      ok: true,
      orderId: body.orderId,
      totalAed: body.totalAed ?? subtotal,
      message: `Thank you for shopping with Ecity! Your order ID is ${body.orderId}.`,
    };
  } catch {
    return {
      ok: false,
      message: "Unable to place your order right now. Please try again.",
    };
  }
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
      return {
        ok: false,
        message: "At least 2 valid catalog products are required.",
      };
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
        message:
          "Please provide valid UAE delivery details (e.g., +971 50 123 4567).",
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
      message: "Updated your delivery details.",
    };
  },

  go_to_payment(navigate?: (path: string) => void): VoiceToolResult {
    const missing = getMissingDeliveryFields();
    if (missing.length > 0) {
      return {
        ok: false,
        message: `Missing mandatory delivery fields: ${missing.join(", ")}.`,
      };
    }
    if (navigate) navigate("/payment");
    return { ok: true, message: "Opened the payment page." };
  },

  set_payment_method(rawArgs: unknown): VoiceToolResult {
    const parsed = setPaymentMethodSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Invalid payment method." };
    }
    useStore.getState().setPaymentMethod(parsed.data.method);
    return {
      ok: true,
      message: `Selected ${PAYMENT_METHOD_LABELS[parsed.data.method]}.`,
    };
  },

  update_card_draft(rawArgs: unknown): VoiceToolResult {
    const parsed = updateCardDraftSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, message: "Rejected invalid or placeholder card details." };
    }
    const { nameOnCard, cardNumber, expiry, cvv } = parsed.data;
    const partial: Partial<CardDraft> = {};
    if (nameOnCard !== undefined) partial.nameOnCard = nameOnCard;
    if (cardNumber !== undefined) partial.cardNumber = cardNumber.replace(/[\s-]/g, "");
    if (expiry !== undefined) partial.expiry = expiry;
    if (cvv !== undefined) partial.cvv = cvv;
    if (Object.keys(partial).length === 0) {
      return { ok: false, message: "No card fields provided." };
    }
    const store = useStore.getState();
    store.setPaymentMethod("CARD");
    store.updateCardDraft(partial);
    const { missingCardFields } = getCardFieldsStatus(useStore.getState().cardDraft);
    return {
      ok: true,
      message:
        missingCardFields.length === 0
          ? "All card fields saved securely in memory."
          : `Still missing card fields: ${missingCardFields.join(", ")}.`,
    };
  },

  async place_order(navigate?: (path: string) => void): Promise<VoiceToolResult> {
    const result = await submitOrderFromStore();
    if (result.ok && navigate) {
      navigate("/payment");
    }
    return result;
  },
};
