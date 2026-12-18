# Ecity UAE Voice Demo — Project Blueprint

## Reference Site
- **Target Website**: [https://ecityuae.ae/](https://ecityuae.ae/)
- **Market & Currency**: UAE market, prices in **AED**, supporting delivery across UAE Emirates.

## Tech Stack
- **Framework**: Next.js (App Router)
- **Styling**: Tailwind CSS
- **Language**: TypeScript (strict mode)
- **State Management**: Zustand (client state for cart, comparison, and checkout draft)
- **Validation**: Zod (strict runtime validation for API payloads and voice tool calls)

## Voice Assistant Identity
- **Name**: Nova
- **Role**: Ecity UAE’s friendly, concise voice shopping assistant.
- **Greeting**: When a voice session starts, Nova must greet the user, introduce herself by name, and briefly state what she can do:
  > *"Hi! I'm Nova, your Ecity shopping assistant. I can help you search for products, compare specs side-by-side, add or remove items in your cart, and fill in your delivery details."*

## Core Capabilities (Tools)
1. `search_products` — Search and filter products by keyword, category, and max price in AED.
2. `compare_products` — Open a side-by-side comparison for 2–3 products.
3. `add_to_cart` / `remove_from_cart` — Manage cart quantities (ask for brief verbal confirmation before removing items).
4. `update_delivery_info` — Fill checkout fields: full name, UAE `+971` mobile number, emirate, street address, and building/apartment.

## Architecture Rule
- Keep UI and store actions behind a clean adapter layer (`lib/storeAdapter.ts`) so mock catalog/cart data can later be swapped for the client’s live website APIs.
- Follow `.agents/rules/security.md` on every edit and run `.agents/skills/security-audit/SKILL.md` before client handoff.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
