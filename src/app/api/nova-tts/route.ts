import { NextRequest, NextResponse } from "next/server";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { text?: string };
    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 });
    }

    const upstream = await fetch(`${AGENTSCOPE_URL}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 800) }),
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
