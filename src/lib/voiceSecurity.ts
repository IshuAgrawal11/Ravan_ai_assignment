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
  // Only trust proxy headers when explicitly behind a trusted reverse proxy
  if (process.env.TRUST_PROXY_HEADERS === "true") {
    const realIp = req.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) {
      const hop = forwarded.split(",")[0]?.trim();
      if (hop) return hop;
    }
  }
  return "direct";
}

export function isRateLimited(
  req: NextRequest,
  bucket: string,
  maxOverride?: number
): boolean {
  const rawMax =
    maxOverride ?? Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 20);
  const rawWindow = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
  // Fail-safe positive finite defaults so misconfigured env vars can never disable throttling
  const maxRequests =
    Number.isFinite(rawMax) && rawMax > 0 ? Math.floor(rawMax) : 20;
  const windowMs =
    Number.isFinite(rawWindow) && rawWindow >= 1_000
      ? Math.floor(rawWindow)
      : 60_000;
  const now = Date.now();
  const key = `${bucket}:${getClientIp(req)}`;

  // Bound map memory by pruning expired entries then evicting oldest
  if (rateLimitMap.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, v] of rateLimitMap) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
    while (rateLimitMap.size > MAX_RATE_LIMIT_ENTRIES) {
      const oldestKey = rateLimitMap.keys().next().value;
      if (!oldestKey) break;
      rateLimitMap.delete(oldestKey);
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
  const configured =
    process.env.ALLOWED_ORIGIN ??
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");

  if (!configured.trim()) {
    return false;
  }

  const allowedOrigins = new Set<string>();
  for (const part of configured.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      allowedOrigins.add(new URL(trimmed).origin);
    } catch {
      return false;
    }
  }

  if (allowedOrigins.size === 0) {
    return false;
  }

  const origin = req.headers.get("origin");
  if (origin) {
    return allowedOrigins.has(origin);
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      // Exact origin comparison prevents prefix bypass (e.g. localhost:3000.evil.com)
      return allowedOrigins.has(new URL(referer).origin);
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

export function isValidLiveKitUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "wss:") return false;
    if (parsed.username || parsed.password) return false;
    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const NOVA_SYSTEM_PROMPT_HASH = crypto
  .createHash("sha256")
  .update("ecity-nova-agentscope-v2")
  .digest("hex")
  .slice(0, 12);
