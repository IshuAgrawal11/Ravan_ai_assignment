# Ecity UAE — AI Voice Shopping Demo (Nova × Ravan.ai)

Portable e-commerce storefront clone inspired by [Ecity UAE](https://ecityuae.ae/) with **Nova**, a real-time AI voice shopping assistant powered by [**Ravan.ai (Agni)**](https://docs.ravan.ai/) (`web_call` + LiveKit via `livekit-client`), Next.js (App Router), TypeScript, Tailwind CSS, Zustand, and Zod.

## Architecture

- **`scripts/setup-ravan.mjs`** — One-time API setup script (no dashboard required). Uses `RAVAN_API_KEY` (`X-Api-Key`) to list agents, create the **Nova** Ecity UAE shopping agent, register its 6 client tools with strict JSON Schemas matching `src/lib/voiceTools.ts`, and print `RAVAN_AGENT_ID`.
- **`src/app/api/voice-session`** — Server-side route enforcing `isAllowedOrigin`, `isRateLimited`, and `mintVoiceSessionToken`, then calling `POST ${RAVAN_API_BASE_URL}/calling/create-call` (`type: "web_call"`) to return ephemeral LiveKit credentials (`livekitUrl`, `accessToken`, `roomId`, `sessionId`, `clientToken`, `expiresAt`).
- **`src/components/VoiceAgentWidget.tsx`** — LiveKit room client with glowing orb, live captions, mute/unmute, quick stop, reset, auto-playing remote audio, and Zod-validated tool execution (`search_products`, `compare_products`, `add_to_cart`, `remove_from_cart`, `update_delivery_info`, `go_to_checkout`).
- **`src/app/api/products` & `src/app/api/orders`** — SQLite-backed catalog search and Zod-validated order persistence APIs (`src/lib/db.ts`).

## Quick Start

```bash
cd ecity-voice-demo
cp .env.example .env.local
# 1. Add RAVAN_API_KEY and SESSION_TOKEN_SECRET to .env.local
# 2. Create the Nova agent and register tools via Ravan.ai REST API:
node scripts/setup-ravan.mjs
# 3. Copy the printed RAVAN_AGENT_ID into .env.local
# 4. Run the storefront:
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), click **Ask Nova**, and allow microphone access.

### Run with Docker Compose

```bash
cp .env.example .env.local   # add RAVAN_API_KEY, RAVAN_AGENT_ID, SESSION_TOKEN_SECRET
docker compose up --build
```

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `RAVAN_API_BASE_URL` | Ravan.ai REST API base URL (server-side only) | `https://api.ravan.ai/api/v1` |
| `RAVAN_API_KEY` | Server-side Ravan.ai API key (never prefix with `NEXT_PUBLIC_`) | *Required* |
| `RAVAN_AGENT_ID` | Agent ID created by `scripts/setup-ravan.mjs` | *Required* |
| `SESSION_TOKEN_SECRET` | Secret for signing ephemeral client tokens | *Required* |
| `ALLOWED_ORIGIN` | Allowed `Origin`/`Referer` for `/api/voice-session` | `http://localhost:3000` |
| `RATE_LIMIT_MAX_REQUESTS` | Max `/api/voice-session` requests per IP per window | `20` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in milliseconds | `60000` |
