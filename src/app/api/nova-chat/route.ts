import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbGetProductById } from "@/lib/db";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  verifyVoiceSessionToken,
} from "@/lib/voiceSecurity";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

const chatPayloadSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  cart: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        quantity: z.number().int().positive().max(20),
      })
    )
    .max(30)
    .optional(),
  withAudio: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  if (process.env.ENABLE_LEGACY_AGENTSCOPE !== "true") {
    return NextResponse.json({ error: "Endpoint disabled." }, { status: 410 });
  }
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "nova-chat", 30)) {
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

    const body = await request.json();
    const parsed = chatPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message payload." },
        { status: 400 }
      );
    }

    // Recompute authoritative cart names and prices from SQLite (never trust client prices/names)
    const authoritativeCart: Array<{
      id: string;
      name: string;
      priceAed: number;
      quantity: number;
    }> = [];
    for (const item of parsed.data.cart ?? []) {
      const product = dbGetProductById(item.id);
      if (product) {
        authoritativeCart.push({
          id: product.id,
          name: product.name,
          priceAed: product.priceAed,
          quantity: item.quantity,
        });
      }
    }

    const upstream = await fetch(`${AGENTSCOPE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: parsed.data.message,
        // Always bind session_id to the HMAC-verified token (blocks cross-session hijacking)
        session_id: verified.sessionId,
        cart: authoritativeCart,
        with_audio: parsed.data.withAudio !== false,
      }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          reply:
            "I couldn't reach the Nova agent service right now. Please make sure the AgentScope server is running.",
          actions: [],
          audioBase64: null,
          audioMimeType: null,
        },
        { status: 502 }
      );
    }

    const data = (await upstream.json()) as {
      reply?: string;
      actions?: Array<{ type?: string; args?: Record<string, unknown> }>;
      audioBase64?: string | null;
      audioMimeType?: string | null;
    };

    return NextResponse.json({
      reply: data.reply || "How else can I help you shop at Ecity today?",
      actions: Array.isArray(data.actions) ? data.actions : [],
      audioBase64: data.audioBase64 || null,
      audioMimeType: data.audioMimeType || null,
    });
  } catch {
    return NextResponse.json(
      {
        reply:
          "Nova's agent server isn't running yet. Start it with ./start-dev.sh and try again.",
        actions: [],
        audioBase64: null,
        audioMimeType: null,
      },
      { status: 503 }
    );
  }
}
