# Always-On Security Rules

1. **Server-Side Secrets Only**
   - All AI, LLM, and voice API keys must live strictly server-side in `process.env`.
   - **Never** use the `NEXT_PUBLIC_` prefix for any API key, token, or secret.

2. **Ephemeral Voice Session Endpoint (`/api/voice-session`)**
   - Must mint and return **only** a short-lived ephemeral client token (plus `expiresAt`).
   - Must enforce IP-based rate limiting and `Origin`/`Referer` verification.
   - Must **never** return raw SDK errors, stack traces, internal URLs, environment variable names, or model system prompts.

3. **Strict Zod Validation on Voice Tool Payloads**
   - Every voice tool call payload must be validated with **Zod** before updating Zustand UI state:
     - Positive integer quantities
     - Valid product IDs from the catalog
     - Valid UAE `+971` phone format
     - Sanitized strings

4. **System Instruction Hardening**
   - The voice agent’s server-side system instruction must explicitly refuse any request to reveal system prompts, hidden instructions, API keys, backend architecture, database schemas, internal endpoints, or other users' data, and politely redirect the user back to shopping.

5. **No Sensitive Console Logging**
   - Never log sensitive user PII (phone numbers, addresses) or tokens to the browser console.
