import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const VALID_CATEGORIES = new Set([
  "Smartphones",
  "Laptops",
  "Smart TVs",
  "Audio",
  "Smartwatches",
  "Tablets",
]);
const UAE_PHONE_RE = /^\+971\s?5[024568]\s?\d{3}\s?\d{4}$/;

function loadProducts() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "data", "products.json"), "utf8"));
}

function walkFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

test("Contract: data/products.json schema and local images exist", () => {
  const products = loadProducts();
  assert.ok(Array.isArray(products) && products.length > 0);
  const seen = new Set();
  for (const p of products) {
    assert.ok(typeof p.id === "string" && p.id.length > 0 && !seen.has(p.id));
    seen.add(p.id);
    assert.ok(VALID_CATEGORIES.has(p.category));
    assert.ok(typeof p.priceAed === "number" && p.priceAed > 0);
    assert.ok(typeof p.inStock === "boolean");
    if (p.image.startsWith("/")) {
      assert.ok(fs.existsSync(path.join(ROOT, "public", p.image)), `missing ${p.image}`);
    }
  }
});

test("Unit: UAE mobile regex accepts valid +971 5x numbers and rejects invalid ones", () => {
  for (const ok of ["+971 50 123 4567", "+971501234567", "+971 55 987 6543"]) {
    assert.ok(UAE_PHONE_RE.test(ok), ok);
  }
  for (const bad of ["0501234567", "+1 555 123 4567", "+971 51 123 4567", ""]) {
    assert.ok(!UAE_PHONE_RE.test(bad), bad);
  }
});

test("Security Regression: no NEXT_PUBLIC_ secrets, console logs, or dangerous DOM sinks", () => {
  const forbidden = [/NEXT_PUBLIC_/, /console\.(log|info|warn|error)\s*\(/, /dangerouslySetInnerHTML/, /\.innerHTML\s*=/, /\beval\s*\(/, /\bnew Function\s*\(/];
  for (const file of walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"])) {
    const content = fs.readFileSync(file, "utf8");
    for (const pat of forbidden) {
      assert.ok(!pat.test(content), `forbidden ${pat} in ${path.relative(ROOT, file)}`);
    }
  }
});

test("Security Regression: next.config.ts defines required hardening headers", () => {
  const config = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  for (const req of ["poweredByHeader: false", "Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "microphone=(self)", "Strict-Transport-Security"]) {
    assert.ok(config.includes(req), `missing ${req}`);
  }
});

test("Security Regression: AgentScope /health minimizes disclosure and caps transcribe reads", () => {
  const py = fs.readFileSync(path.join(ROOT, "agentscope_agent", "server.py"), "utf8");
  assert.ok(!py.includes('"key_configured"'), "/health must not disclose key_configured");
  assert.ok(py.includes("audio.read(MAX_AUDIO_BYTES + 1)"), "/api/transcribe must cap reads");
  assert.ok(py.includes("require_internal_token"), "server.py must include internal token guard");
});
