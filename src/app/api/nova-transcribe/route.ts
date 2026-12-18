import { NextRequest, NextResponse } from "next/server";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json(
        { error: "Audio recording is required." },
        { status: 400 }
      );
    }

    const outbound = new FormData();
    outbound.append("audio", audio, "utterance.webm");
    outbound.append("mime_type", audio.type || "audio/webm");

    const upstream = await fetch(`${AGENTSCOPE_URL}/api/transcribe`, {
      method: "POST",
      body: outbound,
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Unable to transcribe audio." },
        { status: 502 }
      );
    }

    const data = (await upstream.json()) as { text?: string };
    return NextResponse.json({ text: (data.text || "").trim() });
  } catch {
    return NextResponse.json(
      { error: "Unable to transcribe audio." },
      { status: 503 }
    );
  }
}
