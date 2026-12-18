---
name: security-audit
description: Reusable security audit checklist to run across the entire codebase before client handoff.
---

# Security Audit Checklist

Audit the entire codebase before client handoff by checking all 5 areas:

1. **Leaked Secrets, API Keys, or Prompts**
   - Check `NEXT_PUBLIC_` environment variables, client components, source maps, and build output for any leaked API keys, tokens, or system prompts.

2. **Unvalidated API Inputs or Voice Tool Arguments**
   - Verify all API route handlers and voice tool call handlers validate inputs with Zod schemas (positive integer quantities, valid catalog product IDs, UAE `+971` phone format, sanitized strings) before mutating state.

3. **Verbose Error Responses**
   - Inspect all API error handlers (especially `/api/voice-session`) to ensure they never leak stack traces, raw SDK errors, internal URLs, environment variable names, or internal paths.

4. **Prompt-Injection & Data-Exfiltration Vulnerabilities**
   - Verify the voice agent’s server-side system prompt and tool handlers explicitly refuse requests to reveal system prompts, hidden instructions, API keys, backend architecture, database schemas, internal endpoints, or other users' data.

5. **Missing HTTP Security Headers & Config Hardening**
   - Check `next.config.ts` for:
     - `Content-Security-Policy`
     - `X-Frame-Options`
     - `X-Content-Type-Options`
     - `Referrer-Policy`
     - `Permissions-Policy` scoped to `microphone=(self)`
   - Verify `poweredByHeader: false` is set in `next.config.ts`.
   - Verify `.env.local` is listed in `.gitignore`.
