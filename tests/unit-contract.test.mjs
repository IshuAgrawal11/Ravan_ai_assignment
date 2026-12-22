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

function searchCatalog(catalog, { query, category, maxPriceAed }) {
  const q = query?.trim().toLowerCase() ?? "";
  return catalog.filter((p) => {
    if (category && category !== "All" && p.category !== category) return false;
    if (typeof maxPriceAed === "number" && p.priceAed > maxPriceAed) return false;
    if (q) {
      const hay = `${p.name} ${p.brand} ${p.category} ${p.specs.display}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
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

test("Contract: data/products.json matches Product schema and all local images exist", () => {
  const products = loadProducts();
  assert.ok(Array.isArray(products) && products.length > 0);
  const seenIds = new Set();
  for (const p of products) {
    assert.ok(typeof p.id === "string" && p.id.length > 0);
    assert.ok(!seenIds.has(p.id), `duplicate id: ${p.id}`);
    seenIds.add(p.id);
    assert.ok(VALID_CATEGORIES.has(p.category), `invalid category: ${p.category}`);
    assert.ok(typeof p.priceAed === "number" && p.priceAed > 0);
    assert.ok(typeof p.inStock === "boolean");
    if (p.image.startsWith("/")) {
      assert.ok(fs.existsSync(path.join(ROOT, "public", p.image)), `missing image: ${p.image}`);
    }
  }
});

test("Unit: UAE mobile regex accepts valid +971 5x numbers and rejects invalid ones", () => {
  for (const ok of ["+971 50 123 4567", "+971501234567", "+971 55 987 6543", "+971 58 111 2222"]) {
    assert.ok(UAE_PHONE_RE.test(ok), ok);
  }
  for (const bad of ["0501234567", "+1 555 123 4567", "+971 51 123 4567", "+971 50 123 456", ""]) {
    assert.ok(!UAE_PHONE_RE.test(bad), bad);
  }
});

test("Unit: searchCatalog filters by category, query, and maxPriceAed", () => {
  const catalog = loadProducts();
  assert.equal(searchCatalog(catalog, { category: "All" }).length, catalog.length);
  const laptops = searchCatalog(catalog, { category: "Laptops" });
  assert.ok(laptops.length > 0 && laptops.every((p) => p.category === "Laptops"));
  const budget = searchCatalog(catalog, { maxPriceAed: 2000 });
  assert.ok(budget.every((p) => p.priceAed <= 2000));
  assert.equal(searchCatalog(catalog, { query: "nonexistent-xyz-999" }).length, 0);
});

test("Security Regression: no NEXT_PUBLIC_ secrets, console logs, or dangerous DOM sinks", () => {
  const files = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
  const forbidden = [/NEXT_PUBLIC_/, /console\.(log|info|warn|error)\s*\(/, /dangerouslySetInnerHTML/, /\.innerHTML\s*=/, /\beval\s*\(/, /\bnew Function\s*\(/];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const pat of forbidden) {
      assert.ok(!pat.test(content), `forbidden ${pat} in ${rel}`);
    }
  }
});

test("Security Regression: client components do not expose server env var names", () => {
  const files = walkFiles(path.join(ROOT, "src", "components"), [".ts", ".tsx"]);
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const leak of ["RAVAN_API_KEY", "RAVAN_AGENT_ID", "SESSION_TOKEN_SECRET", ".env.local"]) {
      assert.ok(!content.includes(leak), `${leak} leaked in ${rel}`);
    }
  }
});

test("Security Regression: next.config.ts defines required hardening headers", () => {
  const config = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  for (const req of ["poweredByHeader: false", "Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "microphone=(self)", "Strict-Transport-Security", "wss:", "https:"]) {
    assert.ok(config.includes(req), `missing ${req}`);
  }
});

test("Accessibility Regression: every <img> tag includes an alt attribute", () => {
  const files = walkFiles(path.join(ROOT, "src"), [".tsx"]);
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const tag of content.match(/<img\b[\s\S]*?>/g) ?? []) {
      assert.ok(/\balt\s*=/.test(tag), `<img> missing alt in ${rel}`);
    }
  }
});

test("Contract: every cross-sell product ID in voiceTools.ts exists in data/products.json", () => {
  const products = loadProducts();
  const catalogIds = new Set(products.map((p) => p.id));
  const content = fs.readFileSync(path.join(ROOT, "src", "lib", "voiceTools.ts"), "utf8");
  const match = content.match(/preferredIdsByCategory[\s\S]*?=\s*\{([\s\S]*?)\};/);
  assert.ok(match, "preferredIdsByCategory map must exist in voiceTools.ts");
  const referenced = [...match[1].matchAll(/\[([\s\S]*?)\]/g)]
    .flatMap((m) => [...m[1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]));
  assert.ok(referenced.length > 0, "expected cross-sell product IDs");
  for (const id of referenced) {
    assert.ok(catalogIds.has(id), `cross-sell ID not in products.json: ${id}`);
  }
});

test("Security Regression: voiceTools.ts validates card digits and non-expired MM/YY without echoing raw card data", () => {
  const content = fs.readFileSync(path.join(ROOT, "src", "lib", "voiceTools.ts"), "utf8");
  assert.ok(content.includes("isValidExpiryNotPast"), "expiry check must reject past dates");
  assert.ok(content.includes("/^\\d{13,19}$/"), "card number check must require 13-19 digits only");
  assert.ok(!/message:.*cardDraft\.cardNumber/.test(content), "must never echo cardNumber in tool message");
  assert.ok(!/message:.*cardDraft\.cvv/.test(content), "must never echo cvv in tool message");
});

test("Flow Regression: payment method is NOT auto-selected as COD before shopper chooses", () => {
  const store = fs.readFileSync(path.join(ROOT, "src", "store", "useStore.ts"), "utf8");
  const tools = fs.readFileSync(path.join(ROOT, "src", "lib", "voiceTools.ts"), "utf8");
  assert.ok(store.includes("paymentMethodSelected: false"), "store must default paymentMethodSelected to false");
  assert.ok(tools.includes("PAYMENT_METHOD_REQUIRED"), "place_order must require explicit payment method selection");
});
