import { NextRequest, NextResponse } from "next/server";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  verifyVoiceSessionToken,
} from "@/lib/voiceSecurity";

import { getAgentscopeHeaders, getAgentscopeUrl } from "@/lib/agentscopeProxy";
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB cap enforced before forwarding

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "nova-transcribe", 20)) {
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

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_AUDIO_BYTES + 64 * 1024) {
      return NextResponse.json(
        { error: "Audio recording exceeds 10 MB limit." },
        { status: 413 }
      );
    }

    const formData = await request.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json(
        { error: "Audio recording is required." },
        { status: 400 }
      );
    }
    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio recording exceeds 10 MB limit." },
        { status: 413 }
      );
    }
    if (audio.type && !audio.type.startsWith("audio/")) {
      return NextResponse.json(
        { error: "Invalid audio MIME type." },
        { status: 400 }
      );
    }

    const outbound = new FormData();
    outbound.append("audio", audio, "utterance.webm");
    outbound.append("mime_type", audio.type || "audio/webm");

    const upstream = await fetch(`${getAgentscopeUrl()}/api/transcribe`, {
      method: "POST",
      headers: getAgentscopeHeaders({ json: false }),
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
