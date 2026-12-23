import { NextRequest, NextResponse } from "next/server";
import {
  NOVA_SYSTEM_PROMPT_HASH,
  isAllowedOrigin,
  isRateLimited,
  verifyVoiceSessionToken,
} from "@/lib/voiceSecurity";

import { getAgentscopeHeaders, getAgentscopeUrl } from "@/lib/agentscopeProxy";

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (isRateLimited(request, "nova-reset", 10)) {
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

    await fetch(`${getAgentscopeUrl()}/api/session/reset`, {
      method: "POST",
      headers: getAgentscopeHeaders({ json: true }),
      body: JSON.stringify({
        // Always reset ONLY the caller's own verified session
        session_id: verified.sessionId,
      }),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
