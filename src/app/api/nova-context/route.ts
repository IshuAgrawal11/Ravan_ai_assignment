import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  verifyVoiceSessionToken,
} from "@/lib/voiceSecurity";

import { getAgentscopeHeaders, getAgentscopeUrl } from "@/lib/agentscopeProxy";

const contextSyncSchema = z.object({
  uiContext: z.object({
    currentPath: z.string().trim().max(200).optional(),
    selectedProductId: z.string().trim().max(100).nullable().optional(),
    isCompareOpen: z.boolean().optional(),
    comparisonIds: z.array(z.string().trim().max(100)).max(5).optional(),
    isCartOpen: z.boolean().optional(),
    cartCount: z.number().int().min(0).max(500).optional(),
    selectedCategory: z.string().trim().max(50).optional(),
    searchQuery: z.string().trim().max(100).optional(),
    filledDeliveryFields: z.array(z.string().trim().max(50)).max(10).optional(),
    missingDeliveryFields: z.array(z.string().trim().max(50)).max(10).optional(),
    deliveryInfo: z
      .object({
        fullName: z.string().trim().max(100).optional(),
        mobile: z.string().trim().max(40).optional(),
        emirate: z.string().trim().max(50).optional(),
        streetAddress: z.string().trim().max(200).optional(),
        building: z.string().trim().max(100).optional(),
      })
      .optional(),
    paymentMethod: z.enum(["CARD", "COD", "APPLE_PAY", "TABBY"]).nullable().optional(),
    paymentMethodSelected: z.boolean().optional(),
    cardFieldsFilled: z
      .object({
        hasNameOnCard: z.boolean(),
        hasCardNumber: z.boolean(),
        hasExpiry: z.boolean(),
        hasCvv: z.boolean(),
      })
      .optional(),
  }),
});

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "nova-context", 60)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const token = request.headers.get("x-voice-token");
    const verified = verifyVoiceSessionToken(token, NOVA_SYSTEM_PROMPT_HASH);
    if (!verified.ok) {
      return NextResponse.json(
        { error: "Invalid or expired voice session." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }

    const parsed = contextSyncSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid context." }, { status: 400 });
    }

    await fetch(`${getAgentscopeUrl()}/api/session/context`, {
      method: "POST",
      headers: getAgentscopeHeaders({ json: true }),
      body: JSON.stringify({
        session_id: verified.sessionId,
        ui_context: parsed.data.uiContext,
      }),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
