import { NextRequest, NextResponse } from "next/server";

const AGENTSCOPE_URL = process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      sessionId?: string;
    };
    await fetch(`${AGENTSCOPE_URL}/api/session/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: (body.sessionId || "default").slice(0, 64),
      }),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
