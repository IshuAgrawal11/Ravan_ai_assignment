import crypto from "node:crypto";
import type { NextRequest } from "next/server";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();
const MAX_RATE_LIMIT_ENTRIES = 5_000;

function getSigningSecret(): string | null {
  return process.env.SESSION_TOKEN_SECRET || process.env.VOICE_API_KEY || null;
}

function getClientIp(req: NextRequest): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    // Take the first non-empty hop; for local/dev default to loopback.
    const hop = forwarded.split(",")[0]?.trim();
    if (hop) return hop;
  }
  return "127.0.0.1";
}

export function isRateLimited(
  req: NextRequest,
  bucket: string,
  maxOverride?: number
): boolean {
  const maxRequests =
    maxOverride ?? Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 20);
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
  const now = Date.now();
  const key = `${bucket}:${getClientIp(req)}`;

  // Bound map memory against spoofed-IP flooding
  if (rateLimitMap.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, v] of rateLimitMap) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
    if (rateLimitMap.size > MAX_RATE_LIMIT_ENTRIES) {
      rateLimitMap.clear();
    }
  }

  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (entry.count >= maxRequests) {
    return true;
  }

  entry.count += 1;
  return false;
}

export function isAllowedOrigin(req: NextRequest): boolean {
  const configured = process.env.ALLOWED_ORIGIN ?? "http://localhost:3000";
  let allowedOrigin: string;
  try {
    allowedOrigin = new URL(configured).origin;
  } catch {
    return false;
  }

  const origin = req.headers.get("origin");
  if (origin) {
    return origin === allowedOrigin;
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      // Exact origin comparison prevents prefix bypass (e.g. localhost:3000.evil.com)
      return new URL(referer).origin === allowedOrigin;
    } catch {
      return false;
    }
  }

  return false;
}

export function mintVoiceSessionToken(promptHash: string): {
  clientToken: string;
  expiresAt: number;
  sessionId: string;
} | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const expiresAt = Date.now() + 5 * 60 * 1000;
  const sessionId = `nova_${crypto.randomBytes(12).toString("hex")}`;
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = `${sessionId}.${nonce}.${expiresAt}.${promptHash}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return {
    clientToken: `${sessionId}.${nonce}.${expiresAt}.${signature}`,
    expiresAt,
    sessionId,
  };
}

export function verifyVoiceSessionToken(
  token: string | null,
  promptHash: string
): { ok: true; sessionId: string } | { ok: false } {
  const secret = getSigningSecret();
  if (!secret || !token) return { ok: false };

  const parts = token.split(".");
  if (parts.length !== 4) return { ok: false };

  const [sessionId, nonce, expiresAtStr, sigHex] = parts;
  if (!sessionId || !nonce || !expiresAtStr || !sigHex) return { ok: false };
  if (!/^nova_[a-f0-9]{24}$/.test(sessionId)) return { ok: false };
  if (!/^[a-f0-9]{32}$/.test(nonce)) return { ok: false };
  if (!/^[a-f0-9]{64}$/.test(sigHex)) return { ok: false };

  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return { ok: false };
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${sessionId}.${nonce}.${expiresAtStr}.${promptHash}`)
    .digest("hex");

  const a = Buffer.from(sigHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false };
  }

  return { ok: true, sessionId };
}

export const NOVA_SYSTEM_PROMPT_HASH = crypto
  .createHash("sha256")
  .update("ecity-nova-agentscope-v2")
  .digest("hex")
  .slice(0, 12);
