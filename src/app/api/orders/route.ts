import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbCreateOrder, dbGetProductById } from "@/lib/db";
import { isAllowedOrigin, isRateLimited } from "@/lib/voiceSecurity";
import { deliveryInfoSchema } from "@/types/product";

const orderPayloadSchema = z.object({
  deliveryInfo: deliveryInfoSchema,
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive().max(20),
      })
    )
    .min(1)
    .max(30),
});

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "orders", 10)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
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
      validatedItems.push({
        id: product.id,
        name: product.name,
        quantity: item.quantity,
        priceAed: product.priceAed,
      });
      totalAed += product.priceAed * item.quantity;
    }

    const orderId = `EC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    dbCreateOrder({
      id: orderId,
      fullName: parsed.data.deliveryInfo.fullName,
      mobile: parsed.data.deliveryInfo.mobile,
      emirate: parsed.data.deliveryInfo.emirate,
      streetAddress: parsed.data.deliveryInfo.streetAddress,
      building: parsed.data.deliveryInfo.building,
      items: validatedItems,
      totalAed,
    });

    return NextResponse.json({ ok: true, orderId, totalAed }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to save order." },
      { status: 500 }
    );
  }
}
