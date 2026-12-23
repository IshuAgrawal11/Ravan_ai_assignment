import { NextRequest, NextResponse } from "next/server";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  isValidLiveKitUrl,
  mintVoiceSessionToken,
} from "@/lib/voiceSecurity";

interface RavanCreateCallPayload {
  access_token?: string;
  accessToken?: string;
  room_id?: string;
  roomId?: string;
  session_id?: string;
  sessionId?: string;
  url?: string;
}

interface RavanCreateCallResponse extends RavanCreateCallPayload {
  success?: boolean;
  data?: RavanCreateCallPayload;
}

export async function POST(req: NextRequest) {
  try {
    if (!isAllowedOrigin(req)) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 403 }
      );
    }

    if (isRateLimited(req, "voice-session")) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const minted = mintVoiceSessionToken(NOVA_SYSTEM_PROMPT_HASH);
    if (!minted) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 500 }
      );
    }

    const apiKey = process.env.RAVAN_API_KEY?.trim();
    const agentId = process.env.RAVAN_AGENT_ID?.trim();
    const baseUrl = (
      process.env.RAVAN_API_BASE_URL?.trim() || "https://api.ravan.ai/api/v1"
    ).replace(/\/+$/, "");

    if (!apiKey || !agentId) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 500 }
      );
    }

    const upstream = await fetch(`${baseUrl}/calling/create-call`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey,
      },
      body: JSON.stringify({
        type: "web_call",
        agent_id: agentId,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 502 }
      );
    }

    const raw = (await upstream.json()) as RavanCreateCallResponse;
    const payload = raw.data ?? raw;
    const livekitUrl = payload.url;
    const accessToken = payload.access_token ?? payload.accessToken;
    if (!livekitUrl || !accessToken || !isValidLiveKitUrl(livekitUrl)) {
      return NextResponse.json(
        { error: "Unable to start voice session" },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        clientToken: minted.clientToken,
        expiresAt: minted.expiresAt,
        sessionId: payload.session_id ?? payload.sessionId ?? minted.sessionId,
        livekitUrl,
        accessToken,
        roomId: payload.room_id ?? payload.roomId ?? null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to start voice session" },
      { status: 500 }
    );
  }
}
