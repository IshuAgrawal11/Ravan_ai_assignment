import { NextRequest, NextResponse } from "next/server";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  mintVoiceSessionToken,
} from "@/lib/voiceSecurity";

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

    return NextResponse.json(
      {
        clientToken: minted.clientToken,
        expiresAt: minted.expiresAt,
        sessionId: minted.sessionId,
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
