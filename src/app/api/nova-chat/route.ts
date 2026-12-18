import { NextRequest, NextResponse } from "next/server";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      message?: string;
      sessionId?: string;
      cart?: Array<{
        id: string;
        name: string;
        priceAed: number;
        quantity: number;
      }>;
      withAudio?: boolean;
    };

    const userMessage = body.message?.trim();
    if (!userMessage) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

    const upstream = await fetch(`${AGENTSCOPE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userMessage,
        session_id: (body.sessionId || "default").slice(0, 64),
        cart: Array.isArray(body.cart) ? body.cart.slice(0, 30) : [],
        with_audio: body.withAudio !== false,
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
