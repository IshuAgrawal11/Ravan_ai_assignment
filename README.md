<div align="center">

# Ecity UAE — AI Voice Shopping Demo (`Nova × Ravan.ai`)

**A production-hardened, Alexa-style AI voice shopping storefront powered by Ravan.ai (Agni), LiveKit WebRTC, Next.js App Router, TypeScript, Zustand, Zod, and SQLite.**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![LiveKit](https://img.shields.io/badge/LiveKit-WebRTC-1F2937)](https://livekit.io/)
[![Ravan.ai](https://img.shields.io/badge/Voice_AI-Ravan.ai_(Agni)-0EA5E9)](https://docs.ravan.ai/)
[![SQLite](https://img.shields.io/badge/Database-SQLite_(WAL)-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Tests](https://img.shields.io/badge/Tests-9%2F9_Passing-16A34A)](#testing--verification)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [7-Step Voice Shopping Workflow](#7-step-voice-shopping-workflow)
- [Voice Session & Order Sequence](#voice-session--order-sequence)
- [Project Structure](#project-structure)
- [Quick Start (Step-by-Step)](#quick-start-step-by-step)
- [Run with Docker Compose](#run-with-docker-compose)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Voice Client Tools](#voice-client-tools)
- [Security & Privacy](#security--privacy)
- [Testing & Verification](#testing--verification)
- [Development Workflow (Superpowers)](#development-workflow-superpowers)
- [Troubleshooting](#troubleshooting)

---

## Overview

**Ecity UAE — AI Voice Shopping Demo** is a portable, full-stack e-commerce storefront inspired by [Ecity UAE](https://ecityuae.ae/) featuring **Nova**, a real-time conversational AI voice shopping assistant.

Shoppers can talk naturally to Nova to search electronics by category or budget, compare specs side-by-side, add items to their cart with proactive cross-sell suggestions, fill mandatory UAE delivery details (by voice or typing — with live UI state sync so Nova never re-asks for already typed fields), choose a payment method on `/payment`, verbally confirm, and receive a real `EC-...` Order ID persisted in SQLite.

---

## Key Features

- **Real-Time Voice AI (`Ravan.ai + LiveKit`)**: Low-latency WebRTC voice sessions (`adaptiveStream`, `dynacast`), automatic remote audio playback, and natural barge-in/interruption.
- **Animated SVG Avatar with Live Lip-Sync**: Lightweight `NovaAvatar` component driven by the Web Audio API (`AudioContext` + `AnalyserNode`) reading Nova's live audio frequency energy, plus subtle natural blinking and distinct `Idle` / `Connecting` / `Listening` / `Thinking` / `Speaking` / `Muted` states.
- **Background Noise Handling**: Strict WebRTC microphone capture defaults (`echoCancellation`, `noiseSuppression`, `autoGainControl`).
- **Proactive Electronics Concierge**: Ultra-short, punchy spoken responses (1–2 sentences), clarifying questions, savings highlights (up to 15% off & 0% installments via Tabby/Tamara), multi-category cross-selling after `add_to_cart`, and polite pivots away from non-electronics requests.
- **Live Form Awareness Across Routes**: `VoiceAgentWidget` stays mounted across `/`, `/checkout`, and `/payment`, syncing compact UI state (`currentPath`, `cart`, `deliveryInfo`, `paymentMethod`, and `cardFieldsFilled` booleans) to the LiveKit room on route change and debounced (300ms) on form edits.
- **Zero-Leak Card Handling**: Raw card numbers and CVV live strictly in client-side in-memory Zustand state (`cardDraft`). Only boolean presence flags and an optional 4-digit `cardLast4` suffix ever leave the browser.
- **Production-Hardened APIs**: Origin verification, rate limiting (with opt-in `TRUST_PROXY_HEADERS`), strict Zod validation, server-side price & stock enforcement, duplicate-item quantity caps, WAL-mode SQLite, CSP/HSTS headers, and gated legacy routes.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser Client (Next.js App Router)"]
    UI["Storefront UI<br/>/, /checkout, /payment"]
    Widget["VoiceAgentWidget<br/>LiveKit Room + SVG Lip-Sync"]
    Store["Zustand Store<br/>cart, deliveryInfo, cardDraft"]
    Tools["voiceTools.ts<br/>Zod-Validated Tool Handlers"]
    UI <--> Store
    Widget <--> Tools
    Tools <--> Store
    Widget -. "ecity_ui_state (booleans only)" .-> LK
  end

  subgraph Server["Next.js Server (Server-Side Only)"]
    VS["POST /api/voice-session"]
    PR["GET /api/products"]
    OR["POST /api/orders"]
    SEC["voiceSecurity.ts<br/>Origin + Rate Limit + HMAC"]
    DB[("SQLite (WAL)<br/>data/ecity.db")]
    VS --> SEC
    OR --> SEC
    PR --> DB
    OR --> DB
  end

  subgraph Cloud["External Voice Cloud"]
    RAVAN["Ravan.ai REST API<br/>/api/v1/calling/create-call"]
    LK["LiveKit SFU<br/>WebRTC Audio + RPC + Data"]
    RAVAN --> LK
  end

  Widget -- "1. Request session" --> VS
  VS -- "2. X-Api-Key (server-only)" --> RAVAN
  VS -- "3. Ephemeral LiveKit token" --> Widget
  Widget <--> |"4. Audio + LiveKit RPC"| LK
  UI --> PR
  UI --> OR
  Tools --> OR
```

---

## 7-Step Voice Shopping Workflow

```mermaid
flowchart TD
  S1["1. Greeting & Discovery<br/>Ask product + AED budget"]
  S2["2. Search & Budget Filter<br/>search_products"]
  S3["3. Side-by-Side Comparison<br/>compare_products (2-3 IDs)"]
  S4["4. Add to Cart + Cross-Sell<br/>add_to_cart (stays on /)"]
  S5["5. Checkout — Mandatory Delivery<br/>go_to_checkout + get_checkout_status<br/>+ update_delivery_info (5 fields)"]
  S6["6. Payment Page (/payment)<br/>go_to_payment + set_payment_method<br/>+ update_card_draft (if CARD)"]
  S7["7. Confirm & Place Order<br/>place_order(false) -> verbal confirm<br/>-> place_order(true) -> EC-XXXXXXXX"]

  S1 --> S2
  S2 --> S3
  S3 --> S4
  S2 --> S4
  S4 -- "Add more items" --> S2
  S4 -- "Shopper asks to checkout" --> S5
  S5 -- "All 5 fields valid?" --> S6
  S6 --> S7
```

---

## Voice Session & Order Sequence

```mermaid
sequenceDiagram
  participant User as Shopper
  participant UI as VoiceAgentWidget
  participant API as Next.js API
  participant Ravan as Ravan.ai / LiveKit
  participant DB as SQLite (ecity.db)

  User->>UI: Click "Ask Nova"
  UI->>API: POST /api/voice-session
  API->>Ravan: POST /calling/create-call (X-Api-Key)
  Ravan-->>API: livekitUrl + accessToken
  API-->>UI: Ephemeral room credentials
  UI->>Ravan: room.connect() + enable mic (noise suppression)
  Ravan-->>UI: Nova greeting audio (drives SVG lip-sync)
  User->>Ravan: "Add MacBook Pro 14 to my cart"
  Ravan->>UI: RPC add_to_cart(productId)
  UI-->>Ravan: Added + cross-sell recommendations
  User->>UI: Types address on /checkout
  UI-->>Ravan: publishData(ecity_ui_state, debounced 300ms)
  User->>Ravan: "Confirm and place my order"
  Ravan->>UI: RPC place_order(confirmed: true)
  UI->>API: POST /api/orders (paymentMethod + cardLast4 only)
  API->>DB: Verify price/stock & INSERT order
  DB-->>API: Order saved
  API-->>UI: 201 { orderId: "EC-..." }
  UI-->>Ravan: Return real Order ID
  Ravan-->>User: "Thank you for shopping with Ecity! Your order ID is EC-..."
```

---

## Project Structure

```text
ecity-voice-demo/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Ecity UAE storefront catalog
│   │   ├── checkout/page.tsx           # Step 1: 5 mandatory UAE delivery fields
│   │   ├── payment/page.tsx            # Step 2: Payment method, masked card draft & confirmation
│   │   ├── layout.tsx                  # Root layout (keeps VoiceAgentWidget mounted)
│   │   └── api/
│   │       ├── voice-session/route.ts  # Mints ephemeral Ravan.ai/LiveKit web_call session
│   │       ├── products/route.ts       # Zod-validated SQLite catalog search
│   │       ├── orders/route.ts         # Server-priced, stock-checked order creation
│   │       └── nova-*/route.ts         # Legacy AgentScope proxies (410 Gone by default)
│   ├── components/
│   │   ├── VoiceAgentWidget.tsx        # LiveKit client, lip-sync SVG avatar, UI state sync
│   │   ├── Header.tsx / Footer.tsx     # Storefront navigation & footer
│   │   ├── ProductCard.tsx             # Product grid card
│   │   ├── ProductDetailModal.tsx      # Spec modal
│   │   ├── CartDrawer.tsx              # Slide-over shopping cart
│   │   └── CompareDrawer.tsx           # Side-by-side comparison drawer
│   ├── lib/
│   │   ├── voiceTools.ts               # 11 Zod-validated tools + shared submitOrderFromStore()
│   │   ├── voiceSecurity.ts            # Origin check, rate limiting, HMAC token helpers
│   │   ├── db.ts                       # Node node:sqlite adapter (WAL mode + migrations)
│   │   └── storeAdapter.ts             # Frontend catalog adapter
│   ├── store/useStore.ts               # Zustand store (cart, deliveryInfo, cardDraft)
│   └── types/product.ts                # Product, DeliveryInfo, PaymentMethod, CardDraft schemas
├── scripts/
│   ├── setup-ravan.mjs                 # One-time Ravan.ai agent + 11 tools setup script
│   └── seed-db.mjs                     # Standalone SQLite seeder from data/products.json
├── tests/
│   └── unit-contract.test.mjs          # Unit, contract, security & accessibility regression tests
├── data/
│   ├── products.json                   # 18-product UAE electronics seed catalog
│   └── ecity.db                        # Local SQLite database (gitignored)
├── .agents/
│   ├── rules/                          # Always-on security & superpowers rules
│   └── skills/                         # security-audit + obra/superpowers skills
├── Dockerfile                          # Multi-stage non-root production image + HEALTHCHECK
├── docker-compose.yml                  # Production-like local container orchestration
└── next.config.ts                      # CSP (wss:/https:), HSTS, X-Frame-Options, Permissions-Policy
```

---

## Quick Start (Step-by-Step)

### Prerequisites
- **Node.js 22+** (uses built-in `node:sqlite` and `node --test`)
- A **Ravan.ai (Agni)** API key (`RAVAN_API_KEY`)
- A modern browser with microphone access (Chrome, Edge, Safari, or Firefox)

### 1. Clone & install dependencies
```bash
git clone https://github.com/IshuAgrawal11/Ravan_ai_assignment.git
cd Ravan_ai_assignment/ecity-voice-demo
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
Open `.env.local` and set your **server-side** values (never add `NEXT_PUBLIC_`):
```env
RAVAN_API_BASE_URL=https://api.ravan.ai/api/v1
RAVAN_API_KEY=your_ravan_api_key_here
RAVAN_AGENT_ID=
SESSION_TOKEN_SECRET=replace_with_32_char_random_secret
ALLOWED_ORIGIN=http://localhost:3000
TRUST_PROXY_HEADERS=false
RATE_LIMIT_MAX_REQUESTS=20
RATE_LIMIT_WINDOW_MS=60000
```

### 3. Provision Nova & register tools on Ravan.ai (one-time)
```bash
node scripts/setup-ravan.mjs
```
This script verifies your API key, creates/finds the **Nova** agent, registers all 11 client tools (`type: "client"`), and prints `RAVAN_AGENT_ID=<id>`. Paste that ID into `.env.local`.

### 4. Seed the database (optional — auto-seeded on first request)
```bash
node scripts/seed-db.mjs
```

### 5. Start the development server
```bash
npm run dev
# or
./start-dev.sh
```
Open **http://localhost:3000**, click **Ask Nova**, and allow microphone access.

> **Note:** Always use `http://localhost:3000` (not a plain HTTP LAN IP like `192.168.x.x:3000`), as browsers block microphone access on insecure non-localhost origins.

---

## Run with Docker Compose

Build and run the production-like container with persistent SQLite storage:

```bash
cp .env.example .env.local   # populate RAVAN_API_KEY, RAVAN_AGENT_ID, SESSION_TOKEN_SECRET
docker compose up --build
```

- App runs on **http://localhost:3000** as non-root user `nextjs` with a built-in container `HEALTHCHECK` against `/api/products`.
- Stop containers with `docker compose down` (add `-v` to wipe the `ecity-data` SQLite volume).

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `RAVAN_API_BASE_URL` | No | `https://api.ravan.ai/api/v1` | Ravan.ai REST API base URL (server-side only) |
| `RAVAN_API_KEY` | **Yes** | — | Server-side Ravan.ai API key (never prefix with `NEXT_PUBLIC_`) |
| `RAVAN_AGENT_ID` | **Yes** | — | Agent ID printed by `node scripts/setup-ravan.mjs` |
| `SESSION_TOKEN_SECRET` | **Yes** | — | Secret used to sign ephemeral client tokens |
| `ALLOWED_ORIGIN` | Prod: **Yes** | `http://localhost:3000` (dev only) | Comma-separated allowed `Origin`/`Referer` values; fails closed in production |
| `TRUST_PROXY_HEADERS` | No | `false` | Set `true` only behind a trusted reverse proxy that sets `x-real-ip` / `x-forwarded-for` |
| `RATE_LIMIT_MAX_REQUESTS` | No | `20` | Max `/api/voice-session` requests per client per window |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate limit window duration in milliseconds |
| `ENABLE_LEGACY_AGENTSCOPE` | No | *Disabled* | Set `true` only to re-enable legacy `/api/nova-*` proxy routes (`410 Gone` otherwise) |

---

## API Reference

| Method & Endpoint | Protection | Purpose |
| --- | --- | --- |
| `GET /api/products` | Zod query validation | Search/filter products from SQLite (`query`, `category`, `maxPriceAed`) |
| `POST /api/voice-session` | Origin check + Rate limit (20/min) | Calls Ravan.ai `calling/create-call` and returns ephemeral LiveKit credentials |
| `POST /api/orders` | Origin check + Rate limit (10/min) + Zod | Recomputes prices from SQLite, checks stock & per-product qty cap (≤ 20), requires `cardLast4` for `CARD`, inserts order |
| `POST /api/nova-*` | Disabled by default (`410 Gone`) | Legacy AgentScope proxy routes |

---

## Voice Client Tools

All 11 tools are registered via `scripts/setup-ravan.mjs` (`type: "client"`, JSON Schema under `definition.parameters`) and executed strictly through Zod-validated handlers in `src/lib/voiceTools.ts`:

| Tool | Purpose | Key Guardrail |
| --- | --- | --- |
| `search_products` | Filter catalog grid by keyword, category, budget | Mentions real stock status only |
| `compare_products` | Open `CompareDrawer` for 2–3 items | Exact catalog IDs required |
| `add_to_cart` | Add item & open `CartDrawer` | Stays on `/` and returns 1–2 cross-sell items |
| `remove_from_cart` | Remove item from cart | Requires `confirmed: true` |
| `get_checkout_status` | Read live UI state snapshot | Card fields returned as booleans only |
| `update_delivery_info` | Save UAE delivery details | Reports remaining missing mandatory fields |
| `go_to_checkout` | Navigate to `/checkout` | Only when shopper asks to check out |
| `go_to_payment` | Navigate to `/payment` | Hard gate until all 5 delivery fields are valid |
| `set_payment_method` | Choose `COD`, `CARD`, `APPLE_PAY`, or `TABBY` | Checks missing card fields if `CARD` |
| `update_card_draft` | Store card fields in client-side Zustand only | Digit/expiry validated; never echoes digits/CVV |
| `place_order` | Two-step order placement | `confirmed: false` summary → `confirmed: true` submits |

---

## Security & Privacy

Security rules are enforced in [`.agents/rules/security.md`](.agents/rules/security.md) and audited with [`.agents/skills/security-audit/SKILL.md`](.agents/skills/security-audit/SKILL.md):

- **Server-Side Secrets Only**: Zero `NEXT_PUBLIC_` API keys; `.env.local` and `data/ecity.db` are gitignored.
- **No Raw Card Data on Server or LLM**: Full card numbers and CVV remain in client memory only; `POST /api/orders` accepts only `paymentMethod` and optional 4-digit `cardLast4`.
- **HTTP Hardening Headers** (`next.config.ts`): `Content-Security-Policy` (`connect-src 'self' wss: https:`), `Strict-Transport-Security` (production), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: microphone=(self)`, `poweredByHeader: false`.
- **Abuse & Injection Controls**: Exact origin matching (blocks prefix bypass like `localhost:3000.evil.com`), opt-in proxy IP trust (`TRUST_PROXY_HEADERS`), parameterized SQLite queries, server-side price/stock validation, duplicate-item quantity caps, and generic error messages.

---

## Testing & Verification

```bash
# TypeScript strict check
npm run typecheck

# Unit, contract, security & accessibility regression tests (Node test runner)
npm test

# Syntax check setup script
node --check scripts/setup-ravan.mjs

# Production build
npm run build

# Production dependency vulnerability audit
npm audit --omit=dev
```

---

## Development Workflow (Superpowers)

This repository includes the [`obra/superpowers`](https://github.com/obra/superpowers) workflow skills under `.agents/skills/` and an always-on rule in [`.agents/rules/superpowers.md`](.agents/rules/superpowers.md):
- **`systematic-debugging`** — Investigate root causes with evidence before fixing.
- **`test-driven-development`** — Add failing regression tests before fixes.
- **`verification-before-completion`** — Always run fresh build/test verification before claiming completion.
- **`security-audit`** — Run the 5-point security checklist before release.

---

## Troubleshooting

| Symptom | Cause / Fix |
| --- | --- |
| *"Unable to start voice session"* | Verify `RAVAN_API_KEY`, `RAVAN_AGENT_ID`, and `SESSION_TOKEN_SECRET` in `.env.local`, and ensure `ALLOWED_ORIGIN` matches the browser origin (`http://localhost:3000`). |
| *"Voice session was closed while connecting"* | The Ravan.ai agent must be `agentType: "single_prompt"` (not an empty `"workflow"` agent). |
| *Microphone permission denied* | Open via `http://localhost:3000` (not a plain HTTP LAN IP) and allow microphone permission in your browser bar. |
| *Nova talks but doesn't update the UI* | Confirm all 11 tools are registered on your active `RAVAN_AGENT_ID` with `type: "client"` and non-null `definition.parameters` by rerunning `node scripts/setup-ravan.mjs`. |
| *Phone number rejected at checkout* | Use UAE mobile format: `+971 50 123 4567` (prefixes `50`, `52`, `54`, `55`, `56`, or `58`). |

---

<div align="center">
  Built for <strong>Ecity UAE</strong> · Powered by <strong>Ravan.ai (Agni)</strong> &amp; <strong>LiveKit</strong>
</div>
