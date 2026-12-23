<div align="center">

# Ecity UAE — AI Voice Shopping Demo (`Nova × AgentScope`)

**A production-hardened, bilingual (English & Hindi/Hinglish) AI voice shopping storefront powered by AgentScope 2.x, Gemini, FastAPI, Next.js App Router, TypeScript, Zustand, Zod, and SQLite.**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![AgentScope](https://img.shields.io/badge/AgentScope-2.x-2563EB)](https://github.com/agentscope-ai/agentscope)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Tests](https://img.shields.io/badge/Tests-5%2F5_Passing-16A34A)](#testing--verification)

</div>

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [7-Step Voice Shopping Workflow](#7-step-voice-shopping-workflow)
- [Voice Turn Sequence](#voice-turn-sequence)
- [Project Structure](#project-structure)
- [Quick Start (Step-by-Step)](#quick-start-step-by-step)
- [Run with Docker Compose](#run-with-docker-compose)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Security & Hardening](#security--hardening)
- [Testing & Verification](#testing--verification)
- [Development Workflow (Superpowers)](#development-workflow-superpowers)

---

## Overview

This branch (`dev`) runs **Nova**, an Alexa-style bilingual AI voice shopping assistant powered by **AgentScope 2.x** (`Agent`, `Toolkit`, `FunctionTool`, `GeminiChatModel`, `GeminiTTSModel`) behind thin Next.js server-side proxy routes.

Shoppers can speak in **English, Hindi, or Hinglish** — Nova matches the language automatically, searches and filters the electronics catalog, compares specs side-by-side, recommends complementary cross-sell items after `add_to_cart`, guides the shopper through mandatory UAE delivery details and payment selection, and confirms orders safely.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser Client (Next.js App Router)"]
    UI["Storefront UI<br/>/ & /checkout"]
    Widget["VoiceAgentWidget<br/>Hands-Free Mic + Captions"]
    Store["Zustand Store<br/>cart, deliveryInfo"]
    Tools["voiceTools.ts<br/>Zod-Validated Actions"]
    UI <--> Store
    Widget --> Tools --> Store
  end

  subgraph Next["Next.js Server (Server-Side Proxies)"]
    VS["POST /api/voice-session"]
    Proxy["/api/nova-chat, /nova-tts<br/>/nova-transcribe, /nova-reset"]
    PR["GET /api/products"]
    OR["POST /api/orders"]
    SEC["voiceSecurity.ts<br/>Origin + Rate Limit + HMAC"]
    VS --> SEC
    Proxy --> SEC
    OR --> SEC
  end

  subgraph Agent["AgentScope FastAPI Service (127.0.0.1:8000)"]
    API["server.py<br/>Optional x-internal-token"]
    Nova["agent.py<br/>ReAct Agent + GeminiTTSModel"]
    PyTools["tools.py<br/>FunctionTools"]
    API --> Nova --> PyTools
  end

  DB[("Shared SQLite<br/>data/ecity.db")]

  Widget -- "1. Mint token" --> VS
  Widget -- "2. X-Voice-Token" --> Proxy
  Proxy -- "3. Internal HTTP" --> API
  UI --> PR --> DB
  UI --> OR --> DB
  PyTools --> DB
```

---

## 7-Step Voice Shopping Workflow

```mermaid
flowchart TD
  S1["1. Greeting & Discovery<br/>Introduce Nova + ask product & AED budget"]
  S2["2. Search & Budget Filter<br/>search_products"]
  S3["3. Side-by-Side Comparison<br/>compare_products (2-3 IDs)"]
  S4["4. Add to Cart + Mandatory Cross-Sell<br/>add_to_cart (stays on /)"]
  S5["5. Checkout & Mandatory Delivery<br/>go_to_checkout + update_delivery_info<br/>(5 UAE fields)"]
  S6["6. Payment Selection & Details<br/>Always ask method (never assume COD)"]
  S7["7. Verbal Confirm & Close<br/>Summary -> confirm ('yes' / 'haan') -> finish"]

  S1 --> S2
  S2 --> S3
  S3 --> S4
  S2 --> S4
  S4 -- "Add more items" --> S2
  S4 -- "Shopper asks to checkout" --> S5
  S5 --> S6
  S6 --> S7
```

---

## Voice Turn Sequence

```mermaid
sequenceDiagram
  participant User as Shopper
  participant UI as VoiceAgentWidget
  participant Next as Next.js Proxy
  participant AS as AgentScope (FastAPI)
  participant DB as SQLite (ecity.db)

  User->>UI: Click "Ask Nova"
  UI->>Next: POST /api/voice-session
  Next-->>UI: Ephemeral HMAC clientToken
  User->>UI: Speaks (English / Hindi / Hinglish)
  UI->>Next: POST /api/nova-chat (X-Voice-Token)
  Next->>DB: Recompute authoritative cart prices
  Next->>AS: POST /api/chat (session_id bound to token)
  AS->>AS: AgentScope ReAct + FunctionTool calls
  AS-->>Next: Reply + UI actions + neural WAV audio
  Next-->>UI: Spoken audio + actions
  UI->>UI: Execute Zod-validated voiceTools actions
```

---

## Project Structure

```text
ecity-voice-demo/
├── agentscope_agent/
│   ├── agent.py              # AgentScope 2.x ReAct agent + 7-step bilingual prompt + GeminiTTSModel
│   ├── server.py             # FastAPI server (/health, /api/chat, /api/tts, /api/transcribe, /api/session/reset)
│   ├── tools.py              # AgentScope FunctionTools for catalog, cart & delivery
│   ├── catalog.py            # SQLite catalog adapter (data/ecity.db)
│   ├── config.py             # Env loader & model defaults
│   ├── Dockerfile            # Non-root Python 3.12 container image
│   └── requirements.txt      # Python dependencies
├── src/
│   ├── app/
│   │   ├── page.tsx          # Storefront catalog
│   │   ├── checkout/page.tsx # UAE delivery checkout form
│   │   └── api/              # voice-session, products, orders, nova-* proxies
│   ├── components/           # VoiceAgentWidget + storefront UI components
│   ├── lib/                  # voiceSecurity.ts, voiceTools.ts, db.ts, storeAdapter.ts
│   ├── store/useStore.ts     # Zustand state store
│   └── types/product.ts      # Zod schemas & TypeScript types
├── data/products.json        # 18-product UAE electronics seed catalog
├── scripts/seed-db.mjs       # Standalone SQLite seeder
├── tests/unit-contract.test.mjs # Unit, contract & security regression tests
├── .agents/                  # security-audit + obra/superpowers skills & rules
├── Dockerfile                # Multi-stage non-root Next.js image + HEALTHCHECK
├── docker-compose.yml        # Full-stack Next.js + AgentScope orchestration
└── start-dev.sh              # One-command local startup script
```

---

## Quick Start (Step-by-Step)

### Prerequisites
- **Node.js 22+** (uses built-in `node:sqlite` and `node --test`)
- **Python 3.12+** (with virtual environment at `agentscope_agent/.venv`)
- A **Gemini API Key** (`GEMINI_API_KEY`)

### 1. Clone & install dependencies
```bash
git clone https://github.com/IshuAgrawal11/Ravan_ai_assignment.git
cd Ravan_ai_assignment/ecity-voice-demo
git checkout dev
npm install
```

### 2. Configure Python virtual environment (first time only)
```bash
python3 -m venv agentscope_agent/.venv
agentscope_agent/.venv/bin/pip install -r agentscope_agent/requirements.txt
```

### 3. Configure environment variables
```bash
cp .env.example .env.local
```
Set your **server-side** values in `.env.local` (never prefix with `NEXT_PUBLIC_`):
```env
GEMINI_API_KEY=your_gemini_api_key_here
VOICE_API_KEY=your_gemini_api_key_here
SESSION_TOKEN_SECRET=replace_with_32_char_random_secret
AGENTSCOPE_URL=http://127.0.0.1:8000
ALLOWED_ORIGIN=http://localhost:3000
TRUST_PROXY_HEADERS=false
```

### 4. Start both services (one command)
```bash
./start-dev.sh
```
- **Storefront:** http://localhost:3000
- **AgentScope backend:** http://127.0.0.1:8000/health

Open **http://localhost:3000**, click **Ask Nova**, and allow microphone access.

---

## Run with Docker Compose

```bash
cp .env.example .env.local   # populate GEMINI_API_KEY, VOICE_API_KEY, SESSION_TOKEN_SECRET
docker compose up --build
```

- Runs both services sharing the `ecity-data` SQLite volume (`Next.js` on `:3000`, `AgentScope` bound to `127.0.0.1:8000`).
- Stop with `docker compose down` (add `-v` to reset the database volume).

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `GEMINI_API_KEY` | **Yes** | — | Server-side Gemini API key |
| `VOICE_API_KEY` | **Yes** | — | Signing fallback for `/api/voice-session` |
| `SESSION_TOKEN_SECRET` | **Yes** | — | HMAC secret for ephemeral client tokens |
| `AGENTSCOPE_URL` | No | `http://127.0.0.1:8000` | Internal AgentScope FastAPI URL |
| `AGENTSCOPE_INTERNAL_TOKEN` | No | — | Optional shared secret (`x-internal-token`) protecting FastAPI endpoints |
| `ALLOWED_ORIGIN` | Prod: **Yes** | `http://localhost:3000` (dev only) | Comma-separated allowed `Origin`/`Referer` values; fails closed in production |
| `TRUST_PROXY_HEADERS` | No | `false` | Set `true` only behind a trusted reverse proxy |
| `RATE_LIMIT_MAX_REQUESTS` | No | `20` | Max `/api/voice-session` requests per client per window |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate limit window in milliseconds |

---

## API Reference

| Service & Endpoint | Protection | Purpose |
| --- | --- | --- |
| `GET /api/products` | Zod query validation | Search/filter products from SQLite |
| `POST /api/voice-session` | Origin + Rate limit | Mints short-lived HMAC `clientToken` |
| `POST /api/orders` | Origin + Rate limit + Zod | Recomputes prices, enforces stock & qty cap (≤ 20), saves order |
| `POST /api/nova-*` | Origin + Rate limit + `X-Voice-Token` | Server-side proxy to AgentScope |
| `GET 127.0.0.1:8000/health` | Local bind | Returns minimal `{"ok": true}` |
| `POST 127.0.0.1:8000/api/*` | Optional `x-internal-token` | Chat, TTS, transcribe (10 MB capped read), session reset |

---

## Security & Hardening

- **Server-Side Secrets Only**: Zero `NEXT_PUBLIC_` keys; `.env.local` and `data/ecity.db` are gitignored.
- **HTTP Headers (`next.config.ts`)**: `CSP`, production `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: microphone=(self)`, `poweredByHeader: false`.
- **Order & API Hardening**: Parameterized SQLite queries, malformed JSON returns `400`, out-of-stock returns `409`, duplicate `productId` quantities capped at 20, opt-in proxy IP trust (`TRUST_PROXY_HEADERS`).
- **AgentScope Hardening**: Minimal `/health` output, bounded upload read in `/api/transcribe` (`MAX_AUDIO_BYTES + 1`), optional `x-internal-token` constant-time verification.

---

## Testing & Verification

```bash
# TypeScript strict check
npm run typecheck

# Unit, contract & security regression tests
npm test

# Python syntax check
python3 -m py_compile agentscope_agent/server.py agentscope_agent/agent.py

# Production Next.js build
npm run build
```

---

## Development Workflow (Superpowers)

This branch includes [`obra/superpowers`](https://github.com/obra/superpowers) skills under `.agents/skills/` and always-on rules in [`.agents/rules/superpowers.md`](.agents/rules/superpowers.md) and [`.agents/rules/security.md`](.agents/rules/security.md).

---

<div align="center">
  Built for <strong>Ecity UAE</strong> · Powered by <strong>AgentScope 2.x</strong> &amp; <strong>Gemini</strong>
</div>
