# Ecity UAE — AI Voice Shopping Demo (Nova × AgentScope)

Portable e-commerce storefront clone inspired by [Ecity UAE](https://ecityuae.ae/) with **Nova**, an Alexa-style real-time AI voice shopping assistant built with [**AgentScope**](https://github.com/agentscope-ai/agentscope) (`Agent`, `Toolkit`, `FunctionTool`, `GeminiChatModel`, `GeminiTTSModel`), Next.js (App Router), TypeScript, Tailwind CSS, Zustand, and Zod.

## Architecture

- **`agentscope_agent/`** — Authentic AgentScope 2.x FastAPI service:
  - `agent.py` — `Agent` (`ReActConfig`) with `GeminiChatModel` (`gemini-3.5-flash-lite`) + persistent session memory + neural Alexa-style speech via `GeminiTTSModel` (`gemini-3.8-flash-lite-tts`, voice `Kore`).
  - `tools.py` — AgentScope `FunctionTool`s (`search_products`, `get_product_details`, `compare_products`, `add_to_cart`, `remove_from_cart` with confirmation, `get_cart_summary`, `update_delivery_info`, `go_to_checkout`).
  - `catalog.py` — Shared SQLite adapter (`data/ecity.db`), auto-seeded from `data/products.json`.
  - `server.py` — `/health`, `/api/chat`, `/api/tts`, `/api/transcribe`, `/api/session/reset`.
- **`src/app/api/products` & `src/app/api/orders`** — SQLite-backed catalog search and Zod-validated order persistence APIs (`src/lib/db.ts`).
- **`scripts/seed-db.mjs`** — Standalone helper to seed or reset `data/ecity.db` from `data/products.json`.
- **`src/app/api/nova-*`** — Thin server-side Next.js proxies (secrets never touch the browser).
- **`src/components/VoiceAgentWidget.tsx`** — Alexa-style glowing orb, hands-free continuous listening with live captions, tap-to-interrupt barge-in, neural WAV audio playback, and Zod-validated storefront tool execution.

## Quick Start (One Command)

```bash
cd ecity-voice-demo
cp .env.example .env.local   # add your GEMINI_API_KEY
./start-dev.sh
```

Then open [http://localhost:3000](http://localhost:3000), click **Ask Nova**, and allow microphone access.

### Run with Docker Compose

```bash
cp .env.example .env.local   # add your GEMINI_API_KEY, VOICE_API_KEY, SESSION_TOKEN_SECRET
docker compose up --build
```

This builds and starts both services (Next.js on `http://localhost:3000` and AgentScope on `http://127.0.0.1:8000`) sharing the same SQLite volume (`ecity-data`). Use `docker compose down` to stop (or `docker compose down -v` to also reset the database volume).

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-side Gemini API key (free tier supported) | *Required* |
| `VOICE_API_KEY` | Used by `/api/voice-session` ephemeral token check | *Required* |
| `AGENTSCOPE_URL` | Internal URL for the AgentScope Python service | `http://127.0.0.1:8000` |
| `AGENTSCOPE_CHAT_MODEL` | AgentScope Gemini chat model card | `gemini-3.5-flash-lite` |
| `AGENTSCOPE_TTS_MODEL` | AgentScope Gemini TTS model card | `gemini-3.8-flash-lite-tts` |
| `AGENTSCOPE_TTS_VOICE` | Neural voice name (e.g. `Kore`, `Aoede`, `Zephyr`) | `Kore` |
| `SESSION_TOKEN_SECRET` | Secret for signing ephemeral client tokens | *Recommended* |
| `ALLOWED_ORIGIN` | Allowed `Origin`/`Referer` for `/api/voice-session` | `http://localhost:3000` |
| `RATE_LIMIT_MAX_REQUESTS` | Max `/api/voice-session` requests per IP per window | `20` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in milliseconds | `60000` |

## Swapping Mock Data for Live Website APIs

All catalog and storefront lookups go through [src/lib/storeAdapter.ts](src/lib/storeAdapter.ts) (frontend) and [agentscope_agent/catalog.py](agentscope_agent/catalog.py) (AgentScope backend). Replace those with your live Shopify Storefront API or REST endpoints—no changes to UI components or Nova's tool interface are required.
