import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  verifyVoiceSessionToken,
} from "@/lib/voiceSecurity";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

const ttsPayloadSchema = z.object({
  text: z.string().trim().min(1).max(800),
});

export async function POST(request: NextRequest) {
  if (process.env.ENABLE_LEGACY_AGENTSCOPE !== "true") {
    return NextResponse.json({ error: "Endpoint disabled." }, { status: 410 });
  }
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "nova-tts", 30)) {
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
    const parsed = ttsPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 });
    }

    const upstream = await fetch(`${AGENTSCOPE_URL}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: parsed.data.text }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Unable to synthesize speech." },
        { status: 502 }
      );
    }

    const data = (await upstream.json()) as {
      audioBase64?: string;
      audioMimeType?: string;
    };

    return NextResponse.json({
      audioBase64: data.audioBase64 || null,
      audioMimeType: data.audioMimeType || "audio/wav",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to synthesize speech." },
      { status: 503 }
    );
  }
}
