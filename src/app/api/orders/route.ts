import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbCreateOrder, dbGetProductById } from "@/lib/db";
import { isAllowedOrigin, isRateLimited } from "@/lib/voiceSecurity";
import { PAYMENT_METHODS, deliveryInfoSchema } from "@/types/product";

const orderPayloadSchema = z
  .object({
    deliveryInfo: deliveryInfoSchema,
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    cardLast4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, "Invalid card suffix.")
      .optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          quantity: z.number().int().positive().max(20),
        })
      )
      .min(1)
      .max(30),
  })
  .superRefine((data, ctx) => {
    const effectiveMethod = data.paymentMethod ?? data.deliveryInfo.paymentMethod ?? "COD";
    if (effectiveMethod === "CARD" && !data.cardLast4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cardLast4"],
        message: "Card last 4 digits are required for card payments.",
      });
    }
    const perProductQty = new Map<string, number>();
    for (const item of data.items) {
      const next = (perProductQty.get(item.productId) ?? 0) + item.quantity;
      if (next > 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["items"],
          message: "Maximum quantity per product is 20.",
        });
        break;
      }
      perProductQty.set(item.productId, next);
    }
  });

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "orders", 10)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const FORBIDDEN_RAW_CARD_KEYS = [
      "cardNumber",
      "card_number",
      "cvv",
      "cvc",
      "expiry",
      "nameOnCard",
      "name_on_card",
    ];
    if (
      body &&
      typeof body === "object" &&
      FORBIDDEN_RAW_CARD_KEYS.some((key) =>
        Object.prototype.hasOwnProperty.call(body, key)
      )
    ) {
      return NextResponse.json(
        { error: "Raw card details must never be sent to the server." },
        { status: 400 }
      );
    }

    const parsed = orderPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order details." },
        { status: 400 }
      );
    }

    const validatedItems: Array<{
      id: string;
      name: string;
      quantity: number;
      priceAed: number;
    }> = [];
    let totalAed = 0;

    for (const item of parsed.data.items) {
      const product = dbGetProductById(item.productId);
      if (!product) {
        return NextResponse.json(
          { error: "Order contains an unknown product." },
          { status: 400 }
        );
      }
      if (!product.inStock) {
        return NextResponse.json(
          { error: "Order contains an out-of-stock product." },
          { status: 409 }
        );
      }
      validatedItems.push({
        id: product.id,
        name: product.name,
        quantity: item.quantity,
        priceAed: product.priceAed,
      });
      totalAed += product.priceAed * item.quantity;
    }

    const orderId = `EC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const paymentMethod =
      parsed.data.paymentMethod ?? parsed.data.deliveryInfo.paymentMethod ?? "COD";
    const cardLast4 =
      paymentMethod === "CARD" ? parsed.data.cardLast4 ?? null : null;

    dbCreateOrder({
      id: orderId,
      fullName: parsed.data.deliveryInfo.fullName,
      mobile: parsed.data.deliveryInfo.mobile,
      emirate: parsed.data.deliveryInfo.emirate,
      streetAddress: parsed.data.deliveryInfo.streetAddress,
      building: parsed.data.deliveryInfo.building,
      paymentMethod,
      cardLast4,
      items: validatedItems,
      totalAed,
    });

    return NextResponse.json(
      { ok: true, orderId, totalAed, paymentMethod, cardLast4 },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save order." },
      { status: 500 }
    );
  }
}
