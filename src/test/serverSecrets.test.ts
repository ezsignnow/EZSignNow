/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Server code must read secrets from plain env names. A VITE_ prefix is how
// Vite marks a variable as safe to ship to the browser, so a secret stored
// under one is one `import.meta.env` reference away from being published.
const root = join(__dirname, "..", "..");
const serverFiles = [
  "server/server.js",
  ...readdirSync(join(root, "api")).filter((f) => f.endsWith(".js")).map((f) => `api/${f}`),
  ...readdirSync(join(root, "api", "_lib")).filter((f) => f.endsWith(".js")).map((f) => `api/_lib/${f}`),
];
const SECRET_VITE_VAR = /\bVITE_[A-Z0-9_]*(SECRET|PASS|PRIVATE|SERVICE_ROLE)[A-Z0-9_]*/;

describe("server-side secrets", () => {
  it.each(serverFiles)("%s reads no secret from a VITE_-prefixed variable", (file) => {
    const source = readFileSync(join(root, file), "utf8");
    expect(source.match(SECRET_VITE_VAR)?.[0] ?? null).toBeNull();
  });

  it("the local server reads the Stripe key from STRIPE_SECRET_KEY, as README and .env.example say", () => {
    const source = readFileSync(join(root, "server/server.js"), "utf8");
    expect(source).toMatch(/process\.env\.STRIPE_SECRET_KEY/);
  });

  it("the local server validates the payment amount like the deployed API", () => {
    const source = readFileSync(join(root, "server/server.js"), "utf8");
    expect(source).toMatch(/parsePaymentIntentRequest/);
    expect(source).not.toMatch(/amount \|\| 1000/);
  });
});

describe("client source", () => {
  it("has no Google API key written into it", () => {
    const files = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    const hits = files.filter((f) => /AIza[0-9A-Za-z_-]{30,}/.test(readFileSync(join(root, "src", f), "utf8")));
    expect(hits).toEqual([]);
  });
});
